import { STATUS_LABELS, type Status } from '../types';

const COLORS: Record<Status, string> = {
	inquiry: 'bg-slate-200 text-slate-800',
	quote: 'bg-blue-100 text-blue-800',
	accepted: 'bg-indigo-100 text-indigo-800',
	in_progress: 'bg-amber-100 text-amber-800',
	delivered: 'bg-teal-100 text-teal-800',
	invoiced: 'bg-purple-100 text-purple-800',
	paid: 'bg-green-100 text-green-800',
	cancelled: 'bg-red-100 text-red-800',
};

export default function StatusBadge({ status }: { status: Status }) {
	return (
		<span
			className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${COLORS[status]}`}
		>
			{STATUS_LABELS[status]}
		</span>
	);
}
