// Apply only advertised fields, retaining credentials and other platform blocks.
export function withAdvertisement(config, { id, host, version }) {
  const index = config.findIndex(block => block.platform === 'Nooie');
  const platform = config[index] ?? { platform: 'Nooie', name: 'Nooie' };
  const devices = platform.devices ?? [];
  const updated = devices.some(device => device.id === id)
    ? devices.map(device => device.id === id ? { ...device, host, version } : device)
    : [...devices, { id, host, version }];
  const block = { ...platform, devices: updated };
  return index < 0 ? [...config, block] : config.map((existing, i) => i === index ? block : existing);
}
