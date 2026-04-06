import { BluezAdapter } from "../infrastructure/bluez/BluezAdapter";
import { CinnamonLogger } from "../infrastructure/logging/CinnamonLogger";
import { GetPairedDevicesUseCase } from "../application/use-cases/GetPairedDevicesUseCase";
import { ConnectDeviceUseCase } from "../application/use-cases/ConnectDeviceUseCase";
import { DisconnectDeviceUseCase } from "../application/use-cases/DisconnectDeviceUseCase";
import { ObserveDevicesUseCase } from "../application/use-cases/ObserveDevicesUseCase";
import { GetAdapterStateUseCase } from "../application/use-cases/GetAdapterStateUseCase";
import { ObserveAdapterStateUseCase } from "../application/use-cases/ObserveAdapterStateUseCase";
import { SetAdapterPowerUseCase } from "../application/use-cases/SetAdapterPowerUseCase";
import { buildDeviceRow } from "./DeviceRow";
import type { DeviceRowHandle } from "./DeviceRow";
import { buildAdapterHeader } from "./AdapterHeader";
import type { AdapterHeaderHandle } from "./AdapterHeader";
import type { Device } from "../domain/entities/Device";
import type { Adapter } from "../domain/entities/Adapter";
import type { ILogger } from "../infrastructure/logging/ILogger";

const St = imports.gi.St;
const Desklet = imports.ui.desklet;

// ── Composition Root ──────────────────────────────────────────────────────────

class BluetoothDesklet {
  private readonly _desklet: CinnamonDesklet;
  private readonly _log: ILogger;

  // Infrastructure
  private readonly _bluezAdapter: BluezAdapter;

  // Use cases — initialised in constructor after _bluezAdapter is set
  private readonly _getDevices: GetPairedDevicesUseCase;
  private readonly _connectDevice: ConnectDeviceUseCase;
  private readonly _disconnectDevice: DisconnectDeviceUseCase;
  private readonly _observeDevices: ObserveDevicesUseCase;
  private readonly _getAdapter: GetAdapterStateUseCase;
  private readonly _observeAdapter: ObserveAdapterStateUseCase;
  private readonly _setAdapterPower: SetAdapterPowerUseCase;

  // UI root
  private readonly _root: StBoxLayout;
  private readonly _deviceList: StBoxLayout;
  private _adapterHeader!: AdapterHeaderHandle;

  // Cleanup handles
  private _unsubscribeDevices: (() => void) | null = null;
  private _unsubscribeAdapter: (() => void) | null = null;

  constructor(meta: CinnamonDeskletMeta, deskletId: number) {
    this._log = CinnamonLogger.fromEnv();
    this._log.info(`init: loading desklet (uuid=${meta.uuid}, id=${deskletId})`);

    this._bluezAdapter = new BluezAdapter(this._log);

    // Wire use cases after adapter is available
    this._getDevices      = new GetPairedDevicesUseCase(this._bluezAdapter);
    this._connectDevice   = new ConnectDeviceUseCase(this._bluezAdapter);
    this._disconnectDevice = new DisconnectDeviceUseCase(this._bluezAdapter);
    this._observeDevices  = new ObserveDevicesUseCase(this._bluezAdapter);
    this._getAdapter      = new GetAdapterStateUseCase(this._bluezAdapter);
    this._observeAdapter  = new ObserveAdapterStateUseCase(this._bluezAdapter);
    this._setAdapterPower = new SetAdapterPowerUseCase(this._bluezAdapter);

    this._desklet = new Desklet.Desklet(meta, deskletId);
    this._desklet.setHeader("Bluetooth");

    // Build root container
    this._root = new St.BoxLayout({
      vertical: true,
      style_class: "bt-desklet",
    });

    this._deviceList = new St.BoxLayout({
      vertical: true,
      x_expand: true,
    });

    this._buildAdapterHeader();
    this._root.add_child(this._deviceList);
    this._desklet.setContent(this._root);

    this._init();
  }

  private _buildAdapterHeader(): void {
    this._adapterHeader = buildAdapterHeader((powered) => {
      this._setAdapterPower
        .execute(powered)
        .catch((e) =>
          global.logError?.(`[bt-desklet] setPowered error: ${e}`)
        );
    });
    this._root.add_child(this._adapterHeader.widget);
  }

  private _init(): void {
    // Load initial adapter state
    this._getAdapter
      .execute()
      .then((adapter) => this._renderAdapter(adapter))
      .catch((e) => global.logError?.(`[bt-desklet] getAdapter error: ${e}`));

    // Load initial device list
    this._getDevices
      .execute()
      .then((devices) => this._renderDevices(devices))
      .catch((e) => global.logError?.(`[bt-desklet] getDevices error: ${e}`));

    // Subscribe to live adapter changes
    this._unsubscribeAdapter = this._observeAdapter.observe((adapter) =>
      this._renderAdapter(adapter)
    );

    // Subscribe to live device changes
    this._unsubscribeDevices = this._observeDevices.observe((devices) =>
      this._renderDevices(devices)
    );
  }

  private _renderAdapter(adapter: Adapter): void {
    this._log.info(`renderAdapter: powered=${adapter.powered} path="${adapter.path}"`);
    this._adapterHeader.update(adapter);

    if (adapter.powered) {
      this._deviceList.show();
    } else {
      this._deviceList.hide();
    }
  }

  private _renderDevices(devices: Device[]): void {
    this._log.info(`renderDevices: rendering ${devices.length} device(s)`);
    this._deviceList.destroy_all_children();

    if (devices.length === 0) {
      const empty = new St.Label({
        text: "No paired devices",
        style_class: "bt-empty-label",
      });
      this._deviceList.add_child(empty);
      return;
    }

    for (const device of devices) {
      const rowHandle: DeviceRowHandle = buildDeviceRow(
        device,
        (path) => {
          this._connectDevice
            .execute(path)
            .catch((e) => rowHandle.showError(String(e)));
        },
        (path) => {
          this._disconnectDevice
            .execute(path)
            .catch((e) => rowHandle.showError(String(e)));
        }
      );
      this._deviceList.add_child(rowHandle.widget);
    }
  }

  onRemoved(): void {
    this._log.info("onRemoved: cleaning up subscriptions");
    this._unsubscribeDevices?.();
    this._unsubscribeAdapter?.();
  }

  get instance(): CinnamonDesklet {
    return this._desklet;
  }
}

// ── Desklet entry point ───────────────────────────────────────────────────────
// Cinnamon calls extension.module.main(meta, deskletId).
// The esbuild footer `var main = __BtDesklet.main;` exposes this as a true
// top-level module export that Cinnamon's loader can find.

export function main(
  meta: CinnamonDeskletMeta,
  deskletId: number
): CinnamonDesklet {
  const desklet = new BluetoothDesklet(meta, deskletId);

  // Patch on_desklet_removed onto the Cinnamon desklet instance
  (desklet.instance as any).on_desklet_removed = () => desklet.onRemoved();

  return desklet.instance;
}
