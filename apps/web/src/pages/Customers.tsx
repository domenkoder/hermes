import { useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import CustomerForm, { type Customer } from '../components/CustomerForm';

export default function Customers() {
	const [customers, setCustomers] = useState<Customer[] | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [editing, setEditing] = useState<Customer | 'new' | null>(null);

	useEffect(() => {
		api<Customer[]>('/customers')
			.then(setCustomers)
			.catch((err) =>
				setError(
					err instanceof ApiError ? err.message : 'Could not load customers',
				),
			);
	}, []);

	function onSaved(saved: Customer) {
		setCustomers((prev) => {
			const list = prev ?? [];
			const exists = list.some((c) => c.id === saved.id);
			const next = exists
				? list.map((c) => (c.id === saved.id ? saved : c))
				: [...list, saved];
			return next.sort((a, b) => a.name.localeCompare(b.name));
		});
		setEditing(null);
	}

	async function archive(customer: Customer) {
		if (!confirm(`Archive ${customer.name}?`)) return;
		try {
			await api(`/customers/${customer.id}`, { method: 'DELETE' });
			setCustomers((prev) => prev?.filter((c) => c.id !== customer.id) ?? null);
		} catch (err) {
			setError(
				err instanceof ApiError ? err.message : 'Could not archive customer',
			);
		}
	}

	return (
		<div className="space-y-4">
			<div className="flex items-center justify-between">
				<h1 className="text-2xl font-semibold">Customers</h1>
				{editing === null && (
					<button
						onClick={() => setEditing('new')}
						className="rounded bg-slate-900 px-4 py-2 text-white"
					>
						Add customer
					</button>
				)}
			</div>

			{error && <p className="text-sm text-red-600">{error}</p>}

			{editing !== null && (
				<CustomerForm
					customer={editing === 'new' ? undefined : editing}
					onSaved={onSaved}
					onCancel={() => setEditing(null)}
				/>
			)}

			{customers === null && !error && <p>Loading...</p>}
			{customers?.length === 0 && editing === null && (
				<p className="text-slate-600">No customers yet. Add your first one.</p>
			)}

			<ul className="divide-y rounded-lg bg-white shadow">
				{customers?.map((c) => (
					<li key={c.id} className="flex items-center justify-between p-4">
						<div>
							<p className="font-medium">{c.name}</p>
							<p className="text-sm text-slate-600">
								{[c.company, c.email, c.city].filter(Boolean).join(' · ')}
							</p>
						</div>
						<div className="flex gap-2 text-sm">
							<button
								onClick={() => setEditing(c)}
								className="rounded border border-slate-300 px-3 py-1"
							>
								Edit
							</button>
							<button
								onClick={() => archive(c)}
								className="rounded border border-slate-300 px-3 py-1 text-red-700"
							>
								Archive
							</button>
						</div>
					</li>
				))}
			</ul>
		</div>
	);
}
