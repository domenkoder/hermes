import { centsToInput, parseMoneyToCents } from './format';
import type { Item } from '../types';

// What the form holds: everything is text while you type
export type ItemDraft = {
	description: string;
	quantity: string;
	unit: string;
	price: string;
};

// What the API wants
export type ItemPayload = {
	description: string;
	quantity: number;
	unit: string;
	unitPriceCents: number;
};

export const emptyDraft = (): ItemDraft => ({
	description: '',
	quantity: '1',
	unit: 'hour',
	price: '',
});

export const draftFromItem = (i: Item): ItemDraft => ({
	description: i.description,
	quantity: String(i.quantity),
	unit: i.unit,
	price: centsToInput(i.unitPriceCents),
});

export function parseQuantity(s: string): number | null {
	const n = Number(s.trim().replace(',', '.'));
	if (!Number.isFinite(n) || n <= 0 || n > 100_000) return null;
	return Math.abs(n * 100 - Math.round(n * 100)) < 1e-9 ? n : null; // max 2 decimals
}

export function draftsToPayload(
	drafts: ItemDraft[],
): { items: ItemPayload[] } | { error: string } {
	const items: ItemPayload[] = [];
	for (const [index, d] of drafts.entries()) {
		const row = `Item ${index + 1}`;
		if (!d.description.trim()) return { error: `${row}: add a description` };
		const quantity = parseQuantity(d.quantity);
		if (quantity === null) {
			return {
				error: `${row}: quantity must be a positive number with at most 2 decimals`,
			};
		}
		if (!d.unit.trim())
			return { error: `${row}: add a unit (hour, page, project...)` };
		const unitPriceCents = parseMoneyToCents(d.price);
		if (unitPriceCents === null)
			return { error: `${row}: enter a valid price, like 50 or 49.90` };
		items.push({
			description: d.description.trim(),
			quantity,
			unit: d.unit.trim(),
			unitPriceCents,
		});
	}
	return { items };
}

// A preview while typing. The server's numbers are the real ones.
export function previewLineCents(d: ItemDraft): number | null {
	const q = parseQuantity(d.quantity);
	const p = parseMoneyToCents(d.price);
	if (q === null || p === null) return null;
	return Math.round((Math.round(q * 100) * p) / 100);
}
