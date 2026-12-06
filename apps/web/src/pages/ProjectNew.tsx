import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import type { Customer } from '../components/CustomerForm';
import ItemsEditor from '../components/ItemsEditor';
import { describeError } from '../lib/errors';
import { draftsToPayload, type ItemDraft } from '../lib/items';
import type { Project } from '../types';

const input =
	'mt-2 block min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-400/10';

export default function ProjectNew() {
	const navigate = useNavigate();
	const [customers, setCustomers] = useState<Customer[] | null>(null);
	const [customerId, setCustomerId] = useState('');
	const [title, setTitle] = useState('');
	const [description, setDescription] = useState('');
	const [deadline, setDeadline] = useState('');
	const [drafts, setDrafts] = useState<ItemDraft[]>([]);
	const [errors, setErrors] = useState<string[]>([]);
	const [busy, setBusy] = useState(false);

	useEffect(() => {
		api<Customer[]>('/customers')
			.then(setCustomers)
			.catch((err) => setErrors(describeError(err)));
	}, []);

	async function onSubmit(e: FormEvent) {
		e.preventDefault();
		setErrors([]);

		const parsed = draftsToPayload(drafts);
		if ('error' in parsed) {
			setErrors([parsed.error]);
			return;
		}

		setBusy(true);
		try {
			const created = await api<Project>('/projects', {
				method: 'POST',
				body: { customerId, title, description, deadline, items: parsed.items },
			});
			navigate(`/projects/${created.id}`);
		} catch (err) {
			setErrors(describeError(err));
			setBusy(false);
		}
	}

	if (customers?.length === 0) {
		return (
			<div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-lg shadow-black/20">
				<div>
					<p className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-400">
						Make it official
					</p>
					<h1 className="text-2xl font-semibold tracking-tight text-slate-100">
						New project
					</h1>
				</div>
				<p className="text-sm leading-relaxed text-slate-400">
					A project needs a customer.{' '}
					<Link
						to="/customers"
						className="font-semibold text-emerald-300 underline underline-offset-2"
					>
						Add one first
					</Link>
					.
				</p>
			</div>
		);
	}

	return (
		<form
			onSubmit={onSubmit}
			className="space-y-6 rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-lg shadow-black/20 sm:p-7"
		>
			<div>
				<p className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-400">
					Make it official
				</p>
				<h1 className="text-2xl font-semibold tracking-tight text-slate-100">
					New project
				</h1>
				<p className="mt-2 text-sm text-slate-400">
					Add a few details to get this work underway.
				</p>
			</div>

			<label className="block text-xs font-semibold text-slate-300">
				Customer *
				<select
					required
					value={customerId}
					onChange={(e) => setCustomerId(e.target.value)}
					className={input}
				>
					<option value="">Choose a customer...</option>
					{customers?.map((c) => (
						<option key={c.id} value={c.id}>
							{c.name}
							{c.company ? ` (${c.company})` : ''}
						</option>
					))}
				</select>
			</label>

			<label className="block text-xs font-semibold text-slate-300">
				Title *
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

			<div>
				<h2 className="mb-3 text-base font-semibold text-slate-100">
					Line items
				</h2>
				<ItemsEditor drafts={drafts} onChange={setDrafts} />
			</div>

			{errors.length > 0 && (
				<ul className="list-inside list-disc rounded-lg border border-red-900 bg-red-950/60 px-3 py-2 text-sm text-red-300">
					{errors.map((msg) => (
						<li key={msg}>{msg}</li>
					))}
				</ul>
			)}

			<div className="flex flex-wrap gap-2">
				<button
					type="submit"
					disabled={busy}
					className="min-h-10 rounded-lg bg-emerald-400 px-4 text-sm font-bold text-slate-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
				>
					{busy ? 'Creating...' : 'Create project'}
				</button>
				<Link
					to="/projects"
					className="inline-flex min-h-10 items-center rounded-lg border border-slate-700 px-4 text-sm font-semibold text-slate-300 no-underline transition hover:bg-slate-800"
				>
					Cancel
				</Link>
			</div>
		</form>
	);
}
