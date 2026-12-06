export const STATUS_ORDER = [
	'inquiry',
	'quote',
	'accepted',
	'in_progress',
	'delivered',
	'invoiced',
	'paid',
	'cancelled',
] as const;

export type Status = (typeof STATUS_ORDER)[number];

export const STATUS_LABELS: Record<Status, string> = {
	inquiry: 'Inquiry',
	quote: 'Quote',
	accepted: 'Accepted',
	in_progress: 'In progress',
	delivered: 'Delivered',
	invoiced: 'Invoiced',
	paid: 'Paid',
	cancelled: 'Cancelled',
};

export type Item = {
	id: string;
	description: string;
	quantity: number;
	unit: string;
	unitPriceCents: number;
	lineTotalCents: number;
};

export type ProjectSummary = {
	id: string;
	title: string;
	status: Status;
	deadline: string | null;
	customerId: string;
	customerName: string;
	totalCents: number;
	updatedAt: string;
};

export type Project = ProjectSummary & {
	description: string | null;
	items: Item[];
	allowedNext: Status[];
	itemsLocked: boolean;
	shareEnabled: boolean;
};

export type SharedProject = {
	title: string;
	status: Status;
	statusChangedAt: string;
};
