import { Hono } from 'hono';
import { pool } from './db.js';
import { auth } from './routes/auth.js';
import { customers } from './routes/customers.js';
import { publicRoutes } from './routes/public.js';
import { projects } from './routes/projects.js';

export const app = new Hono();

app.get('/health', (c) => c.json({ ok: true }));

app.get('/health/db', async (c) => {
	const result = await pool.query('SELECT now() AS time');
	return c.json({ ok: true, time: result.rows[0].time });
});

app.route('/auth', auth);
app.route('/customers', customers);
app.route('/public', publicRoutes);
app.route('/projects', projects);
