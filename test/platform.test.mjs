import assert from 'node:assert/strict';
import { EventEmitter, once } from 'node:events';
import { test } from 'node:test';
import { HomebridgeAPI } from '../node_modules/homebridge/dist/api.js';
import { NooiePlatform } from '../dist/platform.js';

test('discovers each outlet and routes power commands to the matching plug', async t => {
  const api = new HomebridgeAPI();
  const events = new EventEmitter();
  const registered = [];
  api.registerPlatformAccessories = (_plugin, _platform, accessories) => {
    registered.push(...accessories);
    if (registered.length === 2) events.emit('registered');
  };
  const power = new Map([['desk-01', false], ['lamp-02', true]]);
  const client = {
    listPlugs: async () => [{ id: 'desk-01', name: 'Desk' }, { id: 'lamp-02', name: 'Lamp' }],
    getPower: async id => power.get(id),
    setPower: async (id, value) => { power.set(id, value); },
  };
  new NooiePlatform({info() {}, warn() {}}, api, client);
  t.after(() => api.emit('shutdown'));
  const discovered = once(events, 'registered');
  api.emit('didFinishLaunching');
  await discovered;
  const on = registered[0].getService(api.hap.Service.Outlet).getCharacteristic(api.hap.Characteristic.On);
  assert.equal(await on.handleGetRequest(), false);
  await on.handleSetRequest(true);
  assert.deepEqual([...power.values()], [true, true]);
});
