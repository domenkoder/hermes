import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api, ApiError } from '../api';
import StatusBadge from '../components/StatusBadge';
import { STATUS_LABELS, STATUS_ORDER, type SharedProject } from '../types';

type LoadState =
	| { token: string; project: SharedProject }
	| { token: string; error: string };

const projectStages = STATUS_ORDER.filter(
	(status): status is Exclude<(typeof STATUS_ORDER)[number], 'cancelled'> =>
		status !== 'cancelled',
);

export default function SharedProjectPage() {
	const { token = '' } = useParams();
	const [loadState, setLoadState] = useState<LoadState | null>(null);

	useEffect(() => {
		let cancelled = false;
		api<SharedProject>(`/public/projects/${encodeURIComponent(token)}`)
			.then((project) => {
				if (!cancelled) setLoadState({ token, project });
			})
			.catch((err) => {
				if (cancelled) return;
				setLoadState({
					token,
					error:
						err instanceof ApiError && err.status === 404
							? 'This project link is unavailable.'
							: 'Could not load the project status. Please try again later.',
				});
			});
		return () => {
			cancelled = true;
		};
	}, [token]);

	const current = loadState?.token === token ? loadState : null;

	return (
		<main className="min-h-screen bg-slate-950 px-5 py-6 text-slate-100 sm:px-8 sm:py-10">
			<div className="mx-auto max-w-3xl">
				<header className="flex items-center justify-between border-b border-slate-800 pb-5">
					<div className="flex items-center gap-3">
						<span className="grid size-9 place-items-center rounded-xl bg-emerald-400 text-lg font-bold text-slate-950">
							h
						</span>
						<span className="font-semibold tracking-tight">hermes</span>
					</div>
					<span className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
						Project update
					</span>
				</header>

				{!current && (
					<div
						className="mt-12 rounded-2xl border border-slate-800 bg-slate-900 p-6 text-sm text-slate-400 shadow-xl shadow-black/20 sm:mt-16 sm:p-8"
						role="status"
					>
						Loading project status…
					</div>
				)}

				{current && 'error' in current && (
					<div className="mt-12 rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-xl shadow-black/20 sm:mt-16 sm:p-8">
						<h1 className="text-xl font-semibold text-slate-100">
							Project status unavailable
						</h1>
						<p className="mt-2 text-sm text-slate-400">{current.error}</p>
					</div>
				)}

				{current && 'project' in current && (
					<>
						<section className="mt-8 rounded-2xl border border-emerald-900/70 bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/60 p-6 shadow-xl shadow-black/20 sm:mt-12 sm:p-9">
							<p className="text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-400">
								Shared project
							</p>
							<div className="mt-3 flex flex-wrap items-start justify-between gap-5">
								<h1 className="m-0 max-w-xl break-words text-2xl font-semibold tracking-tight text-slate-100 sm:text-3xl">
									{current.project.title}
								</h1>
								<StatusBadge status={current.project.status} />
							</div>
							<p className="mt-5 text-sm text-slate-400">
								Current project status
								{current.project.statusChangedAt && (
									<>
										{' · Updated '}
										<time dateTime={current.project.statusChangedAt}>
											{new Intl.DateTimeFormat(undefined, {
												dateStyle: 'medium',
												timeStyle: 'short',
											}).format(new Date(current.project.statusChangedAt))}
										</time>
									</>
								)}
							</p>
						</section>

						<section className="mt-5 rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-lg shadow-black/20 sm:p-8">
							<div>
								<p className="mb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
									Progress
								</p>
								<h2 className="text-base font-semibold text-slate-100">
									Project journey
								</h2>
							</div>

							{current.project.status === 'cancelled' ? (
								<p className="mt-5 rounded-xl border border-red-900 bg-red-950/50 px-4 py-3 text-sm text-red-300">
									This project has been cancelled.
								</p>
							) : (
								<ol className="mt-5 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-4 lg:grid-cols-7">
									{projectStages.map((status, index) => {
										const currentIndex = STATUS_ORDER.indexOf(
											current.project.status,
										);
										const isCurrent = currentIndex === index;
										const isComplete = currentIndex > index;
										return (
											<li
												key={status}
												aria-current={isCurrent ? 'step' : undefined}
												className={`rounded-xl border p-3 ${
													isCurrent
														? 'border-emerald-700 bg-emerald-950/70'
														: isComplete
															? 'border-slate-700 bg-slate-800/80'
															: 'border-slate-800 bg-slate-950/50'
												}`}
											>
												<span
													className={`grid size-6 place-items-center rounded-full text-[10px] font-bold ${
														isCurrent
															? 'bg-emerald-400 text-slate-950'
															: isComplete
																? 'bg-slate-600 text-white'
																: 'bg-slate-800 text-slate-500'
													}`}
													aria-hidden="true"
												>
													{isComplete ? '✓' : index + 1}
												</span>
												<span
													className={`mt-3 block text-[11px] font-semibold leading-snug ${
														isCurrent
															? 'text-emerald-200'
															: isComplete
																? 'text-slate-300'
																: 'text-slate-500'
													}`}
												>
													{STATUS_LABELS[status]}
												</span>
											</li>
										);
									})}
								</ol>
							)}
							<p className="mt-5 text-xs leading-relaxed text-slate-500">
								This private link shows the project title and current status
								only.
							</p>
						</section>
					</>
				)}
			</div>
		</main>
	);
}
