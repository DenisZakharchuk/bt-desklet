# bt-desklet

A Cinnamon desktop applet (desklet) for managing Bluetooth connections directly from the desktop.

## Features

- Lists all paired Bluetooth devices with real-time connection status
- Connect / Disconnect buttons per device with inline error feedback (auto-clears after 3 s)
- Bluetooth adapter power toggle (Turn On / Turn Off)
- Real-time updates via BlueZ DBus signals — no polling

## Architecture

The project follows **Clean Architecture** with strict layer separation and the **SOLID** principles throughout.

```
src/
├── domain/
│   ├── entities/        # Pure data types: Device, Adapter
│   └── ports/           # Interfaces (ISP): 6 ports split by consumer
├── application/
│   └── use-cases/       # 7 use cases — depend only on port interfaces (DIP)
├── infrastructure/
│   └── bluez/
│       └── BluezAdapter.ts  # Implements all 6 ports; sole DBus gateway (SRP)
├── presentation/
│   ├── desklet.ts       # Composition root — wires all dependencies, exports main()
│   ├── AdapterHeader.ts # Adapter power UI factory
│   └── DeviceRow.ts     # Device row UI factory + error handle
└── types/
    └── cinnamon.d.ts    # Ambient type declarations for GJS runtime globals
```

### Dependency flow

```
presentation → application → domain ← infrastructure
```

Infrastructure and presentation layers both depend inward on domain ports. They never depend on each other.

### Build pipeline

TypeScript source is **type-checked** by `tsc` (`noEmit: true`) and **bundled** by `esbuild` into a single IIFE `desklet.js`. Cinnamon's legacy GJS module loader requires a top-level `var main = ...` — this is injected by the esbuild `--footer` flag.

## Prerequisites

- Node.js ≥ 18
- A Linux Mint / Cinnamon desktop with BlueZ (standard on all Mint installations)

## Development

### Install dependencies

```bash
npm install
```

### Type check

```bash
npm run typecheck
```

### Build (one-shot)

```bash
npm run build
```

### Watch mode (rebuild on save)

```bash
npm run watch
```

The built file is written to `files/bt-desklet@zakharchukd/desklet.js`.

## Installation

Symlink the desklet into Cinnamon's desklets directory:

```bash
ln -sf "$(pwd)/files/bt-desklet@zakharchukd" \
  ~/.local/share/cinnamon/desklets/bt-desklet@zakharchukd
```

Then enable the desklet:

1. Right-click the desktop → **Add Desklets**
2. Find **Bluetooth Manager** and click **Add to desktop**

To reload after code changes (without logging out):

```bash
# Restart Cinnamon in-place
pkill -HUP cinnamon
```

Or use **Menu → Troubleshoot → Restart Cinnamon**.

## Debugging

Runtime errors are logged to the Cinnamon journal:

```bash
journalctl -f /usr/bin/cinnamon
```

Or check `~/.xsession-errors`.
