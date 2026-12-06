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

const inputClass = 'mt-1 w-full rounded border border-slate-300 px-3 py-2';

function Field(props: {
	label: string;
	value: string;
	onChange: (v: string) => void;
	type?: string;
	required?: boolean;
}) {
	return (
		<label className="block text-sm">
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
			className="space-y-3 rounded-lg bg-white p-5 shadow"
		>
			<h2 className="text-lg font-semibold">
				{customer ? 'Edit customer' : 'New customer'}
			</h2>

			<Field label="Name *" value={name} onChange={setName} required />
			<Field label="Company" value={company} onChange={setCompany} />
			<div className="grid grid-cols-2 gap-3">
				<Field label="Email" type="email" value={email} onChange={setEmail} />
				<Field label="Phone" value={phone} onChange={setPhone} />
			</div>
			<Field label="Tax number" value={taxNumber} onChange={setTaxNumber} />
			<Field label="Address" value={addressLine} onChange={setAddressLine} />
			<div className="grid grid-cols-3 gap-3">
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

			<label className="block text-sm">
				Notes
				<textarea
					value={notes}
					onChange={(e) => setNotes(e.target.value)}
					rows={3}
					className={inputClass}
				/>
			</label>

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
					{busy ? 'Saving...' : 'Save'}
				</button>
				<button
					type="button"
					onClick={onCancel}
					className="rounded border border-slate-300 px-4 py-2"
				>
					Cancel
				</button>
			</div>
		</form>
	);
}
