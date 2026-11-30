import type { API, Logging, PlatformConfig } from 'homebridge';
import { createClient } from './client.js';
import { NooiePlatform, platform, plugin } from './platform.js';

export default (api: API): void => {
  api.registerPlatform(plugin, platform, class extends NooiePlatform {
    constructor(log: Logging, config: PlatformConfig, api: API) {
      super(log, api, createClient(config));
    }
  });
};
