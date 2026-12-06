import { createMiddleware } from 'hono/factory';
import { getCookie } from 'hono/cookie';
import { pool } from '../db.js';
import { SESSION_COOKIE, hashToken } from '../session.js';

export type AuthUser = { id: string; email: string; displayName: string };

export const requireAuth = createMiddleware<{ Variables: { user: AuthUser } }>(
	async (c, next) => {
		const token = getCookie(c, SESSION_COOKIE);
		if (!token) return c.json({ error: 'Not logged in' }, 401);

		const result = await pool.query(
			`SELECT u.id, u.email, u.display_name
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.id = $1 AND s.expires_at > now()`,
			[hashToken(token)],
		);
		const row = result.rows[0];
		if (!row) return c.json({ error: 'Not logged in' }, 401);

		c.set('user', {
			id: row.id,
			email: row.email,
			displayName: row.display_name,
		});
		await next();
	},
);
