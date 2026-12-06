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
			const exists = list.some((customer) => customer.id === saved.id);
			const next = exists
				? list.map((customer) => (customer.id === saved.id ? saved : customer))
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
		<div className="space-y-6">
			<div className="flex items-end justify-between gap-5">
				<div>
					<p className="mb-2 text-[10px] font-extrabold uppercase tracking-[0.16em] text-emerald-400">
						Good work starts with good people
					</p>
					<h1 className="m-0 text-3xl font-semibold tracking-tight text-slate-100 sm:text-4xl">
						Customers
					</h1>
					<p className="mt-2 text-sm leading-relaxed text-slate-400">
						Your client details, ready when you need them.
					</p>
				</div>
				{editing === null && (
					<button
						type="button"
						onClick={() => setEditing('new')}
						className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg bg-emerald-400 px-4 text-sm font-bold text-slate-950 transition hover:bg-emerald-300"
					>
						<span aria-hidden="true">＋</span> Add customer
					</button>
				)}
			</div>

			{error && (
				<p className="rounded-lg border border-red-900 bg-red-950/60 px-4 py-3 text-sm text-red-300">
					{error}
				</p>
			)}

			{editing !== null && (
				<CustomerForm
					customer={editing === 'new' ? undefined : editing}
					onSaved={onSaved}
					onCancel={() => setEditing(null)}
				/>
			)}

			{customers === null && !error && (
				<div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/70 px-6 py-10 text-center text-sm text-slate-400">
					Finding your customers…
				</div>
			)}
			{customers?.length === 0 && editing === null && (
				<div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/70 px-6 py-10 text-center">
					<span className="mx-auto mb-3 grid size-11 place-items-center rounded-xl bg-emerald-950 text-xl font-semibold text-emerald-300" aria-hidden="true">
						♡
					</span>
					<h2 className="m-0 text-lg font-semibold text-slate-100">
						Your client list starts here
					</h2>
					<p className="mt-2 text-sm leading-relaxed text-slate-400">
						Add a customer once, then connect them to all of their projects.
					</p>
					<button
						type="button"
						onClick={() => setEditing('new')}
						className="mt-5 inline-flex min-h-10 items-center rounded-lg bg-emerald-400 px-4 text-sm font-bold text-slate-950 transition hover:bg-emerald-300"
					>
						Add your first customer
					</button>
				</div>
			)}

			{customers && customers.length > 0 && (
				<ul className="m-0 list-none overflow-hidden rounded-xl border border-slate-800 bg-slate-900 p-0 shadow-sm shadow-black/20">
					{customers.map((customer) => (
						<li
							key={customer.id}
							className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 px-4 py-3.5 last:border-0 sm:px-5"
						>
							<div className="flex min-w-0 items-center gap-3">
								<span className="grid size-10 shrink-0 place-items-center rounded-full border border-amber-900 bg-amber-950 font-semibold uppercase text-amber-300" aria-hidden="true">
									{customer.name.trim().charAt(0) || '?'}
								</span>
								<div className="min-w-0">
									<div className="truncate text-sm font-bold text-slate-100">
										{customer.name}
									</div>
									<div className="mt-1 max-w-[55vw] truncate text-xs text-slate-400">
										{[
											customer.company,
											customer.email,
											customer.city,
										]
											.filter(Boolean)
											.join(' · ') || 'No contact details yet'}
									</div>
								</div>
							</div>
							<div className="flex shrink-0 gap-1.5">
								<button
									type="button"
									onClick={() => setEditing(customer)}
									className="min-h-9 rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs font-semibold text-slate-300 transition hover:border-slate-600 hover:bg-slate-800"
								>
									Edit
								</button>
								<button
									type="button"
									onClick={() => archive(customer)}
									className="min-h-9 rounded-lg border border-red-900 bg-red-950/50 px-3 text-xs font-semibold text-red-300 transition hover:bg-red-950"
								>
									Archive
								</button>
							</div>
						</li>
					))}
				</ul>
			)}
		</div>
	);
}
