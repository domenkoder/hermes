import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth';

const linkClass = ({ isActive }: { isActive: boolean }) =>
	isActive
		? 'font-semibold text-slate-900'
		: 'text-slate-600 hover:text-slate-900';

export default function Layout() {
	const { user, logout } = useAuth();
	return (
		<div className="min-h-screen bg-slate-100">
			<header className="bg-white shadow-sm">
				<div className="mx-auto flex max-w-4xl items-center justify-between p-4">
					<nav className="flex gap-6">
						<NavLink to="/customers" className={linkClass}>
							Customers
						</NavLink>
						<NavLink to="/projects" className={linkClass}>
							Projects
						</NavLink>
					</nav>
					<div className="flex items-center gap-4 text-sm">
						<span className="text-slate-600">{user?.displayName}</span>
						<button
							onClick={logout}
							className="rounded border border-slate-300 px-3 py-1"
						>
							Log out
						</button>
					</div>
				</div>
			</header>
			<main className="mx-auto max-w-4xl p-4">
				<Outlet />
			</main>
		</div>
	);
}
