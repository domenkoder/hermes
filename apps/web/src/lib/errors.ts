import { ApiError } from '../api';

export function describeError(err: unknown): string[] {
	if (err instanceof ApiError) {
		if (err.issues) {
			return Object.entries(err.issues).map(
				([field, msgs]) => `${field}: ${msgs.join(', ')}`,
			);
		}
		return [err.message];
	}
	return ['Could not reach the server'];
}
