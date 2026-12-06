import { formatMoney } from '../lib/format';
import { emptyDraft, previewLineCents, type ItemDraft } from '../lib/items';

type Props = {
	drafts: ItemDraft[];
	onChange: (drafts: ItemDraft[]) => void;
	disabled?: boolean;
};

const input =
	'min-h-10 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 text-xs text-slate-200 outline-none transition placeholder:text-slate-500 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-400/10 disabled:bg-slate-800';

export default function ItemsEditor({ drafts, onChange, disabled }: Props) {
	function update(index: number, patch: Partial<ItemDraft>) {
		onChange(drafts.map((draft, i) => (i === index ? { ...draft, ...patch } : draft)));
	}

	const total = drafts.reduce((sum, draft) => sum + (previewLineCents(draft) ?? 0), 0);

	return (
		<div className="space-y-3">
			<div className="overflow-x-auto">
				<div className="min-w-[600px] space-y-2">
					<div className="grid grid-cols-12 gap-2 px-1 text-[10px] font-bold uppercase tracking-wide text-slate-500">
						<span className="col-span-4">Description</span>
						<span className="col-span-2">Quantity</span>
						<span className="col-span-2">Unit</span>
						<span className="col-span-2">Price (EUR)</span>
						<span className="col-span-2 text-right">Line total</span>
					</div>

					{drafts.length === 0 && (
						<p className="rounded-lg border border-dashed border-slate-700 bg-slate-950 px-3 py-4 text-sm text-slate-400">
							No items yet. Add one to start building your estimate.
						</p>
					)}

					{drafts.map((draft, index) => {
						const line = previewLineCents(draft);
						return (
							<div
								key={index}
								className="grid grid-cols-12 items-center gap-2"
							>
								<input
									className={`${input} col-span-4`}
									value={draft.description}
									disabled={disabled}
									placeholder="What you did"
									onChange={(event) =>
										update(index, { description: event.target.value })
									}
								/>
								<input
									className={`${input} col-span-2`}
									value={draft.quantity}
									disabled={disabled}
									inputMode="decimal"
									onChange={(event) =>
										update(index, { quantity: event.target.value })
									}
								/>
								<input
									className={`${input} col-span-2`}
									value={draft.unit}
									disabled={disabled}
									onChange={(event) =>
										update(index, { unit: event.target.value })
									}
								/>
								<input
									className={`${input} col-span-2`}
									value={draft.price}
									disabled={disabled}
									inputMode="decimal"
									placeholder="0.00"
									onChange={(event) =>
										update(index, { price: event.target.value })
									}
								/>
								<div className="col-span-2 flex items-center justify-end gap-2 text-xs font-semibold text-slate-200">
									<span>{line === null ? '—' : formatMoney(line)}</span>
									{!disabled && (
										<button
											type="button"
											aria-label="Remove item"
											onClick={() =>
												onChange(
													drafts.filter((_, itemIndex) => itemIndex !== index),
												)
											}
											className="grid size-7 place-items-center rounded-md text-slate-500 transition hover:bg-red-950 hover:text-red-300"
										>
											✕
										</button>
									)}
								</div>
							</div>
						);
					})}
				</div>
			</div>

			<div className="flex items-center justify-between gap-4 border-t border-slate-800 pt-3">
				{!disabled ? (
					<button
						type="button"
						onClick={() => onChange([...drafts, emptyDraft()])}
						className="min-h-9 rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs font-semibold text-slate-300 transition hover:bg-slate-800"
					>
						Add item
					</button>
				) : (
					<span />
				)}
				<p className="m-0 text-right text-xs font-semibold text-slate-400">
					Total{' '}
					<span className="ml-2 text-lg font-semibold tracking-tight text-slate-100">
						{formatMoney(total)}
					</span>
				</p>
			</div>
		</div>
	);
}
