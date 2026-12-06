import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import type { Customer } from '../components/CustomerForm';
import ItemsEditor from '../components/ItemsEditor';
import { describeError } from '../lib/errors';
import { draftsToPayload, type ItemDraft } from '../lib/items';
import type { Project } from '../types';

const input = 'mt-1 w-full rounded border border-slate-300 px-3 py-2';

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
			<div className="space-y-3">
				<h1 className="text-2xl font-semibold">New project</h1>
				<p className="text-slate-600">
					A project needs a customer.{' '}
					<Link to="/customers" className="underline">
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
			className="space-y-4 rounded-lg bg-white p-5 shadow"
		>
			<h1 className="text-2xl font-semibold">New project</h1>

			<label className="block text-sm">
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

			<label className="block text-sm">
				Title *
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

			<div>
				<h2 className="mb-2 text-sm font-medium">Line items</h2>
				<ItemsEditor drafts={drafts} onChange={setDrafts} />
			</div>

			{errors.length > 0 && (
				<ul className="text-sm text-red-600">
					{errors.map((msg) => (
						<li key={msg}>{msg}</li>
					))}
				</ul>
			)}

			<div className="flex gap-2">
				<button
					type="submit"
					disabled={busy}
					className="rounded bg-slate-900 px-4 py-2 text-white disabled:opacity-50"
				>
					{busy ? 'Creating...' : 'Create project'}
				</button>
				<Link
					to="/projects"
					className="rounded border border-slate-300 px-4 py-2"
				>
					Cancel
				</Link>
			</div>
		</form>
	);
}
