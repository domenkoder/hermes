import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import pg from 'pg';

const app = new Hono();
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

app.get('/health', (c) => c.json({ ok: true }));
app.get('/health/db', async (c) => {
	const result = await pool.query('SELECT now() AS time');
	return c.json({ ok: true, time: result.rows[0].time });
});

serve({ fetch: app.fetch, port: 3000 }, () => {
	console.log('API running on http://localhost:3000');
});
