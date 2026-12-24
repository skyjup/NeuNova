import test from 'node:test';
import assert from 'node:assert/strict';
import { supportedNode } from '../../scripts/environment.mjs';
import { generated } from '../../scripts/clean.mjs';
test('minimum Node version uses numeric semver components', () => {
  for (const version of ['22.22.2', '22.23.0', '24.0.0', '26.1.0'])
    assert.equal(supportedNode(version), true);
  for (const version of ['18.20.0', '22.1.0', '22.22.1', '20.999.9'])
    assert.equal(supportedNode(version), false);
});
test('clean list is an explicit generated-only whitelist', () => {
  assert.deepEqual(generated, [
    'dist',
    'test-results',
    'playwright-report',
    'coverage',
    'android/build',
    'android/app/build',
    'android/.gradle',
  ]);
  for (const path of generated)
    assert.ok(!/src|public|uploads|local.properties|\.env|node_modules|database|backup/i.test(path));
});

test('health checks reuse only this project and reject foreign or malformed responses', async () => {
  const { createServer } = await import('node:http');
  const { inspectServer, projectId } = await import('../../scripts/health.mjs');
  let body = JSON.stringify({ app: 'NeuNova', project: projectId });
  const server = createServer((_request, response) => {
    response.setHeader('Connection', 'close');
    response.end(body);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const url = `http://127.0.0.1:${address.port}`;
  try {
    assert.equal((await inspectServer(url)).state, 'ready');
    body = JSON.stringify({ app: 'OtherApp', project: projectId });
    assert.equal((await inspectServer(url)).state, 'other');
    body = JSON.stringify({ app: 'NeuNova', project: 'foreign-folder' });
    assert.equal((await inspectServer(url)).state, 'other');
    body = '<html>Another app</html>';
    assert.equal((await inspectServer(url)).state, 'other');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
  assert.equal((await inspectServer(url)).state, 'closed');
});
