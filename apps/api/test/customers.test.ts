import { afterAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db.js';
import { cleanupTestUsers, closeDb, makeUser, request } from './helpers.js';

afterAll(async () => {
	await cleanupTestUsers();
	await closeDb();
});

const FAKE_ID = '00000000-0000-0000-0000-000000000000';

async function createCustomer(cookie: string, name = 'Test Customer') {
	const res = await request('POST', '/customers', { cookie, body: { name } });
	expect(res.status).toBe(201);
	return (await res.json()) as { id: string; name: string };
}

describe('authentication required', () => {
	it.each([
		['GET', '/customers'],
		['POST', '/customers'],
		['GET', `/customers/${FAKE_ID}`],
		['PUT', `/customers/${FAKE_ID}`],
		['DELETE', `/customers/${FAKE_ID}`],
	])('%s %s returns 401 without a login', async (method, path) => {
		const res = await request(method, path, { body: { name: 'x' } });
		expect(res.status).toBe(401);
	});
});

describe('basic behaviour', () => {
	it('creates a customer and lists it', async () => {
		const user = await makeUser('basic');
		const created = await createCustomer(user.cookie, 'Acme');
		const list = await request('GET', '/customers', { cookie: user.cookie });
		const rows = (await list.json()) as { id: string }[];
		expect(rows.map((r) => r.id)).toContain(created.id);
	});

	it('rejects a customer without a name', async () => {
		const user = await makeUser('noname');
		const res = await request('POST', '/customers', {
			cookie: user.cookie,
			body: { company: 'X' },
		});
		expect(res.status).toBe(400);
	});

	it('rejects an invalid email', async () => {
		const user = await makeUser('bademail');
		const res = await request('POST', '/customers', {
			cookie: user.cookie,
			body: { name: 'X', email: 'nope' },
		});
		expect(res.status).toBe(400);
	});

	it('returns 404 for an id that is not a UUID', async () => {
		const user = await makeUser('baduuid');
		const res = await request('GET', '/customers/abc', { cookie: user.cookie });
		expect(res.status).toBe(404);
	});

	it('hides an archived customer', async () => {
		const user = await makeUser('archive');
		const created = await createCustomer(user.cookie);
		const del = await request('DELETE', `/customers/${created.id}`, {
			cookie: user.cookie,
		});
		expect(del.status).toBe(200);
		const get = await request('GET', `/customers/${created.id}`, {
			cookie: user.cookie,
		});
		expect(get.status).toBe(404);
		const list = await request('GET', '/customers', { cookie: user.cookie });
		const rows = (await list.json()) as { id: string }[];
		expect(rows.map((r) => r.id)).not.toContain(created.id);
	});
});

describe('isolation between users', () => {
	it("user B cannot read, change, or delete user A's customer", async () => {
		const a = await makeUser('owner');
		const b = await makeUser('intruder');
		const customer = await createCustomer(a.cookie, 'Secret Client');

		const read = await request('GET', `/customers/${customer.id}`, {
			cookie: b.cookie,
		});
		expect(read.status).toBe(404);

		const update = await request('PUT', `/customers/${customer.id}`, {
			cookie: b.cookie,
			body: { name: 'Hacked' },
		});
		expect(update.status).toBe(404);

		const del = await request('DELETE', `/customers/${customer.id}`, {
			cookie: b.cookie,
		});
		expect(del.status).toBe(404);

		// Prove nothing changed: A still sees the original, unarchived customer
		const still = await request('GET', `/customers/${customer.id}`, {
			cookie: a.cookie,
		});
		expect(still.status).toBe(200);
		expect(((await still.json()) as { name: string }).name).toBe(
			'Secret Client',
		);
	});

	it("user B's list never contains user A's customers", async () => {
		const a = await makeUser('lista');
		const b = await makeUser('listb');
		await createCustomer(a.cookie, 'Only A');
		const list = await request('GET', '/customers', { cookie: b.cookie });
		expect(await list.json()).toEqual([]);
	});

	it('ignores a user_id sent in the request body', async () => {
		const a = await makeUser('victim');
		const b = await makeUser('attacker');
		const res = await request('POST', '/customers', {
			cookie: b.cookie,
			body: { name: 'Planted', userId: a.id, user_id: a.id },
		});
		const created = (await res.json()) as { id: string };
		const { rows } = await pool.query(
			'SELECT user_id FROM customers WHERE id = $1',
			[created.id],
		);
		expect(rows[0].user_id).toBe(b.id);
	});
});

describe('hostile input', () => {
	it('stores SQL-looking text as plain text and leaves the table intact', async () => {
		const user = await makeUser('sqli');
		const evil = "Robert'); DROP TABLE customers; --";
		const created = await createCustomer(user.cookie, evil);
		expect(created.name).toBe(evil);
		const { rows } = await pool.query(
			'SELECT count(*)::int AS n FROM customers',
		);
		expect(rows[0].n).toBeGreaterThan(0);
	});
});
