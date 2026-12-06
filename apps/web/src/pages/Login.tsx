import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { ApiError } from '../api';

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
		<div className="min-h-screen flex items-center justify-center bg-slate-100">
			<form
				onSubmit={onSubmit}
				className="w-full max-w-sm space-y-4 rounded-lg bg-white p-6 shadow"
			>
				<h1 className="text-xl font-semibold">Sign in</h1>

				<label className="block text-sm">
					Email
					<input
						type="email"
						required
						value={email}
						onChange={(e) => setEmail(e.target.value)}
						className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
					/>
				</label>

				<label className="block text-sm">
					Password
					<input
						type="password"
						required
						value={password}
						onChange={(e) => setPassword(e.target.value)}
						className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
					/>
				</label>

				{error && <p className="text-sm text-red-600">{error}</p>}

				<button
					type="submit"
					disabled={busy}
					className="w-full rounded bg-slate-900 px-3 py-2 text-white disabled:opacity-50"
				>
					{busy ? 'Signing in...' : 'Sign in'}
				</button>
			</form>
		</div>
	);
}
