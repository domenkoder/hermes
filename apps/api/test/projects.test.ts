import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { pool } from '../src/db.js';
import { STATUSES, TRANSITIONS } from '../src/status.js';
import { cleanupTestUsers, closeDb, makeUser, request } from './helpers.js';

afterAll(async () => {
	await cleanupTestUsers();
	await closeDb();
});

const FAKE_ID = '00000000-0000-0000-0000-000000000000';

type Item = {
	description: string;
	quantity: number;
	unit: string;
	unitPriceCents: number;
	lineTotalCents: number;
};
type Project = {
	id: string;
	title: string;
	status: string;
	customerId: string;
	customerName: string;
	deadline: string | null;
	items: Item[];
	totalCents: number;
	allowedNext: string[];
	itemsLocked: boolean;
	shareEnabled: boolean;
};

const ITEM = {
	description: 'Design',
	quantity: 1,
	unit: 'hour',
	unitPriceCents: 5000,
};

async function userWithCustomer(label: string) {
	const user = await makeUser(label);
	const res = await request('POST', '/customers', {
		cookie: user.cookie,
		body: { name: `Customer of ${label}` },
	});
	const customer = (await res.json()) as { id: string };
	return { user, customerId: customer.id };
}

async function createProject(
	cookie: string,
	customerId: string,
	extra: object = {},
) {
	const res = await request('POST', '/projects', {
		cookie,
		body: { customerId, title: 'Website', ...extra },
	});
	expect(res.status).toBe(201);
	return (await res.json()) as Project;
}

async function setStatusInDb(projectId: string, status: string) {
	await pool.query('UPDATE projects SET status = $1 WHERE id = $2', [
		status,
		projectId,
	]);
}

describe('authentication required', () => {
	it.each([
		['GET', '/projects'],
		['POST', '/projects'],
		['GET', `/projects/${FAKE_ID}`],
		['PUT', `/projects/${FAKE_ID}`],
		['POST', `/projects/${FAKE_ID}/status`],
		['PUT', `/projects/${FAKE_ID}/items`],
		['POST', `/projects/${FAKE_ID}/share-link`],
		['DELETE', `/projects/${FAKE_ID}/share-link`],
	])('%s %s returns 401 without a login', async (method, path) => {
		const res = await request(method, path, { body: {} });
		expect(res.status).toBe(401);
	});
});

describe('customer share links', () => {
	it('shows only safe project status fields without authentication', async () => {
		const { user, customerId } = await userWithCustomer('share-status');
		const project = await createProject(user.cookie, customerId, {
			description: 'Private internal notes',
			deadline: '2026-12-31',
			items: [ITEM],
		});

		const created = await request(
			'POST',
			`/projects/${project.id}/share-link`,
			{ cookie: user.cookie },
		);
		expect(created.status).toBe(201);
		const { token } = (await created.json()) as { token: string };
		expect(token).toMatch(/^[a-f0-9]{64}$/);

		const { rows } = await pool.query(
			'SELECT share_token_hash FROM projects WHERE id = $1',
			[project.id],
		);
		expect(rows[0].share_token_hash).toBe(
			createHash('sha256').update(token).digest('hex'),
		);
		expect(rows[0].share_token_hash).not.toBe(token);

		const shared = await request('GET', `/public/projects/${token}`);
		expect(shared.status).toBe(200);
		expect(shared.headers.get('cache-control')).toBe('no-store');
		expect(shared.headers.get('x-robots-tag')).toBe('noindex, nofollow');
		const publicProject = await shared.json();
		expect(publicProject).toMatchObject({
			title: 'Website',
			status: 'inquiry',
		});
		expect(Object.keys(publicProject).sort()).toEqual([
			'status',
			'statusChangedAt',
			'title',
		]);

		const changed = await request('POST', `/projects/${project.id}/status`, {
			cookie: user.cookie,
			body: { status: 'quote' },
		});
		expect(changed.status).toBe(200);
		const refreshed = await request('GET', `/public/projects/${token}`);
		expect(await refreshed.json()).toMatchObject({ status: 'quote' });

		const privateProject = await request('GET', `/projects/${project.id}`, {
			cookie: user.cookie,
		});
		expect(await privateProject.json()).toMatchObject({ shareEnabled: true });
	});

	it('restricts link management to the project owner and revokes access', async () => {
		const owner = await userWithCustomer('share-owner');
		const other = await userWithCustomer('share-other');
		const project = await createProject(owner.user.cookie, owner.customerId);
		const created = await request(
			'POST',
			`/projects/${project.id}/share-link`,
			{ cookie: owner.user.cookie },
		);
		expect(created.status).toBe(201);
		const { token } = (await created.json()) as { token: string };

		const stolen = await request(
			'POST',
			`/projects/${project.id}/share-link`,
			{ cookie: other.user.cookie },
		);
		expect(stolen.status).toBe(404);
		const unauthorizedRevoke = await request(
			'DELETE',
			`/projects/${project.id}/share-link`,
			{ cookie: other.user.cookie },
		);
		expect(unauthorizedRevoke.status).toBe(404);
		expect((await request('GET', `/public/projects/${token}`)).status).toBe(200);

		const replaced = await request(
			'POST',
			`/projects/${project.id}/share-link`,
			{ cookie: owner.user.cookie },
		);
		expect(replaced.status).toBe(201);
		const { token: replacementToken } = (await replaced.json()) as {
			token: string;
		};
		expect(replacementToken).not.toBe(token);
		expect((await request('GET', `/public/projects/${token}`)).status).toBe(404);
		expect(
			(await request('GET', `/public/projects/${replacementToken}`)).status,
		).toBe(200);

		const revoked = await request(
			'DELETE',
			`/projects/${project.id}/share-link`,
			{ cookie: owner.user.cookie },
		);
		expect(revoked.status).toBe(200);
		expect(await revoked.json()).toEqual({ shareEnabled: false });
		expect(
			(await request('GET', `/public/projects/${replacementToken}`)).status,
		).toBe(404);
		expect((await request('GET', '/public/projects/not-a-token')).status).toBe(
			404,
		);
	});
});

describe('creating and reading', () => {
	it('creates a project with items and calculates totals', async () => {
		const { user, customerId } = await userWithCustomer('create');
		const project = await createProject(user.cookie, customerId, {
			deadline: '2026-12-31',
			items: [
				{
					description: 'Design',
					quantity: 12.5,
					unit: 'hour',
					unitPriceCents: 5000,
				},
				{
					description: 'Hosting setup',
					quantity: 1,
					unit: 'project',
					unitPriceCents: 15000,
				},
			],
		});
		expect(project.status).toBe('inquiry');
		expect(project.allowedNext).toEqual(['quote', 'cancelled']);
		expect(project.deadline).toBe('2026-12-31');
		expect(project.items.map((i) => i.lineTotalCents)).toEqual([62500, 15000]);
		expect(project.totalCents).toBe(77500);
		expect(typeof project.totalCents).toBe('number');
		expect(project.items[0].quantity).toBe(12.5);
		expect(project.items[0].description).toBe('Design'); // order is kept
	});

	it('rounds half a cent up, using one rule', async () => {
		const { user, customerId } = await userWithCustomer('round');
		const project = await createProject(user.cookie, customerId, {
			items: [
				{
					description: 'Half',
					quantity: 0.5,
					unit: 'piece',
					unitPriceCents: 333,
				},
			],
		});
		expect(project.items[0].lineTotalCents).toBe(167); // 166.5 rounds to 167
	});

	it('creates a project without items', async () => {
		const { user, customerId } = await userWithCustomer('noitems');
		const project = await createProject(user.cookie, customerId);
		expect(project.items).toEqual([]);
		expect(project.totalCents).toBe(0);
	});

	it('shows customer name and total in the list, and filters by status', async () => {
		const { user, customerId } = await userWithCustomer('list');
		const a = await createProject(user.cookie, customerId, {
			title: 'A',
			items: [ITEM],
		});
		const b = await createProject(user.cookie, customerId, { title: 'B' });
		await request('POST', `/projects/${b.id}/status`, {
			cookie: user.cookie,
			body: { status: 'quote' },
		});

		const all = await request('GET', '/projects', { cookie: user.cookie });
		const rows = (await all.json()) as {
			id: string;
			customerName: string;
			totalCents: number;
		}[];
		const rowA = rows.find((r) => r.id === a.id)!;
		expect(rowA.customerName).toBe('Customer of list');
		expect(rowA.totalCents).toBe(5000);

		const filtered = await request('GET', '/projects?status=quote', {
			cookie: user.cookie,
		});
		const quoted = (await filtered.json()) as { id: string }[];
		expect(quoted.map((r) => r.id)).toEqual([b.id]);

		const bad = await request('GET', '/projects?status=nonsense', {
			cookie: user.cookie,
		});
		expect(bad.status).toBe(400);
	});

	it('updates title, description and deadline but not the customer', async () => {
		const { user, customerId } = await userWithCustomer('details');
		const project = await createProject(user.cookie, customerId);
		const res = await request('PUT', `/projects/${project.id}`, {
			cookie: user.cookie,
			body: {
				title: 'Renamed',
				description: 'More detail',
				deadline: '2027-01-15',
				customerId: FAKE_ID,
			},
		});
		expect(res.status).toBe(200);
		const updated = (await res.json()) as Project;
		expect(updated.title).toBe('Renamed');
		expect(updated.deadline).toBe('2027-01-15');
		expect(updated.customerId).toBe(customerId);
	});

	it('returns 404 for an id that is not a UUID', async () => {
		const { user } = await userWithCustomer('baduuid');
		const res = await request('GET', '/projects/abc', { cookie: user.cookie });
		expect(res.status).toBe(404);
	});
});

describe('validation', () => {
	it.each([
		['missing title', { title: '' }],
		['customerId not a UUID', { customerId: 'abc' }],
		['deadline not a date', { deadline: 'tomorrow' }],
		['deadline that does not exist', { deadline: '2026-02-30' }],
		['quantity zero', { items: [{ ...ITEM, quantity: 0 }] }],
		['negative quantity', { items: [{ ...ITEM, quantity: -1 }] }],
		['three decimals in quantity', { items: [{ ...ITEM, quantity: 1.234 }] }],
		['fractional price', { items: [{ ...ITEM, unitPriceCents: 12.5 }] }],
		['negative price', { items: [{ ...ITEM, unitPriceCents: -1 }] }],
		['price as text', { items: [{ ...ITEM, unitPriceCents: '50' }] }],
		['empty item description', { items: [{ ...ITEM, description: '' }] }],
		['items not a list', { items: 'nope' }],
	])('rejects %s', async (_name, override) => {
		const { user, customerId } = await userWithCustomer('invalid');
		const res = await request('POST', '/projects', {
			cookie: user.cookie,
			body: { customerId, title: 'Valid', ...override },
		});
		expect(res.status).toBe(400);
	});

	it('rejects a customer that does not exist', async () => {
		const { user } = await userWithCustomer('nocust');
		const res = await request('POST', '/projects', {
			cookie: user.cookie,
			body: { customerId: FAKE_ID, title: 'Ghost' },
		});
		expect(res.status).toBe(400);
	});

	it('rejects an archived customer', async () => {
		const { user, customerId } = await userWithCustomer('archived');
		await request('DELETE', `/customers/${customerId}`, {
			cookie: user.cookie,
		});
		const res = await request('POST', '/projects', {
			cookie: user.cookie,
			body: { customerId, title: 'Too late' },
		});
		expect(res.status).toBe(400);
	});
});

describe('isolation between users', () => {
	it("user B cannot attach a project to user A's customer", async () => {
		const a = await userWithCustomer('cust-owner');
		const b = await makeUser('cust-thief');
		const res = await request('POST', '/projects', {
			cookie: b.cookie,
			body: { customerId: a.customerId, title: 'Stolen' },
		});
		expect(res.status).toBe(400);
		const { rows } = await pool.query(
			"SELECT count(*)::int AS n FROM projects WHERE title = 'Stolen'",
		);
		expect(rows[0].n).toBe(0);
	});

	it("user B cannot read, change, move or edit the items of user A's project", async () => {
		const a = await userWithCustomer('proj-owner');
		const b = await makeUser('proj-intruder');
		const project = await createProject(a.user.cookie, a.customerId, {
			title: 'Secret',
			items: [ITEM],
		});

		const read = await request('GET', `/projects/${project.id}`, {
			cookie: b.cookie,
		});
		expect(read.status).toBe(404);

		const update = await request('PUT', `/projects/${project.id}`, {
			cookie: b.cookie,
			body: { title: 'Hacked' },
		});
		expect(update.status).toBe(404);

		const move = await request('POST', `/projects/${project.id}/status`, {
			cookie: b.cookie,
			body: { status: 'quote' },
		});
		expect(move.status).toBe(404);

		const items = await request('PUT', `/projects/${project.id}/items`, {
			cookie: b.cookie,
			body: { items: [] },
		});
		expect(items.status).toBe(404);

		// A's project is untouched
		const still = await request('GET', `/projects/${project.id}`, {
			cookie: a.user.cookie,
		});
		const body = (await still.json()) as Project;
		expect(body.title).toBe('Secret');
		expect(body.status).toBe('inquiry');
		expect(body.items).toHaveLength(1);
	});

	it("user B's list never contains user A's projects", async () => {
		const a = await userWithCustomer('plist-a');
		const b = await makeUser('plist-b');
		await createProject(a.user.cookie, a.customerId);
		const res = await request('GET', '/projects', { cookie: b.cookie });
		expect(await res.json()).toEqual([]);
	});

	it('ignores a user_id sent in the request body', async () => {
		const a = await makeUser('pvictim');
		const b = await userWithCustomer('pattacker');
		const project = await createProject(b.user.cookie, b.customerId, {
			userId: a.id,
			user_id: a.id,
		});
		const { rows } = await pool.query(
			'SELECT user_id FROM projects WHERE id = $1',
			[project.id],
		);
		expect(rows[0].user_id).toBe(b.user.id);
	});
});

describe('status pipeline', () => {
	it('walks the whole happy path and reports the allowed next steps', async () => {
		const { user, customerId } = await userWithCustomer('happy');
		const project = await createProject(user.cookie, customerId);
		const path = [
			'quote',
			'accepted',
			'in_progress',
			'delivered',
			'invoiced',
			'paid',
		];
		for (const next of path) {
			const res = await request('POST', `/projects/${project.id}/status`, {
				cookie: user.cookie,
				body: { status: next },
			});
			expect(res.status).toBe(200);
			const body = (await res.json()) as Project;
			expect(body.status).toBe(next);
			expect(body.allowedNext).toEqual(
				TRANSITIONS[next as keyof typeof TRANSITIONS],
			);
		}
	});

	it('rejects an unknown or missing status', async () => {
		const { user, customerId } = await userWithCustomer('badstatus');
		const project = await createProject(user.cookie, customerId);
		for (const body of [{ status: 'nonsense' }, {}, null]) {
			const res = await request('POST', `/projects/${project.id}/status`, {
				cookie: user.cookie,
				body,
			});
			expect(res.status).toBe(400);
		}
	});

	it('records every change in the activity log', async () => {
		const { user, customerId } = await userWithCustomer('activity');
		const project = await createProject(user.cookie, customerId);
		await request('POST', `/projects/${project.id}/status`, {
			cookie: user.cookie,
			body: { status: 'quote' },
		});
		const { rows } = await pool.query(
			'SELECT action, details FROM activity_log WHERE project_id = $1 ORDER BY id',
			[project.id],
		);
		expect(rows.map((r) => r.action)).toEqual([
			'project.created',
			'status.changed',
		]);
		expect(rows[1].details).toEqual({ from: 'inquiry', to: 'quote' });
	});
});

// Every possible (from, to) pair: the allowed ones work, all others return 409
describe('every possible status move', () => {
	let cookie = '';
	let projectId = '';

	beforeAll(async () => {
		const { user, customerId } = await userWithCustomer('matrix');
		cookie = user.cookie;
		projectId = (await createProject(cookie, customerId)).id;
	});

	const pairs = STATUSES.flatMap((from) => STATUSES.map((to) => [from, to]));

	it.each(pairs)('%s -> %s', async (from, to) => {
		await setStatusInDb(projectId, from);
		const allowed = (
			TRANSITIONS[from as keyof typeof TRANSITIONS] as readonly string[]
		).includes(to);

		const res = await request('POST', `/projects/${projectId}/status`, {
			cookie,
			body: { status: to },
		});
		expect(res.status).toBe(allowed ? 200 : 409);

		const { rows } = await pool.query(
			'SELECT status FROM projects WHERE id = $1',
			[projectId],
		);
		expect(rows[0].status).toBe(allowed ? to : from);
	});
});

describe('line items', () => {
	it('replaces all items and updates the total', async () => {
		const { user, customerId } = await userWithCustomer('replace');
		const project = await createProject(user.cookie, customerId, {
			items: [ITEM, ITEM],
		});
		expect(project.items).toHaveLength(2);

		const res = await request('PUT', `/projects/${project.id}/items`, {
			cookie: user.cookie,
			body: {
				items: [
					{
						description: 'New',
						quantity: 2,
						unit: 'page',
						unitPriceCents: 1500,
					},
				],
			},
		});
		expect(res.status).toBe(200);
		const body = (await res.json()) as Project;
		expect(body.items).toHaveLength(1);
		expect(body.items[0].description).toBe('New');
		expect(body.totalCents).toBe(3000);

		const { rows } = await pool.query(
			'SELECT count(*)::int AS n FROM project_items WHERE project_id = $1',
			[project.id],
		);
		expect(rows[0].n).toBe(1);
	});

	it('can clear all items', async () => {
		const { user, customerId } = await userWithCustomer('clear');
		const project = await createProject(user.cookie, customerId, {
			items: [ITEM],
		});
		const res = await request('PUT', `/projects/${project.id}/items`, {
			cookie: user.cookie,
			body: { items: [] },
		});
		expect(((await res.json()) as Project).totalCents).toBe(0);
	});

	it('is editable while in progress or delivered', async () => {
		const { user, customerId } = await userWithCustomer('editable');
		const project = await createProject(user.cookie, customerId);
		for (const status of ['in_progress', 'delivered']) {
			await setStatusInDb(project.id, status);
			const res = await request('PUT', `/projects/${project.id}/items`, {
				cookie: user.cookie,
				body: { items: [ITEM] },
			});
			expect(res.status).toBe(200);
		}
	});

	it.each(['invoiced', 'paid', 'cancelled'])(
		'is locked once %s',
		async (status) => {
			const { user, customerId } = await userWithCustomer(`lock-${status}`);
			const project = await createProject(user.cookie, customerId, {
				items: [ITEM],
			});
			await setStatusInDb(project.id, status);

			const res = await request('PUT', `/projects/${project.id}/items`, {
				cookie: user.cookie,
				body: { items: [] },
			});
			expect(res.status).toBe(409);

			const { rows } = await pool.query(
				'SELECT count(*)::int AS n FROM project_items WHERE project_id = $1',
				[project.id],
			);
			expect(rows[0].n).toBe(1); // nothing was deleted
		},
	);

	it('keeps the old items when the new list is invalid', async () => {
		const { user, customerId } = await userWithCustomer('keepold');
		const project = await createProject(user.cookie, customerId, {
			items: [ITEM],
		});
		const res = await request('PUT', `/projects/${project.id}/items`, {
			cookie: user.cookie,
			body: { items: [{ ...ITEM, quantity: -5 }] },
		});
		expect(res.status).toBe(400);
		const { rows } = await pool.query(
			'SELECT count(*)::int AS n FROM project_items WHERE project_id = $1',
			[project.id],
		);
		expect(rows[0].n).toBe(1);
	});
});
