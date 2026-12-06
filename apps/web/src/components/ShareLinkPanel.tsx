import { useState } from 'react';
import { api, ApiError } from '../api';

type Props = {
	projectId: string;
	shareEnabled: boolean;
	onShareEnabledChange: (enabled: boolean) => void;
};

export default function ShareLinkPanel({
	projectId,
	shareEnabled,
	onShareEnabledChange,
}: Props) {
	const [shareUrl, setShareUrl] = useState<string | null>(null);
	const [copied, setCopied] = useState(false);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	async function createLink() {
		if (
			shareEnabled &&
			!window.confirm(
				'Creating a new link will immediately invalidate the existing customer link. Continue?',
			)
		)
			return;

		setBusy(true);
		setError(null);
		setCopied(false);
		try {
			const { token } = await api<{ token: string }>(
				`/projects/${projectId}/share-link`,
				{ method: 'POST' },
			);
			const url = new URL(`/share/${token}`, window.location.origin).toString();
			setShareUrl(url);
			onShareEnabledChange(true);

			try {
				await navigator.clipboard.writeText(url);
				setCopied(true);
			} catch {
				setError(
					'The link is ready, but your browser could not copy it. Select and copy the link below.',
				);
			}
		} catch (err) {
			setError(
				err instanceof ApiError ? err.message : 'Could not create the link',
			);
		} finally {
			setBusy(false);
		}
	}

	async function copyLink() {
		if (!shareUrl) return;
		setError(null);
		try {
			await navigator.clipboard.writeText(shareUrl);
			setCopied(true);
		} catch {
			setCopied(false);
			setError(
				'Your browser could not copy the link. Select the link field and copy it manually.',
			);
		}
	}

	async function revokeLink() {
		if (!window.confirm('This will immediately disable the customer link. Continue?'))
			return;

		setBusy(true);
		setError(null);
		try {
			await api(`/projects/${projectId}/share-link`, { method: 'DELETE' });
			setShareUrl(null);
			setCopied(false);
			onShareEnabledChange(false);
		} catch (err) {
			setError(
				err instanceof ApiError ? err.message : 'Could not revoke the link',
			);
		} finally {
			setBusy(false);
		}
	}

	return (
		<section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-lg shadow-black/20 sm:p-6">
			<div className="flex flex-wrap items-start justify-between gap-3">
				<div>
					<p className="mb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
						Customer access
					</p>
					<h2 className="m-0 text-base font-semibold text-slate-100">
						Share project status
					</h2>
				</div>
				<span
					className={`rounded-full border px-2.5 py-1 text-[10px] font-bold ${
						shareEnabled
							? 'border-emerald-800 bg-emerald-950 text-emerald-300'
							: 'border-slate-700 bg-slate-800 text-slate-400'
					}`}
				>
					{shareEnabled ? 'Link active' : 'Not shared'}
				</span>
			</div>

			<p className="m-0 text-sm leading-relaxed text-slate-400">
				Create a private, read-only page showing the project title and current
				status. Anyone with the link can view it; no sign-in is needed.
			</p>

			{shareEnabled && !shareUrl && (
				<p className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-2.5 text-xs leading-relaxed text-slate-400">
					The link is active. If you have lost it, generate a replacement below;
					that will invalidate the previous link.
				</p>
			)}

			{shareUrl && (
				<div className="flex flex-col gap-2 sm:flex-row">
					<input
						type="text"
						readOnly
						aria-label="Customer project status link"
						value={shareUrl}
						onFocus={(event) => event.currentTarget.select()}
						className="min-h-10 min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 text-xs text-slate-200 outline-none focus:border-emerald-500"
					/>
					<button
						type="button"
						onClick={copyLink}
						className="min-h-10 rounded-lg border border-slate-700 bg-slate-800 px-3 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
					>
						{copied ? 'Copied' : 'Copy link'}
					</button>
				</div>
			)}

			{error && (
				<p className="rounded-lg border border-red-900 bg-red-950/60 px-3 py-2 text-xs leading-relaxed text-red-300">
					{error}
				</p>
			)}

			<div className="flex flex-wrap gap-2">
				<button
					type="button"
					onClick={createLink}
					disabled={busy}
					className="min-h-10 rounded-lg bg-emerald-400 px-4 text-xs font-bold text-slate-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
				>
					{busy
						? 'Working…'
						: shareEnabled
							? 'Generate new link'
							: 'Create customer link'}
				</button>
				{shareEnabled && (
					<button
						type="button"
						onClick={revokeLink}
						disabled={busy}
						className="min-h-10 rounded-lg border border-red-900 bg-red-950/50 px-4 text-xs font-semibold text-red-300 transition hover:bg-red-950 disabled:cursor-not-allowed disabled:opacity-50"
					>
						Revoke link
					</button>
				)}
			</div>
		</section>
	);
}
