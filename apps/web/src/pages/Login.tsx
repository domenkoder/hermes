import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError } from '../api';
import { useAuth } from '../auth-context';

export default function Login() {
	const { login } = useAuth();
	const navigate = useNavigate();
	const [email, setEmail] = useState('');
	const [password, setPassword] = useState('');
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);

	async function onSubmit(e: FormEvent) {
		e.preventDefault();
		setBusy(true);
		setError(null);
		try {
			await login(email, password);
			navigate('/');
		} catch (err) {
			setError(
				err instanceof ApiError ? err.message : 'Could not reach the server',
			);
		} finally {
			setBusy(false);
		}
	}

	return (
		<main className="grid min-h-screen bg-slate-950 text-slate-100 md:grid-cols-[1.05fr_0.95fr]">
			<section className="relative flex min-h-56 flex-col justify-between overflow-hidden bg-gradient-to-br from-slate-950 via-emerald-950 to-emerald-950 px-7 py-6 text-stone-50 sm:px-10 md:min-h-screen md:px-14 md:py-10 lg:px-20">
				<div className="pointer-events-none absolute -bottom-36 -right-36 size-[28rem] rounded-full border border-white/10 shadow-[0_0_0_42px_rgba(255,255,255,0.035),0_0_0_90px_rgba(255,255,255,0.03)]" />
				<div className="relative flex items-center gap-3 text-xl font-bold tracking-tight">
					<span className="grid size-10 place-items-center rounded-xl border border-white/20 bg-white/10 text-2xl">
						h
					</span>
					hermes
				</div>
				<div className="relative my-10 max-w-lg md:my-0">
					<p className="mb-3 text-[10px] font-bold uppercase tracking-[0.17em] text-emerald-200">
						A little more breathing room
					</p>
					<h1 className="mb-4 text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
						Your work,
						<br />
						<span className="text-emerald-300">in good order.</span>
					</h1>
					<p className="max-w-sm text-sm leading-7 text-emerald-50/75">
						Keep the details together, make space for the good work, and spend
						less time chasing the admin.
					</p>
				</div>
				<p className="relative hidden text-[11px] tracking-wide text-emerald-100/60 md:block">
					A calmer home for your independent work.
				</p>
			</section>

			<section className="grid place-items-center px-6 py-12 sm:px-10">
				<form
					onSubmit={onSubmit}
					className="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900/80 p-6 shadow-2xl shadow-black/30 sm:p-8"
				>
					<p className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-400">
						Welcome back
					</p>
					<h2 className="text-2xl font-semibold tracking-tight text-slate-100">
						Sign in to Hermes
					</h2>
					<p className="mb-8 mt-2 text-sm leading-relaxed text-slate-400">
						Pick up right where you left off.
					</p>

					<div className="space-y-5">
						<label className="block text-xs font-semibold text-slate-300">
							Email address
							<input
								type="email"
								required
								autoComplete="email"
								value={email}
								onChange={(e) => setEmail(e.target.value)}
								className="mt-2 block min-h-11 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-400/10"
								placeholder="you@example.com"
							/>
						</label>

						<label className="block text-xs font-semibold text-slate-300">
							Password
							<input
								type="password"
								required
								autoComplete="current-password"
								value={password}
								onChange={(e) => setPassword(e.target.value)}
								className="mt-2 block min-h-11 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-400/10"
								placeholder="Your password"
							/>
						</label>

						{error && (
							<p className="rounded-lg border border-red-900 bg-red-950/60 px-3 py-2.5 text-sm text-red-300">
								{error}
							</p>
						)}

						<button
							type="submit"
							disabled={busy}
							className="mt-2 min-h-11 w-full rounded-lg bg-emerald-400 px-4 text-sm font-bold text-slate-950 shadow-sm transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
						>
							{busy ? 'Signing in…' : 'Sign in'}
						</button>
					</div>
				</form>
			</section>
		</main>
	);
}
