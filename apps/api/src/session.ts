import { randomBytes, createHash } from 'node:crypto';
import { pool } from './db.js';

const SESSION_DAYS = 30;
export const SESSION_COOKIE = 'session';
export const SESSION_MAX_AGE = SESSION_DAYS * 24 * 60 * 60;

export function hashToken(token: string) {
	return createHash('sha256').update(token).digest('hex');
}

export async function createSession(userId: string) {
	const token = randomBytes(32).toString('base64url');
	await pool.query(
		`INSERT INTO sessions (id, user_id, expires_at)
     VALUES ($1, $2, now() + make_interval(days => $3::int))`,
		[hashToken(token), userId, SESSION_DAYS],
	);
	return token;
}
