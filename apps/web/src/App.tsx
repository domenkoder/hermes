import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth';
import { useAuth } from './auth-context';
import Layout from './components/Layout';
import Customers from './pages/Customers';
import Login from './pages/Login';
import ProjectDetail from './pages/ProjectDetail';
import ProjectNew from './pages/ProjectNew';
import Projects from './pages/Projects';
import SharedProjectPage from './pages/SharedProject';

function RequireLogin({ children }: { children: ReactNode }) {
	const { user, loading } = useAuth();
	if (loading)
		return (
			<div className="grid min-h-screen place-items-center bg-slate-950">
				<p className="flex items-center gap-3 text-sm text-slate-400">
					<span className="size-2 animate-pulse rounded-full bg-emerald-400" />
					Opening your studio…
				</p>
			</div>
		);
	if (!user) return <Navigate to="/login" replace />;
	return children;
}

export default function App() {
	return (
		<BrowserRouter>
			<Routes>
				<Route path="/share/:token" element={<SharedProjectPage />} />
				<Route path="/login" element={<AuthProvider><Login /></AuthProvider>} />
				<Route
					element={
						<AuthProvider>
							<RequireLogin>
								<Layout />
							</RequireLogin>
						</AuthProvider>
					}
				>
					<Route index element={<Navigate to="/projects" replace />} />
					<Route path="projects" element={<Projects />} />
					<Route path="projects/new" element={<ProjectNew />} />
					<Route path="projects/:id" element={<ProjectDetail />} />
					<Route path="customers" element={<Customers />} />
				</Route>
				<Route path="*" element={<Navigate to="/" replace />} />
			</Routes>
		</BrowserRouter>
	);
}
