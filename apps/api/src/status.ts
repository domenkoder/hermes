export const STATUSES = [
	'inquiry',
	'quote',
	'accepted',
	'in_progress',
	'delivered',
	'invoiced',
	'paid',
	'cancelled',
] as const;

export type Status = (typeof STATUSES)[number];

// Which moves are allowed from each status.
// Later, invoiced and paid will be set automatically by the invoice feature.
export const TRANSITIONS: Record<Status, readonly Status[]> = {
	inquiry: ['quote', 'cancelled'],
	quote: ['accepted', 'inquiry', 'cancelled'],
	accepted: ['in_progress', 'cancelled'],
	in_progress: ['delivered', 'cancelled'],
	delivered: ['invoiced'],
	invoiced: ['paid'],
	paid: [],
	cancelled: [],
};

// Once a project is invoiced, paid or cancelled its line items are frozen
export function isItemsLocked(status: Status) {
	return status === 'invoiced' || status === 'paid' || status === 'cancelled';
}
