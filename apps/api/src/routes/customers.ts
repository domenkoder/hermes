import { Hono } from 'hono';
import { z } from 'zod';
import { pool } from '../db.js';
import { requireAuth, type AuthUser } from '../middleware/auth.js';

export const customers = new Hono<{ Variables: { user: AuthUser } }>();

// Every route in this file requires a logged-in user
customers.use(requireAuth);

// Turn "" into null so empty form fields are stored as "nothing"
const emptyToNull = (v: unknown) =>
	typeof v === 'string' && v.trim() === '' ? null : v;
const optText = (max: number) =>
	z.preprocess(emptyToNull, z.string().trim().max(max).nullable().optional());

const customerSchema = z.object({
	name: z.string().trim().min(1).max(200),
	company: optText(200),
	email: z.preprocess(
		emptyToNull,
		z.string().trim().email().max(254).nullable().optional(),
	),
	phone: optText(50),
	taxNumber: optText(50),
	addressLine: optText(200),
	postalCode: optText(20),
	city: optText(100),
	country: z.string().length(2).toUpperCase().default('SI'),
	paymentTermsDays: z.number().int().min(0).max(365).default(15),
	notes: optText(5000),
});

const idSchema = z.string().uuid();

// Rename database columns (snake_case) to JSON names (camelCase)
const COLUMNS = `
  id, name, company, email, phone,
  tax_number AS "taxNumber",
  address_line AS "addressLine",
  postal_code AS "postalCode",
  city, country,
  payment_terms_days AS "paymentTermsDays",
  notes,
  created_at AS "createdAt",
  updated_at AS "updatedAt"
`;

// List my customers
customers.get('/', async (c) => {
	const user = c.get('user');
	const result = await pool.query(
		`SELECT ${COLUMNS} FROM customers
     WHERE user_id = $1 AND archived_at IS NULL
     ORDER BY lower(name)`,
		[user.id],
	);
	return c.json(result.rows);
});

// Get one customer
customers.get('/:id', async (c) => {
	const user = c.get('user');
	const id = idSchema.safeParse(c.req.param('id'));
	if (!id.success) return c.json({ error: 'Not found' }, 404);

	const result = await pool.query(
		`SELECT ${COLUMNS} FROM customers
     WHERE id = $1 AND user_id = $2 AND archived_at IS NULL`,
		[id.data, user.id],
	);

	if (!result.rows[0]) return c.json({ error: 'Not found' }, 404);
	return c.json(result.rows[0]);
});

// Create
customers.post('/', async (c) => {
	const user = c.get('user');
	const parsed = customerSchema.safeParse(
		await c.req.json().catch((): null => null),
	);
	if (!parsed.success) {
		return c.json(
			{ error: 'Invalid input', issues: parsed.error.flatten().fieldErrors },
			400,
		);
	}
	const d = parsed.data;

	const result = await pool.query(
		`INSERT INTO customers
       (user_id, name, company, email, phone, tax_number, address_line,
        postal_code, city, country, payment_terms_days, notes)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
     RETURNING ${COLUMNS}`,
		[
			user.id,
			d.name,
			d.company ?? null,
			d.email ?? null,
			d.phone ?? null,
			d.taxNumber ?? null,
			d.addressLine ?? null,
			d.postalCode ?? null,
			d.city ?? null,
			d.country,
			d.paymentTermsDays,
			d.notes ?? null,
		],
	);
	return c.json(result.rows[0], 201);
});

// Replace (send the full customer; fields left out are cleared)
customers.put('/:id', async (c) => {
	const user = c.get('user');
	const id = idSchema.safeParse(c.req.param('id'));
	if (!id.success) return c.json({ error: 'Not found' }, 404);

	const parsed = customerSchema.safeParse(
		await c.req.json().catch((): null => null),
	);
	if (!parsed.success) {
		return c.json(
			{ error: 'Invalid input', issues: parsed.error.flatten().fieldErrors },
			400,
		);
	}
	const d = parsed.data;

	const result = await pool.query(
		`UPDATE customers SET
       name=$3, company=$4, email=$5, phone=$6, tax_number=$7, address_line=$8,
       postal_code=$9, city=$10, country=$11, payment_terms_days=$12, notes=$13,
       updated_at = now()
     WHERE id = $1 AND user_id = $2 AND archived_at IS NULL
     RETURNING ${COLUMNS}`,
		[
			id.data,
			user.id,
			d.name,
			d.company ?? null,
			d.email ?? null,
			d.phone ?? null,
			d.taxNumber ?? null,
			d.addressLine ?? null,
			d.postalCode ?? null,
			d.city ?? null,
			d.country,
			d.paymentTermsDays,
			d.notes ?? null,
		],
	);
	if (!result.rows[0]) return c.json({ error: 'Not found' }, 404);
	return c.json(result.rows[0]);
});

// "Delete" = archive. The row stays so old projects and invoices still point at it.
customers.delete('/:id', async (c) => {
	const user = c.get('user');
	const id = idSchema.safeParse(c.req.param('id'));
	if (!id.success) return c.json({ error: 'Not found' }, 404);

	const result = await pool.query(
		`UPDATE customers SET archived_at = now()
     WHERE id = $1 AND user_id = $2 AND archived_at IS NULL`,
		[id.data, user.id],
	);
	if (result.rowCount === 0) return c.json({ error: 'Not found' }, 404);
	return c.json({ ok: true });
});
