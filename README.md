# homebridge-nooie

Expose Tuya-compatible Nooie smart plugs as HomeKit outlets through Homebridge. Homebridge sends power commands over your LAN.

## Configuration

In Homebridge UI, open the Nooie plugin settings and choose **Discover LAN plugs**. Select each plug you recognize by its ID and LAN address. Discovery fills its ID, address and protocol version. Add a name and its local key, then save. Updating an existing plug keeps its name, key and switch data point. Tuya advertisements can also come from other device types.

For manual setup, add one entry for each plug. Enter the outlet name, Tuya device ID, local key, LAN address and Tuya protocol version. The switch data point defaults to 1. Reserve each plug's IP address in your router so Homebridge can reach it after a restart.

Use the local key issued for the plug's current pairing. Re-pairing can change that key. Treat Homebridge configuration backups as credentials.

## Development and releases

Run `npm ci`, `npm test` and `npm run check:package`. Package verification installs the tarball and checks that Homebridge registration matches the configuration schema.

To release a merged commit on main, tag it with `v` followed by its package version. CI runs before the release workflow attaches the package and its checksum to a GitHub release. For npm publishing, configure a trusted publisher for this repository, workflow `release.yml` and environment `npm`, then set the repository variable `NPM_PUBLISH_ENABLED` to `true`.
