import assert from 'node:assert/strict';
import { test } from 'node:test';
import TuyaDevice from 'tuyapi';
import { createClient } from '../dist/client.js';

const plug = { id: 'test-id', name: 'Desk', host: '127.0.0.1', localKey: '0123456789abcdef', version: '3.3', switchDps: 7 };

test('orders LAN operations, passes the configured DPS, and recovers after a failed connection', async t => {
  const client = createClient({ devices: [plug] });
  const calls = [];
  let fail = true;
  t.mock.method(TuyaDevice.prototype, 'connect', async function () {
    calls.push('connect');
    if (fail) {
      fail = false;
      this.emit('error', new Error('offline'));
    }
    return true;
  });
  t.mock.method(TuyaDevice.prototype, 'disconnect', () => calls.push('disconnect'));
  t.mock.method(TuyaDevice.prototype, 'get', async ({ dps }) => {
    calls.push(['get', dps]);
    return false;
  });
  t.mock.method(TuyaDevice.prototype, 'set', async ({ dps, set }) => calls.push(['set', dps, set]));
  assert.deepEqual(await client.listPlugs(), [{ id: plug.id, name: plug.name }]);
  await assert.rejects(client.getPower(plug.id), /offline/);
  const [on] = await Promise.all([client.getPower(plug.id), client.setPower(plug.id, true)]);
  assert.equal(on, false);
  assert.deepEqual(calls, ['connect', 'disconnect', 'connect', ['get', 7], 'disconnect', 'connect', ['set', 7, true], 'disconnect']);
});
