import { formatMoney } from '../lib/format';
import { emptyDraft, previewLineCents, type ItemDraft } from '../lib/items';

type Props = {
	drafts: ItemDraft[];
	onChange: (drafts: ItemDraft[]) => void;
	disabled?: boolean;
};

const input =
	'w-full rounded border border-slate-300 px-2 py-1.5 text-sm disabled:bg-slate-100';

export default function ItemsEditor({ drafts, onChange, disabled }: Props) {
	function update(index: number, patch: Partial<ItemDraft>) {
		onChange(drafts.map((d, i) => (i === index ? { ...d, ...patch } : d)));
	}

	const total = drafts.reduce((sum, d) => sum + (previewLineCents(d) ?? 0), 0);

	return (
		<div className="space-y-2">
			<div className="grid grid-cols-12 gap-2 text-xs font-medium text-slate-500">
				<span className="col-span-4">Description</span>
				<span className="col-span-2">Quantity</span>
				<span className="col-span-2">Unit</span>
				<span className="col-span-2">Price (EUR)</span>
				<span className="col-span-2 text-right">Line total</span>
			</div>

			{drafts.length === 0 && (
				<p className="text-sm text-slate-500">No items yet.</p>
			)}

			{drafts.map((d, i) => {
				const line = previewLineCents(d);
				return (
					<div key={i} className="grid grid-cols-12 items-center gap-2">
						<input
							className={`${input} col-span-4`}
							value={d.description}
							disabled={disabled}
							placeholder="What you did"
							onChange={(e) => update(i, { description: e.target.value })}
						/>
						<input
							className={`${input} col-span-2`}
							value={d.quantity}
							disabled={disabled}
							inputMode="decimal"
							onChange={(e) => update(i, { quantity: e.target.value })}
						/>
						<input
							className={`${input} col-span-2`}
							value={d.unit}
							disabled={disabled}
							onChange={(e) => update(i, { unit: e.target.value })}
						/>
						<input
							className={`${input} col-span-2`}
							value={d.price}
							disabled={disabled}
							inputMode="decimal"
							placeholder="0.00"
							onChange={(e) => update(i, { price: e.target.value })}
						/>
						<div className="col-span-2 flex items-center justify-end gap-2 text-sm">
							<span>{line === null ? '-' : formatMoney(line)}</span>
							{!disabled && (
								<button
									type="button"
									aria-label="Remove item"
									onClick={() => onChange(drafts.filter((_, idx) => idx !== i))}
									className="text-slate-400 hover:text-red-600"
								>
									✕
								</button>
							)}
						</div>
					</div>
				);
			})}

			<div className="flex items-center justify-between pt-2">
				{!disabled ? (
					<button
						type="button"
						onClick={() => onChange([...drafts, emptyDraft()])}
						className="rounded border border-slate-300 px-3 py-1 text-sm"
					>
						Add item
					</button>
				) : (
					<span />
				)}
				<p className="text-sm font-medium">Total: {formatMoney(total)}</p>
			</div>
		</div>
	);
}
