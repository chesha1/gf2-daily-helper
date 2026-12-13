import { bindings, defineConfig, triggers } from 'cf/config';

export default defineConfig({
	worker: {
		name: 'gf2-daily-helper',
		entrypoint: './src/index-cf.ts',
		compatibilityDate: '2024-09-23',
		compatibilityFlags: ['nodejs_compat_v2'],
		env: {
			ACCOUNT_NAME: bindings.secret(),
			PASSWORD: bindings.secret(),
			ENCRYPTION_KEY: bindings.secret(),
		},
		triggers: [triggers.scheduled({ schedule: '5 21 * * *' })],
		observability: {
			enabled: true,
			headSamplingRate: 1,
		},
	},
});
