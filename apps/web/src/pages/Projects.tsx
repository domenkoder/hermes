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

	function changeFilter(nextFilter: Status | 'all') {
		if (nextFilter === filter) return;
		setProjects(null);
		setError(null);
		setFilter(nextFilter);
	}

	useEffect(() => {
		let cancelled = false;
		const query = filter === 'all' ? '' : `?status=${filter}`;
		api<ProjectSummary[]>(`/projects${query}`)
			.then((rows) => !cancelled && setProjects(rows))
			.catch((err) => !cancelled && setError(describeError(err)[0]));
		return () => {
			cancelled = true;
		};
	}, [filter]);

	return (
		<div className="space-y-6">
			<div className="flex items-end justify-between gap-5">
				<div>
					<p className="mb-2 text-[10px] font-extrabold uppercase tracking-[0.16em] text-emerald-400">
						Work in motion
					</p>
					<h1 className="m-0 text-3xl font-semibold tracking-tight text-slate-100 sm:text-4xl">
						Projects
					</h1>
					<p className="mt-2 text-sm leading-relaxed text-slate-400">
						Keep an eye on the work you’re doing and what’s coming next.
					</p>
				</div>
				<Link
					to="/projects/new"
					className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg bg-emerald-400 px-4 text-sm font-bold text-slate-950 no-underline shadow-sm transition hover:-translate-y-0.5 hover:bg-emerald-300 hover:shadow-md"
				>
					<span aria-hidden="true">＋</span> New project
				</Link>
			</div>

			<div className="flex flex-wrap gap-1.5" aria-label="Filter projects by status">
				{(['all', ...STATUS_ORDER] as const).map((status) => {
					const active = filter === status;
					return (
						<button
							key={status}
							type="button"
							aria-pressed={active}
							onClick={() => changeFilter(status)}
							className={`min-h-8 rounded-full px-3 text-xs font-semibold transition ${
								active
									? 'border border-emerald-800 bg-emerald-950 text-emerald-300'
									: 'border border-transparent text-slate-400 hover:bg-slate-800 hover:text-slate-100'
							}`}
						>
							{status === 'all' ? 'Everything' : STATUS_LABELS[status]}
						</button>
					);
				})}
			</div>

			{error && (
				<p className="rounded-lg border border-red-900 bg-red-950/60 px-4 py-3 text-sm text-red-300">
					{error}
				</p>
			)}
			{projects === null && !error && (
				<div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/70 px-6 py-10 text-center text-sm text-slate-400">
					Gathering your projects…
				</div>
			)}
			{projects?.length === 0 && (
				<div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/70 px-6 py-10 text-center">
					<span className="mx-auto mb-3 grid size-11 place-items-center rounded-xl bg-emerald-950 text-xl font-semibold text-emerald-300" aria-hidden="true">
						✳
					</span>
					<h2 className="m-0 text-lg font-semibold text-slate-100">
						A little room for what’s next
					</h2>
					<p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-400">
						{filter === 'all'
							? 'Create your first project and keep all the details in one place.'
							: `There are no ${STATUS_LABELS[filter].toLowerCase()} projects right now.`}
					</p>
					{filter === 'all' && (
						<Link
							to="/projects/new"
							className="mt-5 inline-flex min-h-10 items-center rounded-lg bg-emerald-400 px-4 text-sm font-bold text-slate-950 no-underline transition hover:bg-emerald-300"
						>
							Create a project
						</Link>
					)}
				</div>
			)}

			{projects && projects.length > 0 && (
				<ul className="m-0 list-none overflow-hidden rounded-xl border border-slate-800 bg-slate-900 p-0 shadow-sm shadow-black/20">
					{projects.map((project) => (
						<li key={project.id}>
							<Link
								to={`/projects/${project.id}`}
								className="flex min-h-[78px] items-center justify-between gap-4 border-b border-slate-800 px-4 py-3.5 no-underline last:border-0 hover:bg-slate-800/70 sm:px-5"
							>
								<div className="flex min-w-0 items-center gap-3">
									<span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-950 text-lg font-semibold text-amber-300" aria-hidden="true">
										{project.title.trim().charAt(0) || '•'}
									</span>
									<div className="min-w-0">
										<div className="truncate text-sm font-bold text-slate-100">
											{project.title}
										</div>
										<div className="mt-1 truncate text-xs text-slate-400">
											{project.customerName}
											{project.deadline && ` · Due ${project.deadline}`}
										</div>
									</div>
								</div>
								<div className="flex shrink-0 flex-col-reverse items-end gap-1.5 sm:flex-row sm:items-center sm:gap-4">
									<span className="text-xs font-bold text-slate-200 sm:min-w-24 sm:text-right sm:text-sm">
										{formatMoney(project.totalCents)}
									</span>
									<StatusBadge status={project.status} />
								</div>
							</Link>
						</li>
					))}
				</ul>
			)}
		</div>
	);
}
