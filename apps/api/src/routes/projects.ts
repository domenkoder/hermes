import { Hono } from 'hono';
import { z } from 'zod';
import { randomBytes } from 'node:crypto';
import { pool, withTransaction, type Db } from '../db.js';
import { requireAuth, type AuthUser } from '../middleware/auth.js';
import { hashToken } from '../session.js';
import { dateOnly, emptyToNull, idSchema, optText } from '../validation.js';
import {
	STATUSES,
	TRANSITIONS,
	isItemsLocked,
	type Status,
} from '../status.js';

export const projects = new Hono<{ Variables: { user: AuthUser } }>();

projects.use(requireAuth);

// ---------- input rules ----------

const twoDecimals = (n: number) =>
	Math.abs(n * 100 - Math.round(n * 100)) < 1e-9;

const itemSchema = z.object({
	description: z.string().trim().min(1).max(500),
	quantity: z
		.number()
		.positive()
		.max(100_000)
		.refine(twoDecimals, 'At most 2 decimals'),
	unit: z.string().trim().min(1).max(30).default('hour'),
	// whole cents: 5000 means 50.00
	unitPriceCents: z.number().int().min(0).max(100_000_000),
});
type Item = z.infer<typeof itemSchema>;

const itemsSchema = z.array(itemSchema).max(100);

const projectSchema = z.object({
	customerId: z.string().uuid(),
	title: z.string().trim().min(1).max(200),
	description: optText(5000),
	deadline: z.preprocess(emptyToNull, dateOnly.nullable().optional()),
	items: itemsSchema.default([]),
});

// Editing details never changes the customer or the items
const detailsSchema = projectSchema.omit({ customerId: true, items: true });

const statusSchema = z.object({ status: z.enum(STATUSES) });
const listQuerySchema = z.object({ status: z.enum(STATUSES).optional() });

// ---------- helpers ----------

async function log(
	db: Db,
	userId: string,
	projectId: string,
	action: string,
	details: object = {},
) {
	await db.query(
		`INSERT INTO activity_log (user_id, project_id, action, details) VALUES ($1, $2, $3, $4)`,
		[userId, projectId, action, JSON.stringify(details)],
	);
}

// One query inserts every item. WITH ORDINALITY numbers them to keep their order.
async function insertItems(db: Db, projectId: string, items: Item[]) {
	if (items.length === 0) return;
	await db.query(
		`INSERT INTO project_items (project_id, description, quantity, unit, unit_price_cents, position)
     SELECT $1::uuid, t.d, t.q, t.u, t.p, t.n - 1
     FROM unnest($2::text[], $3::numeric[], $4::text[], $5::bigint[])
          WITH ORDINALITY AS t(d, q, u, p, n)`,
		[
			projectId,
			items.map((i) => i.description),
			items.map((i) => i.quantity),
			items.map((i) => i.unit),
			items.map((i) => i.unitPriceCents),
		],
	);
}

// Loads one project with its items. Ownership is checked here, in one place.
async function loadProject(db: Db, userId: string, id: string) {
	const p = await db.query(
		`SELECT p.id, p.title, p.description, p.status,
            p.deadline::text AS deadline,
            p.customer_id AS "customerId",
            c.name AS "customerName",
            p.share_token_hash IS NOT NULL AS "shareEnabled",
            p.status_changed_at AS "statusChangedAt",
            p.created_at AS "createdAt",
            p.updated_at AS "updatedAt"
     FROM projects p
     JOIN customers c ON c.id = p.customer_id AND c.user_id = p.user_id
     WHERE p.id = $1 AND p.user_id = $2`,
		[id, userId],
	);
	const project = p.rows[0];
	if (!project) return null;

	// Only reached after the ownership check above passed
	const itemRows = await db.query(
		`SELECT id, description,
            quantity::float8 AS quantity,
            unit,
            unit_price_cents::int AS "unitPriceCents",
            round(quantity * unit_price_cents)::float8 AS "lineTotalCents",
            position
     FROM project_items
     WHERE project_id = $1
     ORDER BY position, created_at`,
		[id],
	);
	const items = itemRows.rows as { lineTotalCents: number }[];
	const status = project.status as Status;

	return {
		...project,
		items,
		totalCents: items.reduce((sum, i) => sum + i.lineTotalCents, 0),
		allowedNext: TRANSITIONS[status],
		itemsLocked: isItemsLocked(status),
	};
}

// ---------- routes ----------

// List my projects, newest activity first. Optional ?status=in_progress
projects.get('/', async (c) => {
	const user = c.get('user');
	const q = listQuerySchema.safeParse({ status: c.req.query('status') });
	if (!q.success) return c.json({ error: 'Invalid status filter' }, 400);

	const params: unknown[] = [user.id];
	let where = 'p.user_id = $1';
	if (q.data.status) {
		params.push(q.data.status);
		where += ' AND p.status = $2::project_status';
	}

	const result = await pool.query(
		`SELECT p.id, p.title, p.status,
            p.deadline::text AS deadline,
            p.customer_id AS "customerId",
            c.name AS "customerName",
            p.updated_at AS "updatedAt",
            COALESCE((SELECT SUM(round(i.quantity * i.unit_price_cents))
                      FROM project_items i WHERE i.project_id = p.id), 0)::float8 AS "totalCents"
     FROM projects p
     JOIN customers c ON c.id = p.customer_id AND c.user_id = p.user_id
     WHERE ${where}
     ORDER BY p.updated_at DESC`,
		params,
	);
	return c.json(result.rows);
});

projects.get('/:id', async (c) => {
	const user = c.get('user');
	const id = idSchema.safeParse(c.req.param('id'));
	if (!id.success) return c.json({ error: 'Not found' }, 404);

	const project = await loadProject(pool, user.id, id.data);
	if (!project) return c.json({ error: 'Not found' }, 404);
	return c.json(project);
});

projects.post('/', async (c) => {
	const user = c.get('user');
	const parsed = projectSchema.safeParse(
		await c.req.json().catch((): null => null),
	);
	if (!parsed.success) {
		return c.json(
			{ error: 'Invalid input', issues: parsed.error.flatten().fieldErrors },
			400,
		);
	}
	const d = parsed.data;

	const created = await withTransaction(async (db) => {
		// The customer must be mine and not archived
		const customer = await db.query(
			`SELECT 1 FROM customers WHERE id = $1 AND user_id = $2 AND archived_at IS NULL`,
			[d.customerId, user.id],
		);
		if (!customer.rowCount) return null;

		const inserted = await db.query(
			`INSERT INTO projects (user_id, customer_id, title, description, deadline)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id`,
			[
				user.id,
				d.customerId,
				d.title,
				d.description ?? null,
				d.deadline ?? null,
			],
		);
		const id = inserted.rows[0].id as string;
		await insertItems(db, id, d.items);
		await log(db, user.id, id, 'project.created', { title: d.title });
		return loadProject(db, user.id, id);
	});

	if (!created) {
		return c.json(
			{ error: 'Invalid input', issues: { customerId: ['Unknown customer'] } },
			400,
		);
	}
	return c.json(created, 201);
});

projects.post('/:id/share-link', async (c) => {
	const user = c.get('user');
	const id = idSchema.safeParse(c.req.param('id'));
	if (!id.success) return c.json({ error: 'Not found' }, 404);

	const token = randomBytes(32).toString('hex');
	const enabled = await withTransaction(async (db) => {
		const result = await db.query(
			`UPDATE projects
       SET share_token_hash = $3
       WHERE id = $1 AND user_id = $2
       RETURNING id`,
			[id.data, user.id, hashToken(token)],
		);
		if (!result.rowCount) return false;
		await log(db, user.id, id.data, 'share_link.created');
		return true;
	});

	if (!enabled) return c.json({ error: 'Not found' }, 404);
	return c.json({ token }, 201);
});

projects.delete('/:id/share-link', async (c) => {
	const user = c.get('user');
	const id = idSchema.safeParse(c.req.param('id'));
	if (!id.success) return c.json({ error: 'Not found' }, 404);

	const revoked = await withTransaction(async (db) => {
		const result = await db.query(
			`UPDATE projects
       SET share_token_hash = NULL
       WHERE id = $1 AND user_id = $2
       RETURNING id`,
			[id.data, user.id],
		);
		if (!result.rowCount) return false;
		await log(db, user.id, id.data, 'share_link.revoked');
		return true;
	});

	if (!revoked) return c.json({ error: 'Not found' }, 404);
	return c.json({ shareEnabled: false });
});

// Update title, description and deadline
projects.put('/:id', async (c) => {
	const user = c.get('user');
	const id = idSchema.safeParse(c.req.param('id'));
	if (!id.success) return c.json({ error: 'Not found' }, 404);

	const parsed = detailsSchema.safeParse(
		await c.req.json().catch((): null => null),
	);
	if (!parsed.success) {
		return c.json(
			{ error: 'Invalid input', issues: parsed.error.flatten().fieldErrors },
			400,
		);
	}
	const d = parsed.data;

	const updated = await withTransaction(async (db) => {
		const result = await db.query(
			`UPDATE projects SET title = $3, description = $4, deadline = $5, updated_at = now()
       WHERE id = $1 AND user_id = $2
       RETURNING id`,
			[id.data, user.id, d.title, d.description ?? null, d.deadline ?? null],
		);
		if (!result.rowCount) return null;
		await log(db, user.id, id.data, 'project.updated', { title: d.title });
		return loadProject(db, user.id, id.data);
	});

	if (!updated) return c.json({ error: 'Not found' }, 404);
	return c.json(updated);
});

// Move to another status
projects.post('/:id/status', async (c) => {
	const user = c.get('user');
	const id = idSchema.safeParse(c.req.param('id'));
	if (!id.success) return c.json({ error: 'Not found' }, 404);

	const parsed = statusSchema.safeParse(
		await c.req.json().catch((): null => null),
	);
	if (!parsed.success) return c.json({ error: 'Invalid status' }, 400);
	const to = parsed.data.status;

	const outcome = await withTransaction(async (db) => {
		// FOR UPDATE locks the row, so two simultaneous requests can't both pass the check
		const current = await db.query(
			`SELECT status FROM projects WHERE id = $1 AND user_id = $2 FOR UPDATE`,
			[id.data, user.id],
		);
		if (!current.rows[0]) return { kind: 'notfound' as const };

		const from = current.rows[0].status as Status;
		if (!TRANSITIONS[from].includes(to))
			return { kind: 'invalid' as const, from };

		await db.query(
			`UPDATE projects SET status = $3, status_changed_at = now(), updated_at = now()
       WHERE id = $1 AND user_id = $2`,
			[id.data, user.id, to],
		);
		await log(db, user.id, id.data, 'status.changed', { from, to });
		return {
			kind: 'ok' as const,
			project: await loadProject(db, user.id, id.data),
		};
	});

	if (outcome.kind === 'notfound') return c.json({ error: 'Not found' }, 404);
	if (outcome.kind === 'invalid') {
		return c.json(
			{
				error: `Cannot move from ${outcome.from} to ${to}`,
				allowedNext: TRANSITIONS[outcome.from],
			},
			409,
		);
	}
	return c.json(outcome.project);
});

// Replace all line items at once (send the full list)
projects.put('/:id/items', async (c) => {
	const user = c.get('user');
	const id = idSchema.safeParse(c.req.param('id'));
	if (!id.success) return c.json({ error: 'Not found' }, 404);

	const parsed = z
		.object({ items: itemsSchema })
		.safeParse(await c.req.json().catch((): null => null));
	if (!parsed.success) {
		return c.json(
			{ error: 'Invalid input', issues: parsed.error.flatten().fieldErrors },
			400,
		);
	}

	const outcome = await withTransaction(async (db) => {
		const current = await db.query(
			`SELECT status FROM projects WHERE id = $1 AND user_id = $2 FOR UPDATE`,
			[id.data, user.id],
		);
		if (!current.rows[0]) return { kind: 'notfound' as const };
		if (isItemsLocked(current.rows[0].status as Status))
			return { kind: 'locked' as const };

		await db.query(`DELETE FROM project_items WHERE project_id = $1`, [
			id.data,
		]);
		await insertItems(db, id.data, parsed.data.items);
		await db.query(
			`UPDATE projects SET updated_at = now() WHERE id = $1 AND user_id = $2`,
			[id.data, user.id],
		);
		await log(db, user.id, id.data, 'items.replaced', {
			count: parsed.data.items.length,
		});
		return {
			kind: 'ok' as const,
			project: await loadProject(db, user.id, id.data),
		};
	});

	if (outcome.kind === 'notfound') return c.json({ error: 'Not found' }, 404);
	if (outcome.kind === 'locked') {
		return c.json(
			{
				error:
					"Items can't be changed once a project is invoiced, paid or cancelled",
			},
			409,
		);
	}
	return c.json(outcome.project);
});
