import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CommandType, MessageParser } from 'tuyapi/lib/message-parser.js';
import { UDP_KEY } from 'tuyapi/lib/config.js';
import { readAdvertisement } from '../homebridge-ui/discovery.js';
import { withAdvertisement } from '../homebridge-ui/public/config.js';

test('recognizes Tuya discovery packets and returns only configuration hints', () => {
  const parser = new MessageParser({ key: UDP_KEY, version: '3.3' });
  const data = { gwId: 'desk-01', ip: '10.0.0.1', version: '3.3', productKey: 'product' };
  const packet = parser.encode({ commandByte: CommandType.UDP_NEW, data });
  assert.deepEqual(readAdvertisement(packet, '10.0.0.2'), { id: 'desk-01', host: '10.0.0.2', version: '3.3' });
  assert.equal(readAdvertisement(Buffer.from('other LAN traffic'), '10.0.0.2'), undefined);
  assert.equal(readAdvertisement(parser.encode({ commandByte: CommandType.CONTROL, data }), '10.0.0.2'), undefined);
});

test('choosing a discovery updates advertised fields and preserves settings', () => {
  const plug = { id: 'desk-01', host: '10.0.0.1', name: 'Desk', localKey: 'private-test-key', switchDps: 4 };
  const other = { id: 'lamp' };
  const blocks = [{ platform: 'Other' }, { platform: 'Nooie', _bridge: { port: 5 }, devices: [plug, other] }];
  const found = { id: plug.id, host: '10.0.0.2', version: '3.3' };
  const changed = withAdvertisement(blocks, found);
  assert.deepEqual(changed, [blocks[0], { ...blocks[1], devices: [{ ...plug, ...found }, other] }]);
  assert.deepEqual(withAdvertisement([], found), [{ platform: 'Nooie', name: 'Nooie', devices: [found] }]);
});
