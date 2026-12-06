import { Hono } from 'hono';
import argon2 from 'argon2';
import { z } from 'zod';
import { pool } from '../db.js';
import { setCookie, getCookie, deleteCookie } from 'hono/cookie';
import {
	createSession,
	hashToken,
	SESSION_COOKIE,
	SESSION_MAX_AGE,
} from '../session.js';
import { requireAuth, type AuthUser } from '../middleware/auth.js';

const registerSchema = z.object({
	email: z.string().trim().email().max(254),
	password: z.string().min(10).max(128),
	displayName: z.string().trim().min(1).max(100),
});

export const auth = new Hono<{ Variables: { user: AuthUser } }>();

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

const loginSchema = z.object({
	email: z.string().trim().email(),
	password: z.string().min(1).max(128),
});

const dummyHash = await argon2.hash('not-a-real-password');

auth.post('/login', async (c) => {
	const parsed = loginSchema.safeParse(
		await c.req.json().catch((): null => null),
	);
	if (!parsed.success) return c.json({ error: 'Invalid input' }, 400);
	const { email, password } = parsed.data;

	const result = await pool.query(
		`SELECT id, email, display_name, password_hash
     FROM users WHERE lower(email) = lower($1)`,
		[email],
	);
	const user = result.rows[0];

	const ok = await argon2.verify(user?.password_hash ?? dummyHash, password);
	if (!user || !ok) return c.json({ error: 'Wrong email or password' }, 401);

	const token = await createSession(user.id);
	setCookie(c, SESSION_COOKIE, token, {
		httpOnly: true,
		secure: process.env.NODE_ENV === 'production',
		sameSite: 'Lax',
		path: '/',
		maxAge: SESSION_MAX_AGE,
	});
	return c.json({
		id: user.id,
		email: user.email,
		displayName: user.display_name,
	});
});

auth.post('/logout', async (c) => {
	const token = getCookie(c, SESSION_COOKIE);
	if (token)
		await pool.query('DELETE FROM sessions WHERE id = $1', [hashToken(token)]);
	deleteCookie(c, SESSION_COOKIE, { path: '/' });
	return c.json({ ok: true });
});

auth.get('/me', requireAuth, (c) => c.json(c.get('user')));
