import { createSocket } from 'node:dgram';
import { isIPv4 } from 'node:net';
import { MessageParser, CommandType } from 'tuyapi/lib/message-parser.js';
import { UDP_KEY } from 'tuyapi/lib/config.js';

const parser = new MessageParser({ key: UDP_KEY, version: '3.3' });
const commands = [CommandType.UDP, CommandType.UDP_NEW, CommandType.BOARDCAST_LPV34];

export function readAdvertisement(message, host) {
  if (message.length > 4096 || !isIPv4(host)) return;
  try {
    const [{ commandByte, payload }] = parser.parse(message);
    if (!commands.includes(commandByte) || !payload || typeof payload !== 'object') return;
    const { gwId, version } = payload;
    if (typeof gwId !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(gwId)) return;
    if (!/^3\.[1-5]$/.test(String(version))) return;
    return { id: gwId, host, version: String(version) };
  } catch {
    // Other LAN traffic and incomplete advertisements are common on shared ports.
  }
}

export async function discover() {
  const devices = new Map();
  const sockets = [];
  try {
    await Promise.all([6666, 6667, 7000].map(port => new Promise((resolve, reject) => {
      const socket = createSocket({ type: 'udp4', reuseAddr: true });
      sockets.push(socket);
      socket.on('error', reject);
      socket.on('message', (message, sender) => {
        const device = readAdvertisement(message, sender.address);
        if (device && (devices.size < 256 || devices.has(device.id))) devices.set(device.id, device);
      });
      socket.bind(port, resolve);
    })));
    await new Promise(resolve => setTimeout(resolve, 10_000));
    return [...devices.values()].sort((a, b) => a.id.localeCompare(b.id));
  } finally {
    for (const socket of sockets) socket.close();
  }
}
