import { HomebridgePluginUiServer } from '@homebridge/plugin-ui-utils';
import { discover } from './discovery.js';

const server = new HomebridgePluginUiServer();
let activeScan;
server.onRequest('/discover', () => {
  activeScan ??= discover().finally(() => { activeScan = undefined; });
  return activeScan;
});
server.ready();
