import { afterAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db.js';
import {
	PASSWORD,
	cleanupTestUsers,
	closeDb,
	makeUser,
	request,
	uniqueEmail,
} from './helpers.js';

afterAll(async () => {
	await cleanupTestUsers();
	await closeDb();
});

describe('registration', () => {
	it('creates a user and never returns the password or hash', async () => {
		const email = uniqueEmail('reg');
		const res = await request('POST', '/auth/register', {
			body: { email, password: PASSWORD, displayName: 'Reg' },
		});
		expect(res.status).toBe(201);
		const text = await res.text();
		expect(text).toContain(email);
		expect(text).not.toContain(PASSWORD);
		expect(text).not.toContain('argon2');
	});

	it('stores an argon2id hash, not the password', async () => {
		const email = uniqueEmail('hash');
		await request('POST', '/auth/register', {
			body: { email, password: PASSWORD, displayName: 'Hash' },
		});
		const { rows } = await pool.query(
			'SELECT password_hash FROM users WHERE email = $1',
			[email],
		);
		expect(rows[0].password_hash.startsWith('$argon2id$')).toBe(true);
		expect(rows[0].password_hash).not.toContain(PASSWORD);
	});

	it('rejects a duplicate email', async () => {
		const email = uniqueEmail('dup');
		const body = { email, password: PASSWORD, displayName: 'Dup' };
		await request('POST', '/auth/register', { body });
		const res = await request('POST', '/auth/register', { body });
		expect(res.status).toBe(409);
	});

	it('rejects a duplicate email that differs only in letter case', async () => {
		const email = uniqueEmail('case');
		await request('POST', '/auth/register', {
			body: { email, password: PASSWORD, displayName: 'Case' },
		});
		const res = await request('POST', '/auth/register', {
			body: {
				email: email.toUpperCase(),
				password: PASSWORD,
				displayName: 'Case2',
			},
		});
		expect(res.status).toBe(409);
	});

	it('rejects a short password', async () => {
		const res = await request('POST', '/auth/register', {
			body: {
				email: uniqueEmail('short'),
				password: 'abc',
				displayName: 'Short',
			},
		});
		expect(res.status).toBe(400);
	});

	it('rejects an invalid email', async () => {
		const res = await request('POST', '/auth/register', {
			body: { email: 'not-an-email', password: PASSWORD, displayName: 'Bad' },
		});
		expect(res.status).toBe(400);
	});

	it('rejects a request with no JSON body', async () => {
		const res = await request('POST', '/auth/register');
		expect(res.status).toBe(400);
	});
});

describe('login', () => {
	it('sets a session cookie that is HttpOnly and SameSite=Lax', async () => {
		const email = uniqueEmail('login');
		await request('POST', '/auth/register', {
			body: { email, password: PASSWORD, displayName: 'Login' },
		});
		const res = await request('POST', '/auth/login', {
			body: { email, password: PASSWORD },
		});
		expect(res.status).toBe(200);
		const cookie = res.headers.get('set-cookie') ?? '';
		expect(cookie).toContain('session=');
		expect(cookie).toContain('HttpOnly');
		expect(cookie).toContain('SameSite=Lax');
	});

	it('rejects a wrong password and an unknown email with the same message', async () => {
		const user = await makeUser('wrongpw');
		const wrongPw = await request('POST', '/auth/login', {
			body: { email: user.email, password: 'completely-wrong' },
		});
		const noUser = await request('POST', '/auth/login', {
			body: { email: uniqueEmail('ghost'), password: PASSWORD },
		});
		expect(wrongPw.status).toBe(401);
		expect(noUser.status).toBe(401);
		expect(await wrongPw.text()).toBe(await noUser.text());
	});
});

describe('sessions', () => {
	it('rejects /auth/me without a cookie', async () => {
		const res = await request('GET', '/auth/me');
		expect(res.status).toBe(401);
	});

	it('rejects a made-up cookie', async () => {
		const res = await request('GET', '/auth/me', {
			cookie: 'session=not-a-real-token',
		});
		expect(res.status).toBe(401);
	});

	it('accepts a valid session', async () => {
		const user = await makeUser('me');
		const res = await request('GET', '/auth/me', { cookie: user.cookie });
		expect(res.status).toBe(200);
		expect(((await res.json()) as { email: string }).email).toBe(user.email);
	});

	it('stores only a hash of the token in the database', async () => {
		const user = await makeUser('tokenhash');
		const token = user.cookie.split('=')[1];
		const { rows } = await pool.query(
			'SELECT id FROM sessions WHERE user_id = $1',
			[user.id],
		);
		expect(rows.length).toBeGreaterThan(0);
		for (const row of rows) {
			expect(row.id).not.toBe(token);
			expect(row.id).toHaveLength(64);
		}
	});

	it('rejects an expired session', async () => {
		const user = await makeUser('expired');
		await pool.query(
			"UPDATE sessions SET expires_at = now() - interval '1 minute' WHERE user_id = $1",
			[user.id],
		);
		const res = await request('GET', '/auth/me', { cookie: user.cookie });
		expect(res.status).toBe(401);
	});

	it('logout kills the session on the server', async () => {
		const user = await makeUser('logout');
		const out = await request('POST', '/auth/logout', { cookie: user.cookie });
		expect(out.status).toBe(200);
		const res = await request('GET', '/auth/me', { cookie: user.cookie });
		expect(res.status).toBe(401);
	});
});
