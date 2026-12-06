import { app } from '../src/app.js';
import { pool } from '../src/db.js';

export const PASSWORD = 'test-password-123';

export function uniqueEmail(label: string) {
	return `test-${label}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`;
}

export async function request(
	method: string,
	path: string,
	opts: { body?: unknown; cookie?: string } = {},
) {
	const headers: Record<string, string> = {};
	const hasBody =
		opts.body !== undefined && method !== 'GET' && method !== 'HEAD';
	if (hasBody) headers['Content-Type'] = 'application/json';
	if (opts.cookie) headers['Cookie'] = opts.cookie;
	return app.request(path, {
		method,
		headers,
		body: hasBody ? JSON.stringify(opts.body) : undefined,
	});
}

// Registers a fresh user, logs in, and returns what tests need
export async function makeUser(label: string) {
	const email = uniqueEmail(label);
	await request('POST', '/auth/register', {
		body: { email, password: PASSWORD, displayName: label },
	});
	const login = await request('POST', '/auth/login', {
		body: { email, password: PASSWORD },
	});
	const cookie = (login.headers.get('set-cookie') ?? '').split(';')[0]; // "session=<token>"
	const { id } = (await login.json()) as { id: string };
	return { email, cookie, id };
}

// Deletes every user the tests created. Cascades to their sessions and customers.
export async function cleanupTestUsers() {
	await pool.query("DELETE FROM users WHERE email LIKE 'test-%@example.test'");
}

export async function closeDb() {
	await pool.end();
}
