import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { URL } from 'node:url';
import { Miniflare, Response } from 'miniflare';

test('the Vite-built Worker only runs daily tasks on a scheduled event', async (t) => {
	const output = '.cloudflare/output/v1';
	const { producer } = JSON.parse(await readFile(`${output}/config.json`, 'utf8'));
	assert.equal(producer.name, '@cloudflare/vite-plugin');

	const dir = `${output}/workers/default`;
	const config = JSON.parse(await readFile(`${dir}/worker.config.json`, 'utf8'));
	const { mainModule } = config.manifest;
	const contents = await readFile(`${dir}/bundle/${mainModule}`, 'utf8');
	const calls = [];
	let errors = 0;

	// Replace every secret and route all outbound requests to the local stub.
	const env = {};
	for (const name of ['ACCOUNT_NAME', 'PASSWORD', 'ENCRYPTION_KEY']) {
		assert.equal(config.env[name].type, 'secret');
		env[name] = { type: 'text', value: randomBytes(8).toString('hex') };
	}

	function respond(request) {
		const path = new URL(request.url).pathname;
		calls.push(path);
		if (path === '/login/account') return Response.json({ Code: 0, data: { account: { token: 'mock' } } });
		if (path === '/community/topic/list') return Response.json({ data: { list: [{ topic_id: 1 }] } });
		return Response.json({ Code: 0 });
	}

	const mf = new Miniflare({
		cf: false,
		handleStructuredLogs({ level }) {
			if (level === 'error') errors++;
		},
		workers: [{
			config: {
				...config,
				env,
				manifest: { mainModule, modules: { [mainModule]: { type: 'esm', contents } } },
			},
			dev: { outboundService: { type: 'fetcher', handler: respond } },
		}],
	});
	t.after(() => mf.dispose());

	const response = await mf.dispatchFetch('http://localhost/');
	assert.equal(response.status, 403);
	assert.equal(await response.text(), 'Forbidden');
	assert.deepEqual(calls, []);

	const worker = await mf.getWorker();
	const cron = config.triggers.find(trigger => trigger.type === 'scheduled').schedule;
	const result = await worker.scheduled({ cron });
	assert.equal(result.outcome, 'ok');
	assert.equal(errors, 0);
	assert.deepEqual(calls.sort(), [
		'/login/account', '/community/topic/list', '/community/task/common_sign_in',
		'/community/topic/1', '/community/topic/like/1', '/community/topic/share/1',
		...Array(8).fill('/community/item/exchange'),
	].sort());
});
