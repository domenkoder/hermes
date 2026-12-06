import { Hono } from 'hono';
import { z } from 'zod';
import { pool } from '../db.js';
import { hashToken } from '../session.js';

const shareTokenSchema = z.string().regex(/^[a-f0-9]{64}$/);

export const publicRoutes = new Hono();

publicRoutes.get('/projects/:token', async (c) => {
	c.header('Cache-Control', 'no-store');
	c.header('X-Robots-Tag', 'noindex, nofollow');

	const parsed = shareTokenSchema.safeParse(c.req.param('token'));
	if (!parsed.success) return c.json({ error: 'Not found' }, 404);

	const result = await pool.query(
		`SELECT title, status, status_changed_at AS "statusChangedAt"
     FROM projects
     WHERE share_token_hash = $1`,
		[hashToken(parsed.data)],
	);
	const project = result.rows[0];
	if (!project) return c.json({ error: 'Not found' }, 404);

	return c.json(project);
});
