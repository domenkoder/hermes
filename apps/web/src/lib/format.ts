const euro = new Intl.NumberFormat('sl-SI', {
	style: 'currency',
	currency: 'EUR',
});

export const formatMoney = (cents: number) => euro.format(cents / 100);

// "12,50" or "12.50" becomes 1250. Returns null if it isn't a valid amount.
// Works on the text, never on floating point numbers.
export function parseMoneyToCents(input: string): number | null {
	const s = input.trim().replace(/\s/g, '').replace(',', '.');
	const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(s);
	if (!m) return null;
	const cents = Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
	return Number.isSafeInteger(cents) && cents <= 100_000_000 ? cents : null;
}

export const centsToInput = (cents: number) => (cents / 100).toFixed(2);
