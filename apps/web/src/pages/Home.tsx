import { useAuth } from '../auth';

export default function Home() {
	const { user, logout } = useAuth();
	return (
		<div className="p-6">
			<p>
				Logged in as {user?.displayName} ({user?.email})
			</p>
			<button
				onClick={logout}
				className="mt-4 rounded bg-slate-900 px-3 py-2 text-white"
			>
				Log out
			</button>
		</div>
	);
}
