import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth';
import Home from './pages/Home';
import Login from './pages/Login';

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
						path="/"
						element={
							<RequireLogin>
								<Home />
							</RequireLogin>
						}
					/>
				</Routes>
			</BrowserRouter>
		</AuthProvider>
	);
}
