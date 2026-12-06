import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../api';

export type Customer = {
	id: string;
	name: string;
	company: string | null;
	email: string | null;
	phone: string | null;
	taxNumber: string | null;
	addressLine: string | null;
	postalCode: string | null;
	city: string | null;
	country: string;
	paymentTermsDays: number;
	notes: string | null;
};

type Props = {
	customer?: Customer; // present = editing, absent = creating
	onSaved: (customer: Customer) => void;
	onCancel: () => void;
};

const inputClass =
	'mt-2 block min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-400/10';

function Field(props: {
	label: string;
	value: string;
	onChange: (v: string) => void;
	type?: string;
	required?: boolean;
}) {
	return (
		<label className="block text-xs font-semibold text-slate-300">
			{props.label}
			<input
				type={props.type ?? 'text'}
				required={props.required}
				value={props.value}
				onChange={(e) => props.onChange(e.target.value)}
				className={inputClass}
			/>
		</label>
	);
}

export default function CustomerForm({ customer, onSaved, onCancel }: Props) {
	const [name, setName] = useState(customer?.name ?? '');
	const [company, setCompany] = useState(customer?.company ?? '');
	const [email, setEmail] = useState(customer?.email ?? '');
	const [phone, setPhone] = useState(customer?.phone ?? '');
	const [taxNumber, setTaxNumber] = useState(customer?.taxNumber ?? '');
	const [addressLine, setAddressLine] = useState(customer?.addressLine ?? '');
	const [postalCode, setPostalCode] = useState(customer?.postalCode ?? '');
	const [city, setCity] = useState(customer?.city ?? '');
	const [country, setCountry] = useState(customer?.country ?? 'SI');
	const [terms, setTerms] = useState(String(customer?.paymentTermsDays ?? 15));
	const [notes, setNotes] = useState(customer?.notes ?? '');

	const [errors, setErrors] = useState<string[]>([]);
	const [busy, setBusy] = useState(false);

	async function onSubmit(e: FormEvent) {
		e.preventDefault();
		setBusy(true);
		setErrors([]);

		// The API replaces the whole customer on update, so we always send every field.
		// Empty strings are turned into "nothing" by the server.
		const body = {
			name,
			company,
			email,
			phone,
			taxNumber,
			addressLine,
			postalCode,
			city,
			country,
			notes,
			paymentTermsDays: Number(terms),
		};

		try {
			const saved = customer
				? await api<Customer>(`/customers/${customer.id}`, {
						method: 'PUT',
						body,
					})
				: await api<Customer>('/customers', { method: 'POST', body });
			onSaved(saved);
		} catch (err) {
			if (err instanceof ApiError && err.issues) {
				setErrors(
					Object.entries(err.issues).map(
						([field, msgs]) => `${field}: ${msgs.join(', ')}`,
					),
				);
			} else {
				setErrors([
					err instanceof ApiError ? err.message : 'Could not reach the server',
				]);
			}
		} finally {
			setBusy(false);
		}
	}

	return (
		<form
			onSubmit={onSubmit}
			className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-lg shadow-black/20 sm:p-7"
		>
			<div>
				<p className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-400">
					Your people
				</p>
				<h2 className="text-xl font-semibold tracking-tight text-slate-100">
					{customer ? 'Edit customer' : 'New customer'}
				</h2>
			</div>

			<Field label="Name *" value={name} onChange={setName} required />
			<Field label="Company" value={company} onChange={setCompany} />
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<Field label="Email" type="email" value={email} onChange={setEmail} />
				<Field label="Phone" value={phone} onChange={setPhone} />
			</div>
			<Field label="Tax number" value={taxNumber} onChange={setTaxNumber} />
			<Field label="Address" value={addressLine} onChange={setAddressLine} />
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
				<Field
					label="Postal code"
					value={postalCode}
					onChange={setPostalCode}
				/>
				<Field label="City" value={city} onChange={setCity} />
				<Field
					label="Country (2 letters)"
					value={country}
					onChange={setCountry}
				/>
			</div>
			<Field
				label="Payment terms (days)"
				type="number"
				value={terms}
				onChange={setTerms}
			/>

			<label className="block text-xs font-semibold text-slate-300">
				Notes
				<textarea
					value={notes}
					onChange={(e) => setNotes(e.target.value)}
					rows={3}
					className={`${inputClass} min-h-24 py-3`}
				/>
			</label>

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
					{busy ? 'Saving...' : 'Save'}
				</button>
				<button
					type="button"
					onClick={onCancel}
					className="min-h-10 rounded-lg border border-slate-700 px-4 text-sm font-semibold text-slate-300 transition hover:bg-slate-800"
				>
					Cancel
				</button>
			</div>
		</form>
	);
}
