import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import pg from 'pg';

const client = new pg.Client({
	connectionString:
		process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL,
});
await client.connect();

await client.query(`
  CREATE TABLE IF NOT EXISTS migrations (
    name text PRIMARY KEY,
    applied_at timestamptz NOT NULL DEFAULT now()
  )
`);

const dir = path.join(import.meta.dirname, '../migrations');
const files = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort();

for (const file of files) {
	const done = await client.query('SELECT 1 FROM migrations WHERE name = $1', [
		file,
	]);
	if (done.rowCount) continue;

	const sql = await readFile(path.join(dir, file), 'utf8');
	await client.query('BEGIN');
	try {
		await client.query(sql);
		await client.query('INSERT INTO migrations (name) VALUES ($1)', [file]);
		await client.query('COMMIT');
		console.log('applied', file);
	} catch (err) {
		await client.query('ROLLBACK');
		throw err;
	}
}

await client.end();
