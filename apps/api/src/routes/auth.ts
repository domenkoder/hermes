import { Hono } from 'hono';
import argon2 from 'argon2';
import { z } from 'zod';
import { pool } from '../db.js';

const registerSchema = z.object({
	email: z.string().trim().email().max(254),
	password: z.string().min(10).max(128),
	displayName: z.string().trim().min(1).max(100),
});

export const auth = new Hono();

auth.post('/register', async (c) => {
	const body = await c.req.json().catch((): null => null);
	const parsed = registerSchema.safeParse(body);
	if (!parsed.success) {
		return c.json(
			{ error: 'Invalid input', issues: parsed.error.flatten().fieldErrors },
			400,
		);
	}

	const { email, password, displayName } = parsed.data;
	const passwordHash = await argon2.hash(password);

	try {
		const result = await pool.query(
			`INSERT INTO users (email, password_hash, display_name)
       VALUES ($1, $2, $3)
       RETURNING id, email, display_name`,
			[email, passwordHash, displayName],
		);
		return c.json(result.rows[0], 201);
	} catch (err: any) {
		if (err.code === '23505') {
			return c.json({ error: 'Email already registered' }, 409);
		}
		throw err;
	}
});
