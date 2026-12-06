import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth-context';

function ProjectsIcon() {
	return (
		<svg
			className="size-[18px] shrink-0"
			viewBox="0 0 24 24"
			fill="none"
			aria-hidden="true"
		>
			<path
				d="M3.75 7.25A2.25 2.25 0 0 1 6 5h4l2 2h6a2.25 2.25 0 0 1 2.25 2.25v8.5A2.25 2.25 0 0 1 18 20H6a2.25 2.25 0 0 1-2.25-2.25v-10.5Z"
				stroke="currentColor"
				strokeWidth="1.6"
				strokeLinejoin="round"
			/>
			<path
				d="M3.75 10h16.5"
				stroke="currentColor"
				strokeWidth="1.6"
				strokeLinecap="round"
			/>
		</svg>
	);
}

function CustomersIcon() {
	return (
		<svg
			className="size-[18px] shrink-0"
			viewBox="0 0 24 24"
			fill="none"
			aria-hidden="true"
		>
			<path
				d="M16 20v-1.6a3.4 3.4 0 0 0-3.4-3.4H7.4A3.4 3.4 0 0 0 4 18.4V20m15.5 0v-1.6a3.4 3.4 0 0 0-2.5-3.28M10 11.5a3.75 3.75 0 1 0 0-7.5 3.75 3.75 0 0 0 0 7.5Zm7-7.15a3.75 3.75 0 0 1 0 7.3"
				stroke="currentColor"
				strokeWidth="1.6"
				strokeLinecap="round"
				strokeLinejoin="round"
			/>
		</svg>
	);
}

export default function Layout() {
	const { user, logout } = useAuth();
	const initials =
		user?.displayName
			.trim()
			.split(/\s+/)
			.slice(0, 2)
			.map((part) => part[0])
			.join('') || '?';

	return (
		<div className="min-h-screen bg-slate-950 text-slate-100">
			<aside className="fixed inset-y-0 left-0 z-10 hidden w-60 flex-col border-r border-slate-800 bg-slate-900 px-5 py-7 md:flex">
				<Link to="/projects" className="flex items-center gap-3 px-2 no-underline">
					<span className="grid size-10 place-items-center rounded-xl bg-emerald-400 font-sans text-2xl font-bold text-slate-950">
						h
					</span>
					<span>
						<span className="block text-xl font-bold tracking-tight text-white">
							hermes
						</span>
						<span className="mt-0.5 block text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
							Freelance studio
						</span>
					</span>
				</Link>

				<p className="mb-3 mt-11 px-2 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
					Workspace
				</p>
				<nav className="grid gap-1" aria-label="Main navigation">
					<NavLink
						to="/projects"
						className={({ isActive }) =>
							`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold no-underline transition ${
								isActive
									? 'bg-emerald-950 text-emerald-300'
									: 'text-slate-400 hover:bg-slate-800 hover:text-white'
							}`
						}
					>
						<ProjectsIcon />
						<span>Projects</span>
					</NavLink>
					<NavLink
						to="/customers"
						className={({ isActive }) =>
							`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold no-underline transition ${
								isActive
									? 'bg-emerald-950 text-emerald-300'
									: 'text-slate-400 hover:bg-slate-800 hover:text-white'
							}`
						}
					>
						<CustomersIcon />
						<span>Customers</span>
					</NavLink>
				</nav>

				<div className="mt-auto rounded-xl border border-slate-800 bg-slate-950 p-4 text-xs leading-relaxed text-slate-400">
					<strong className="mb-1 block text-sm text-slate-100">
						Made for independent work.
					</strong>
					A calmer place to keep your client work moving.
				</div>
			</aside>

			<div className="md:ml-60">
				<div className="border-b border-slate-800 bg-slate-900 px-4 py-3 md:hidden">
					<Link
						to="/projects"
						className="mb-3 flex items-center gap-2 text-lg font-bold tracking-tight text-white no-underline"
					>
						<span className="grid size-8 place-items-center rounded-lg bg-emerald-400 text-xl font-bold text-slate-950">
							h
						</span>
						hermes
					</Link>
					<nav className="flex gap-2" aria-label="Main navigation">
						<NavLink
							to="/projects"
							className={({ isActive }) =>
								`rounded-lg px-3 py-2 text-xs font-semibold no-underline ${
									isActive
										? 'bg-emerald-950 text-emerald-300'
										: 'text-slate-400'
								}`
							}
						>
							Projects
						</NavLink>
						<NavLink
							to="/customers"
							className={({ isActive }) =>
								`rounded-lg px-3 py-2 text-xs font-semibold no-underline ${
									isActive
										? 'bg-emerald-950 text-emerald-300'
										: 'text-slate-400'
								}`
							}
						>
							Customers
						</NavLink>
					</nav>
				</div>
				<header className="flex min-h-[68px] items-center justify-between border-b border-slate-800 px-5 sm:px-8 lg:px-14">
					<span className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
						Your business, in good order
					</span>
					<div className="flex items-center gap-2.5">
						<span className="grid size-8 place-items-center rounded-full border border-emerald-800 bg-emerald-950 text-xs font-bold uppercase text-emerald-300" aria-hidden="true">
							{initials}
						</span>
						<span className="max-w-32 truncate text-xs font-semibold text-slate-200 sm:text-sm">
							{user?.displayName}
						</span>
						<button
							type="button"
							className="ml-1 border-0 bg-transparent px-1 py-2 text-xs font-semibold text-slate-400 transition hover:text-emerald-300"
							onClick={logout}
						>
							Log out
						</button>
					</div>
				</header>
				<main className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 sm:py-10 lg:px-14">
					<Outlet />
				</main>
			</div>
		</div>
	);
}
