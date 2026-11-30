import { withAdvertisement } from './config.js';

const scan = document.getElementById('discover');
const results = document.getElementById('results');
const status = document.getElementById('status');
const ui = window.homebridge;

async function choose(device) {
  const config = await ui.getPluginConfig();
  await ui.updatePluginConfig(withAdvertisement(config, device));
  status.textContent = 'Review the plug settings below. Enter any missing name and local key, then choose Save.';
}

scan.onclick = async () => {
  scan.disabled = true;
  results.replaceChildren();
  status.textContent = 'Listening for 10 seconds…';
  try {
    const devices = await ui.request('/discover');
    status.textContent = devices.length
      ? 'Select only devices you recognize. Each result shows its advertised ID, LAN address and protocol version.'
      : 'No Tuya advertisements received. Check that Homebridge and the plugs share a broadcast network, or enter settings manually.';
    for (const device of devices) {
      const row = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn btn-link';
      button.textContent = 'Use device';
      button.onclick = async () => {
        for (const control of results.querySelectorAll('button')) control.disabled = true;
        try { await choose(device); }
        catch { status.textContent = 'Could not update the plug settings.'; }
        finally { for (const control of results.querySelectorAll('button')) control.disabled = false; }
      };
      row.append(document.createTextNode(device.id + ' · ' + device.host + ' · v' + device.version + ' '), button);
      results.append(row);
    }
  } catch {
    status.textContent = 'Unable to listen for Tuya advertisements. Check the Homebridge network and try again.';
  } finally { scan.disabled = false; }
};

ui.addEventListener('ready', async () => {
  try {
    const config = await ui.getPluginConfig();
    if (!config.length) await ui.updatePluginConfig([{ platform: 'Nooie', name: 'Nooie', devices: [] }]);
    ui.showSchemaForm();
  } catch { status.textContent = 'Unable to load the Nooie settings.'; }
  finally { ui.hideSpinner(); }
}, { once: true });
