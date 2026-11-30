import type { PlatformConfig } from 'homebridge';
import TuyaDevice from 'tuyapi';
import type { PlugClient } from './types.js';

const versions = ['3.1', '3.2', '3.3', '3.4', '3.5'];

function parseDevice(value: unknown, index: number) {
  if (typeof value !== 'object' || value === null ||
      !('id' in value) || typeof value.id !== 'string' || !value.id.trim() ||
      !('name' in value) || typeof value.name !== 'string' || !value.name.trim() ||
      !('host' in value) || typeof value.host !== 'string' || !value.host.trim() ||
      !('localKey' in value) || typeof value.localKey !== 'string' ||
      value.localKey.length !== 16 || Buffer.byteLength(value.localKey) !== 16 ||
      !('version' in value) || typeof value.version !== 'string' || !versions.includes(value.version)) {
    throw new Error(`Check the ID, name, host, 16-byte local key and protocol version of plug ${index + 1}.`);
  }
  const dps = 'switchDps' in value ? value.switchDps : 1;
  if (typeof dps !== 'number' || !Number.isSafeInteger(dps) || dps < 1) {
    throw new Error(`Plug ${index + 1} requires a positive integer switchDps.`);
  }
  return { id: value.id.trim(), name: value.name.trim(), ip: value.host.trim(), key: value.localKey, version: value.version, dps };
}

export function createClient(config: PlatformConfig): PlugClient {
  const devices: unknown = config.devices;
  if (!Array.isArray(devices)) throw new Error('Configure a devices array for Nooie.');
  const plugs = devices.map(parseDevice);
  const byId = new Map(plugs.map(plug => [plug.id, plug]));
  if (byId.size !== plugs.length) throw new Error('Each configured plug requires a unique device ID.');

  // Tuya plugs may only accept one LAN connection. Order operations per plug.
  const pending = new Map<string, Promise<void>>();
  async function run<T>(id: string, operation: (device: TuyaDevice, dps: number) => Promise<T>): Promise<T> {
    const plug = byId.get(id);
    if (!plug) throw new Error('Unknown Nooie plug.');
    const result = (pending.get(id) ?? Promise.resolve()).then(async () => {
      const device = new TuyaDevice({ id, ip: plug.ip, key: plug.key, version: plug.version, issueGetOnConnect: false });
      const failure = new Promise<never>((_, reject) => device.on('error', reject));
      try {
        await Promise.race([failure, device.connect()]);
        return await Promise.race([operation(device, plug.dps), failure]);
      } finally {
        device.disconnect();
      }
    });
    const tail = result.then(() => {}, () => {});
    pending.set(id, tail);
    try {
      return await result;
    } finally {
      if (pending.get(id) === tail) pending.delete(id);
    }
  }

  return {
    async listPlugs() {
      return plugs.map(({ id, name }) => ({ id, name }));
    },
    getPower(id) {
      return run(id, async (device, dps) => {
        const value = await device.get({ dps });
        if (typeof value !== 'boolean') throw new Error('Plug returned a non-boolean switch value.');
        return value;
      });
    },
    setPower(id, on) {
      return run(id, async (device, dps) => {
        await device.set({ dps, set: on });
      });
    },
  };
}
