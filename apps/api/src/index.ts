import { serve } from '@hono/node-server';
import { Hono } from 'hono';

const app = new Hono();

app.get('/health', (c) => c.json({ ok: true }));

serve({ fetch: app.fetch, port: 3000 }, () => {
	console.log('API running on http://localhost:3000');
});
