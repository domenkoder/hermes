import { STATUS_LABELS, type Status } from '../types';

const COLORS: Record<Status, string> = {
	inquiry: 'border-slate-700 bg-slate-800 text-slate-300',
	quote: 'border-sky-900 bg-sky-950 text-sky-300',
	accepted: 'border-emerald-900 bg-emerald-950 text-emerald-300',
	in_progress: 'border-amber-900 bg-amber-950 text-amber-300',
	delivered: 'border-teal-900 bg-teal-950 text-teal-300',
	invoiced: 'border-violet-900 bg-violet-950 text-violet-300',
	paid: 'border-green-900 bg-green-950 text-green-300',
	cancelled: 'border-red-900 bg-red-950 text-red-300',
};

export default function StatusBadge({ status }: { status: Status }) {
	return (
		<span
			className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[10px] font-bold ${COLORS[status]}`}
		>
			<span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
			{STATUS_LABELS[status]}
		</span>
	);
}
