import {
	useEffect,
	useState,
	type ReactNode,
} from 'react';
import { api, ApiError } from './api';
import { AuthContext, type User } from './auth-context';

export function AuthProvider({ children }: { children: ReactNode }) {
	const [user, setUser] = useState<User | null>(null);
	const [loading, setLoading] = useState(true);

	// On first load, ask the API "who am I?" using the cookie
	useEffect(() => {
		api<User>('/auth/me')
			.then(setUser)
			.catch((err) => {
				if (!(err instanceof ApiError && err.status === 401))
					console.error(err);
				setUser(null);
			})
			.finally(() => setLoading(false));
	}, []);

	async function login(email: string, password: string) {
		setUser(
			await api<User>('/auth/login', {
				method: 'POST',
				body: { email, password },
			}),
		);
	}

	async function logout() {
		await api('/auth/logout', { method: 'POST' });
		setUser(null);
	}

	return (
		<AuthContext.Provider value={{ user, loading, login, logout }}>
			{children}
		</AuthContext.Provider>
	);
}
