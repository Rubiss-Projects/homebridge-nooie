import type { API, DynamicPlatformPlugin, Logging, PlatformAccessory } from 'homebridge';
import type { PlugClient } from './types.js';

export const plugin = 'homebridge-nooie';
export const platform = 'Nooie';

export class NooiePlatform implements DynamicPlatformPlugin {
  private readonly accessories = new Map<string, PlatformAccessory>();
  private readonly writeVersions = new Map<string, number>();
  private timer?: NodeJS.Timeout;
  private stopped = false;

  constructor(private readonly log: Logging, private readonly api: API,
    private readonly client: PlugClient) {
    api.on('didFinishLaunching', () => { void this.discover(); });
    api.on('shutdown', () => {
      this.stopped = true;
      clearTimeout(this.timer);
    });
  }

  configureAccessory(accessory: PlatformAccessory): void {
    this.accessories.set(accessory.UUID, accessory);
    const id: unknown = accessory.context.plugId;
    if (typeof id === 'string') this.bind(accessory, id);
  }

  private bind(accessory: PlatformAccessory, id: string): void {
    const { Service, Characteristic, HAPStatus, HapStatusError } = this.api.hap;
    const outlet = accessory.getService(Service.Outlet) ?? accessory.addService(Service.Outlet, accessory.displayName);
    accessory.getService(Service.AccessoryInformation)
      ?.setCharacteristic(Characteristic.Manufacturer, 'Nooie')
      .setCharacteristic(Characteristic.Model, 'Smart Plug')
      .setCharacteristic(Characteristic.SerialNumber, id);
    outlet.getCharacteristic(Characteristic.On)
      .onGet(async () => {
        try { return await this.client.getPower(id); }
        catch { throw new HapStatusError(HAPStatus.SERVICE_COMMUNICATION_FAILURE); }
      })
      .onSet(async value => {
        if (typeof value !== 'boolean') throw new HapStatusError(HAPStatus.INVALID_VALUE_IN_REQUEST);
        this.writeVersions.set(id, (this.writeVersions.get(id) ?? 0) + 1);
        try { await this.client.setPower(id, value); }
        catch { throw new HapStatusError(HAPStatus.SERVICE_COMMUNICATION_FAILURE); }
      });
  }

  private async discover(): Promise<void> {
    try {
      const plugs = await this.client.listPlugs();
      if (this.stopped) return;
      const discovered = new Set<string>();
      for (const plug of plugs) {
        const uuid = this.api.hap.uuid.generate('nooie:' + plug.id);
        discovered.add(uuid);
        let accessory = this.accessories.get(uuid);
        if (!accessory) {
          accessory = new this.api.platformAccessory(plug.name, uuid, this.api.hap.Categories.OUTLET);
          accessory.context.plugId = plug.id;
          this.configureAccessory(accessory);
          this.api.registerPlatformAccessories(plugin, platform, [accessory]);
          this.log.info('Registered Nooie outlet %s.', plug.name);
        } else if (accessory.displayName !== plug.name) {
          accessory.displayName = plug.name;
          const { Service, Characteristic } = this.api.hap;
          accessory.getService(Service.Outlet)?.setCharacteristic(Characteristic.Name, plug.name);
          accessory.getService(Service.AccessoryInformation)?.setCharacteristic(Characteristic.Name, plug.name);
          this.api.updatePlatformAccessories([accessory]);
        }
      }
      for (const [uuid, accessory] of this.accessories) {
        if (discovered.has(uuid)) continue;
        this.api.unregisterPlatformAccessories(plugin, platform, [accessory]);
        this.accessories.delete(uuid);
        this.writeVersions.delete(accessory.context.plugId);
      }
      await Promise.all(plugs.map(async plug => {
        const version = this.writeVersions.get(plug.id);
        const { Service, Characteristic, HapStatusError, HAPStatus } = this.api.hap;
        const power = await this.client.getPower(plug.id)
          .catch(() => new HapStatusError(HAPStatus.SERVICE_COMMUNICATION_FAILURE));
        if (this.stopped || version !== this.writeVersions.get(plug.id)) return;
        const accessory = this.accessories.get(this.api.hap.uuid.generate('nooie:' + plug.id));
        accessory?.getService(Service.Outlet)?.getCharacteristic(Characteristic.On).updateValue(power);
      }));
    } catch {
      this.log.warn('Could not discover Nooie outlets. Retrying in one minute.');
    } finally {
      if (!this.stopped) this.timer = setTimeout(() => { void this.discover(); }, 60_000);
    }
  }
}
