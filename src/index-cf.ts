// Cloudflare Worker Paid Plan Entrypoint

import crypto from 'node:crypto';
import { loginPayload, DailyTask } from './service';

export type Env = Cloudflare.Env;

export default {
	async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
		return new Response('Forbidden', { status: 403 });
	},
	async scheduled(event: ScheduledController, env: Env, ctx: ExecutionContext): Promise<Response> {
		const userPayload: loginPayload = {
			account_name: env.ACCOUNT_NAME,
			passwd: crypto.createHash('md5').update(env.PASSWORD).digest('hex'),
			encryptKey: env.ENCRYPTION_KEY,
		};

		await DailyTask(userPayload);

		return new Response('Success');
	},
};
