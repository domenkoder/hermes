import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth';
import Layout from './components/Layout';
import Customers from './pages/Customers';
import Login from './pages/Login';
import ProjectDetail from './pages/ProjectDetail';
import ProjectNew from './pages/ProjectNew';
import Projects from './pages/Projects';

function RequireLogin({ children }: { children: ReactNode }) {
	const { user, loading } = useAuth();
	if (loading) return <p className="p-6">Loading...</p>;
	if (!user) return <Navigate to="/login" replace />;
	return children;
}

export default function App() {
	return (
		<AuthProvider>
			<BrowserRouter>
				<Routes>
					<Route path="/login" element={<Login />} />
					<Route
						element={
							<RequireLogin>
								<Layout />
							</RequireLogin>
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
		</AuthProvider>
	);
}
