import { defineConfig } from 'vitest/config';

export default defineConfig({
	test: {
		setupFiles: ['./test/setup.ts'],
		fileParallelism: false, // test files run one after another
		testTimeout: 30000, // Neon can take a few seconds to wake up
		hookTimeout: 30000,
	},
});
