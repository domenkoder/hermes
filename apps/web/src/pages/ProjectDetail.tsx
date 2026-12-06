import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, ApiError } from '../api';
import ItemsEditor from '../components/ItemsEditor';
import StatusBadge from '../components/StatusBadge';
import { describeError } from '../lib/errors';
import { formatMoney } from '../lib/format';
import { draftFromItem, draftsToPayload, type ItemDraft } from '../lib/items';
import { STATUS_LABELS, type Project, type Status } from '../types';

const input = 'mt-1 w-full rounded border border-slate-300 px-3 py-2';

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
		<form onSubmit={onSubmit} className="space-y-3">
			<label className="block text-sm">
				Title
				<input
					required
					value={title}
					onChange={(e) => setTitle(e.target.value)}
					className={input}
				/>
			</label>
			<label className="block text-sm">
				Description
				<textarea
					rows={3}
					value={description}
					onChange={(e) => setDescription(e.target.value)}
					className={input}
				/>
			</label>
			<label className="block text-sm">
				Deadline
				<input
					type="date"
					value={deadline}
					onChange={(e) => setDeadline(e.target.value)}
					className={input}
				/>
			</label>
			{errors.map((msg) => (
				<p key={msg} className="text-sm text-red-600">
					{msg}
				</p>
			))}
			<div className="flex gap-2">
				<button
					type="submit"
					disabled={busy}
					className="rounded bg-slate-900 px-4 py-2 text-white disabled:opacity-50"
				>
					Save
				</button>
				<button
					type="button"
					onClick={props.onCancel}
					className="rounded border border-slate-300 px-4 py-2"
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
			<div className="space-y-3">
				<p>This project doesn't exist.</p>
				<Link to="/projects" className="underline">
					Back to projects
				</Link>
			</div>
		);
	}
	if (!project)
		return errors.length ? (
			<p className="text-red-600">{errors[0]}</p>
		) : (
			<p>Loading...</p>
		);

	return (
		<div className="space-y-4">
			<Link to="/projects" className="text-sm text-slate-600 hover:underline">
				← All projects
			</Link>

			<section className="space-y-3 rounded-lg bg-white p-5 shadow">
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
								<h1 className="text-2xl font-semibold">{project.title}</h1>
								<p className="text-sm text-slate-600">
									{project.customerName}
									{project.deadline && ` · due ${project.deadline}`}
								</p>
							</div>
							<div className="text-right">
								<StatusBadge status={project.status} />
								<p className="mt-2 text-lg font-medium">
									{formatMoney(project.totalCents)}
								</p>
							</div>
						</div>
						{project.description && (
							<p className="whitespace-pre-wrap text-sm">
								{project.description}
							</p>
						)}
						<button
							onClick={() => setEditing(true)}
							className="rounded border border-slate-300 px-3 py-1 text-sm"
						>
							Edit details
						</button>
					</>
				)}
			</section>

			<section className="space-y-3 rounded-lg bg-white p-5 shadow">
				<h2 className="font-semibold">Status</h2>
				{project.allowedNext.length === 0 ? (
					<p className="text-sm text-slate-600">
						This project is finished. No further moves.
					</p>
				) : (
					<div className="flex flex-wrap gap-2">
						{project.allowedNext.map((s) => (
							<button
								key={s}
								disabled={busy}
								onClick={() => moveTo(s)}
								className={`rounded px-3 py-1.5 text-sm disabled:opacity-50 ${
									s === 'cancelled'
										? 'border border-red-300 text-red-700'
										: 'bg-slate-900 text-white'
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

			<section className="space-y-3 rounded-lg bg-white p-5 shadow">
				<h2 className="font-semibold">Line items</h2>
				{project.itemsLocked && (
					<p className="text-sm text-slate-600">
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
					<div className="flex items-center gap-3">
						<button
							onClick={saveItems}
							disabled={busy || !dirty}
							className="rounded bg-slate-900 px-4 py-2 text-white disabled:opacity-50"
						>
							Save items
						</button>
						{dirty && (
							<span className="text-sm text-amber-700">Unsaved changes</span>
						)}
					</div>
				)}
			</section>

			{errors.map((msg) => (
				<p key={msg} className="text-sm text-red-600">
					{msg}
				</p>
			))}
		</div>
	);
}
