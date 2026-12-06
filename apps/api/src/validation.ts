import { z } from 'zod';

export const emptyToNull = (v: unknown) =>
	typeof v === 'string' && v.trim() === '' ? null : v;

export const optText = (max: number) =>
	z.preprocess(emptyToNull, z.string().trim().max(max).nullable().optional());

export const idSchema = z.string().uuid();

// Accepts only real calendar dates like 2026-12-31 (rejects 2026-02-30)
export function isRealDate(s: string) {
	const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
	if (!m) return false;
	const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
	const date = new Date(Date.UTC(y, mo - 1, d));
	return (
		date.getUTCFullYear() === y &&
		date.getUTCMonth() === mo - 1 &&
		date.getUTCDate() === d
	);
}

export const dateOnly = z
	.string()
	.refine(isRealDate, 'Use a real date like 2026-12-31');
