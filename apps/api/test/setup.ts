import { config, parse } from 'dotenv';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const testPath = path.resolve(process.cwd(), '.env.test');
const devPath = path.resolve(process.cwd(), '.env');

if (!existsSync(testPath)) {
	throw new Error(
		'Missing apps/api/.env.test. Tests need their own database branch.',
	);
}

config({ path: testPath, override: true });

const testUrl = process.env.DATABASE_URL;
if (!testUrl) throw new Error('.env.test has no DATABASE_URL');

if (existsSync(devPath)) {
	const devUrl = parse(readFileSync(devPath)).DATABASE_URL;
	if (devUrl && new URL(devUrl).host === new URL(testUrl).host) {
		throw new Error(
			'Refusing to run: .env.test points at the same database as .env',
		);
	}
}
