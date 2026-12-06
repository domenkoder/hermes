import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import StatusBadge from '../components/StatusBadge';
import { describeError } from '../lib/errors';
import { formatMoney } from '../lib/format';
import {
	STATUS_LABELS,
	STATUS_ORDER,
	type ProjectSummary,
	type Status,
} from '../types';

export default function Projects() {
	const [filter, setFilter] = useState<Status | 'all'>('all');
	const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let cancelled = false; // ignore answers from an older filter
		setProjects(null);
		setError(null);
		const query = filter === 'all' ? '' : `?status=${filter}`;
		api<ProjectSummary[]>(`/projects${query}`)
			.then((rows) => !cancelled && setProjects(rows))
			.catch((err) => !cancelled && setError(describeError(err)[0]));
		return () => {
			cancelled = true;
		};
	}, [filter]);

	return (
		<div className="space-y-4">
			<div className="flex items-center justify-between">
				<h1 className="text-2xl font-semibold">Projects</h1>
				<Link
					to="/projects/new"
					className="rounded bg-slate-900 px-4 py-2 text-white"
				>
					New project
				</Link>
			</div>

			<div className="flex flex-wrap gap-2">
				{(['all', ...STATUS_ORDER] as const).map((s) => (
					<button
						key={s}
						onClick={() => setFilter(s)}
						className={`rounded-full px-3 py-1 text-sm ${
							filter === s
								? 'bg-slate-900 text-white'
								: 'bg-white text-slate-700 shadow-sm'
						}`}
					>
						{s === 'all' ? 'All' : STATUS_LABELS[s]}
					</button>
				))}
			</div>

			{error && <p className="text-sm text-red-600">{error}</p>}
			{projects === null && !error && <p>Loading...</p>}
			{projects?.length === 0 && (
				<p className="text-slate-600">No projects here yet.</p>
			)}

			<ul className="divide-y rounded-lg bg-white shadow">
				{projects?.map((p) => (
					<li key={p.id}>
						<Link
							to={`/projects/${p.id}`}
							className="flex items-center justify-between p-4 hover:bg-slate-50"
						>
							<div>
								<p className="font-medium">{p.title}</p>
								<p className="text-sm text-slate-600">
									{p.customerName}
									{p.deadline && ` · due ${p.deadline}`}
								</p>
							</div>
							<div className="flex items-center gap-4">
								<span className="text-sm">{formatMoney(p.totalCents)}</span>
								<StatusBadge status={p.status} />
							</div>
						</Link>
					</li>
				))}
			</ul>
		</div>
	);
}
