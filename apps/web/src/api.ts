export class ApiError extends Error {
	status: number;
	constructor(status: number, message: string) {
		super(message);
		this.status = status;
	}
}

export async function api<T>(
	path: string,
	options: { method?: string; body?: unknown } = {},
): Promise<T> {
	const hasBody = options.body !== undefined;
	const res = await fetch(`/api${path}`, {
		method: options.method ?? 'GET',
		headers: hasBody ? { 'Content-Type': 'application/json' } : undefined,
		body: hasBody ? JSON.stringify(options.body) : undefined,
		credentials: 'include', // send the session cookie
	});
	const data = await res.json().catch(() => null);
	if (!res.ok)
		throw new ApiError(res.status, data?.error ?? 'Something went wrong');
	return data as T;
}
