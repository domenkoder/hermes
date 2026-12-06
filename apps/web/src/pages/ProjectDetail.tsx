import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, ApiError } from '../api';
import ItemsEditor from '../components/ItemsEditor';
import ShareLinkPanel from '../components/ShareLinkPanel';
import StatusBadge from '../components/StatusBadge';
import { describeError } from '../lib/errors';
import { formatMoney } from '../lib/format';
import { draftFromItem, draftsToPayload, type ItemDraft } from '../lib/items';
import { STATUS_LABELS, type Project, type Status } from '../types';

const input =
	'mt-2 block min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-400/10';

function DetailsForm(props: {
	project: Project;
	onSaved: (p: Project) => void;
	onCancel: () => void;
}) {
	const { project } = props;
	const [title, setTitle] = useState(project.title);
	const [description, setDescription] = useState(project.description ?? '');
	const [deadline, setDeadline] = useState(project.deadline ?? '');
	const [errors, setErrors] = useState<string[]>([]);
	const [busy, setBusy] = useState(false);

	async function onSubmit(e: FormEvent) {
		e.preventDefault();
		setBusy(true);
		setErrors([]);
		try {
			props.onSaved(
				await api<Project>(`/projects/${project.id}`, {
					method: 'PUT',
					body: { title, description, deadline },
				}),
			);
		} catch (err) {
			setErrors(describeError(err));
			setBusy(false);
		}
	}

	return (
		<form onSubmit={onSubmit} className="space-y-4">
			<label className="block text-xs font-semibold text-slate-300">
				Title
				<input
					required
					value={title}
					onChange={(e) => setTitle(e.target.value)}
					className={input}
				/>
			</label>
			<label className="block text-xs font-semibold text-slate-300">
				Description
				<textarea
					rows={3}
					value={description}
					onChange={(e) => setDescription(e.target.value)}
					className={`${input} min-h-24 py-3`}
				/>
			</label>
			<label className="block text-xs font-semibold text-slate-300">
				Deadline
				<input
					type="date"
					value={deadline}
					onChange={(e) => setDeadline(e.target.value)}
					className={input}
				/>
			</label>
			{errors.map((msg) => (
				<p
					key={msg}
					className="rounded-lg border border-red-900 bg-red-950/60 px-3 py-2 text-sm text-red-300"
				>
					{msg}
				</p>
			))}
			<div className="flex flex-wrap gap-2">
				<button
					type="submit"
					disabled={busy}
					className="min-h-10 rounded-lg bg-emerald-400 px-4 text-sm font-bold text-slate-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
				>
					Save
				</button>
				<button
					type="button"
					onClick={props.onCancel}
					className="min-h-10 rounded-lg border border-slate-700 px-4 text-sm font-semibold text-slate-300 transition hover:bg-slate-800"
				>
					Cancel
				</button>
			</div>
		</form>
	);
}

export default function ProjectDetail() {
	const { id } = useParams();
	const [project, setProject] = useState<Project | null>(null);
	const [missing, setMissing] = useState(false);
	const [drafts, setDrafts] = useState<ItemDraft[]>([]);
	const [dirty, setDirty] = useState(false);
	const [editing, setEditing] = useState(false);
	const [busy, setBusy] = useState(false);
	const [errors, setErrors] = useState<string[]>([]);

	useEffect(() => {
		let cancelled = false;
		api<Project>(`/projects/${id}`)
			.then((p) => {
				if (cancelled) return;
				setProject(p);
				setDrafts(p.items.map(draftFromItem));
				setDirty(false);
			})
			.catch((err) => {
				if (cancelled) return;
				if (err instanceof ApiError && err.status === 404) setMissing(true);
				else setErrors(describeError(err));
			});
		return () => {
			cancelled = true;
		};
	}, [id]);

	async function moveTo(status: Status) {
		if (
			status === 'cancelled' &&
			!confirm("Cancel this project? This can't be undone.")
		)
			return;
		setBusy(true);
		setErrors([]);
		try {
			setProject(
				await api<Project>(`/projects/${id}/status`, {
					method: 'POST',
					body: { status },
				}),
			);
		} catch (err) {
			setErrors(describeError(err));
		} finally {
			setBusy(false);
		}
	}

	async function saveItems() {
		const parsed = draftsToPayload(drafts);
		if ('error' in parsed) {
			setErrors([parsed.error]);
			return;
		}
		setBusy(true);
		setErrors([]);
		try {
			const updated = await api<Project>(`/projects/${id}/items`, {
				method: 'PUT',
				body: { items: parsed.items },
			});
			setProject(updated);
			setDrafts(updated.items.map(draftFromItem));
			setDirty(false);
		} catch (err) {
			setErrors(describeError(err));
		} finally {
			setBusy(false);
		}
	}

	if (missing) {
		return (
			<div className="space-y-4">
				<p>This project doesn't exist.</p>
				<Link
					to="/projects"
					className="font-semibold text-emerald-300 underline underline-offset-2"
				>
					Back to projects
				</Link>
			</div>
		);
	}
	if (!project)
		return errors.length ? (
			<p className="rounded-lg border border-red-900 bg-red-950/60 px-4 py-3 text-sm text-red-300">
				{errors[0]}
			</p>
		) : (
			<p className="text-sm text-slate-400">Loading project…</p>
		);

	return (
		<div className="space-y-5">
			<Link
				to="/projects"
				className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400 no-underline hover:text-emerald-300"
			>
				<span aria-hidden="true">←</span> All projects
			</Link>

			<section className="space-y-5 rounded-2xl border border-emerald-900/70 bg-linear-to-br from-slate-900 via-slate-900 to-emerald-950/60 p-5 shadow-lg shadow-black/20 sm:p-7">
				{editing ? (
					<DetailsForm
						project={project}
						onCancel={() => setEditing(false)}
						onSaved={(p) => {
							setProject(p);
							setEditing(false);
						}}
					/>
				) : (
					<>
						<div className="flex items-start justify-between gap-4">
							<div>
								<p className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-400">
									Project overview
								</p>
								<h1 className="m-0 text-2xl font-semibold tracking-tight text-slate-100 sm:text-3xl">
									{project.title}
								</h1>
								<p className="mt-2 text-sm text-slate-400">
									{project.customerName}
									{project.deadline && ` · due ${project.deadline}`}
								</p>
							</div>
							<div className="shrink-0 text-right">
								<StatusBadge status={project.status} />
								<p className="mt-2 text-xl font-semibold tracking-tight text-slate-100">
									{formatMoney(project.totalCents)}
								</p>
							</div>
						</div>
						{project.description && (
							<p className="max-w-3xl whitespace-pre-wrap text-sm leading-7 text-slate-300">
								{project.description}
							</p>
						)}
						<button
							onClick={() => setEditing(true)}
							className="min-h-9 rounded-lg border border-slate-700 bg-slate-800 px-3 text-xs font-semibold text-slate-300 transition hover:bg-slate-700"
						>
							Edit details
						</button>
					</>
				)}
			</section>

			<section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-lg shadow-black/20 sm:p-6">
				<div>
					<p className="mb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
						Next step
					</p>
					<h2 className="m-0 text-base font-semibold text-slate-100">
						Project status
					</h2>
				</div>
				{project.allowedNext.length === 0 ? (
					<p className="text-sm text-slate-400">
						This project is finished. No further moves.
					</p>
				) : (
					<div className="flex flex-wrap gap-2">
						{project.allowedNext.map((s) => (
							<button
								key={s}
								disabled={busy}
								onClick={() => moveTo(s)}
								className={`min-h-9 rounded-lg px-3 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${
									s === 'cancelled'
										? 'border border-red-900 bg-red-950 text-red-300 hover:bg-red-900'
										: 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
								}`}
							>
								{s === 'cancelled'
									? 'Cancel project'
									: `Move to ${STATUS_LABELS[s]}`}
							</button>
						))}
					</div>
				)}
			</section>

			<ShareLinkPanel
				projectId={project.id}
				shareEnabled={project.shareEnabled}
				onShareEnabledChange={(shareEnabled) =>
					setProject((current) =>
						current ? { ...current, shareEnabled } : current,
					)
				}
			/>

			<section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-lg shadow-black/20 sm:p-6">
				<div>
					<p className="mb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
						Scope & estimate
					</p>
					<h2 className="m-0 text-base font-semibold text-slate-100">
						Line items
					</h2>
				</div>
				{project.itemsLocked && (
					<p className="rounded-lg bg-slate-800 px-3 py-2 text-sm text-slate-300">
						Items are locked because this project is {project.status}.
					</p>
				)}
				<ItemsEditor
					drafts={drafts}
					disabled={project.itemsLocked}
					onChange={(d) => {
						setDrafts(d);
						setDirty(true);
					}}
				/>
				{!project.itemsLocked && (
					<div className="flex flex-wrap items-center gap-3">
						<button
							onClick={saveItems}
							disabled={busy || !dirty}
							className="min-h-10 rounded-lg bg-emerald-400 px-4 text-sm font-bold text-slate-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
						>
							Save items
						</button>
						{dirty && (
							<span className="text-xs font-semibold text-amber-300">
								Unsaved changes
							</span>
						)}
					</div>
				)}
			</section>

			{errors.map((msg) => (
				<p
					key={msg}
					className="rounded-lg border border-red-900 bg-red-950/60 px-3 py-2 text-sm text-red-300"
				>
					{msg}
				</p>
			))}
		</div>
	);
}
