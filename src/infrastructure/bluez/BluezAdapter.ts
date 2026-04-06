import type { Device } from "../../domain/entities/Device";
import type { Adapter } from "../../domain/entities/Adapter";
import type { IDeviceRepository } from "../../domain/ports/IDeviceRepository";
import type { IDeviceObserver } from "../../domain/ports/IDeviceObserver";
import type { IBluetoothController } from "../../domain/ports/IBluetoothController";
import type { IAdapterRepository } from "../../domain/ports/IAdapterRepository";
import type { IAdapterObserver } from "../../domain/ports/IAdapterObserver";
import type { IAdapterController } from "../../domain/ports/IAdapterController";

// GJS runtime globals — declared in src/types/cinnamon.d.ts, resolved at runtime.
const Gio = imports.gi.Gio;
const GLib = imports.gi.GLib;

const BLUEZ_SERVICE = "org.bluez";
const DEVICE_IFACE = "org.bluez.Device1";
const ADAPTER_IFACE = "org.bluez.Adapter1";
const PROP_IFACE = "org.freedesktop.DBus.Properties";
const OBJMGR_IFACE = "org.freedesktop.DBus.ObjectManager";

type UnpackedProps = Record<string, unknown>;
type ManagedObjects = Record<string, Record<string, UnpackedProps>>;

function getManagedObjects(): Promise<ManagedObjects> {
  return new Promise((resolve, reject) => {
    Gio.DBus.system.call(
      BLUEZ_SERVICE,
      "/",
      OBJMGR_IFACE,
      "GetManagedObjects",
      null,
      new GLib.VariantType("(a{oa{sa{sv}}})"),
      Gio.DBusCallFlags.NONE,
      5000,
      null,
      (conn, result) => {
        try {
          const reply = conn.call_finish(result);
          const objects = (reply.deep_unpack() as [ManagedObjects])[0];
          resolve(objects);
        } catch (e) {
          reject(e);
        }
      }
    );
  });
}

function extractDevice(path: string, props: UnpackedProps): Device | null {
  if (!props["Paired"]) return null;
  return {
    path,
    mac: (props["Address"] as string | undefined) ?? "",
    name:
      (props["Name"] as string | undefined) ??
      (props["Address"] as string | undefined) ??
      "Unknown",
    connected: (props["Connected"] as boolean | undefined) ?? false,
    paired: true,
  };
}

function extractAdapter(path: string, props: UnpackedProps): Adapter {
  return {
    path,
    powered: (props["Powered"] as boolean | undefined) ?? false,
  };
}

/**
 * BluezAdapter — single infrastructure class implementing all 6 domain ports.
 * Single responsibility: be the BlueZ DBus gateway.
 * Consumers depend only on the specific port interface they need (ISP satisfied).
 */
export class BluezAdapter
  implements
    IDeviceRepository,
    IDeviceObserver,
    IBluetoothController,
    IAdapterRepository,
    IAdapterObserver,
    IAdapterController
{
  // ── IDeviceRepository ────────────────────────────────────────────────────

  async getDevices(): Promise<Device[]> {
    const objects = await getManagedObjects();
    const devices: Device[] = [];
    for (const [path, ifaces] of Object.entries(objects)) {
      if (DEVICE_IFACE in ifaces) {
        const device = extractDevice(path, ifaces[DEVICE_IFACE]);
        if (device) devices.push(device);
      }
    }
    return devices;
  }

  // ── IDeviceObserver ──────────────────────────────────────────────────────

  subscribe(onChange: (devices: Device[]) => void): () => void {
    const refresh = () => {
      this.getDevices()
        .then(onChange)
        .catch((e) => global.logError?.(`[bt-desklet] Device refresh error: ${e}`));
    };

    // A new device was paired
    const idAdded = Gio.DBus.system.signal_subscribe(
      BLUEZ_SERVICE, OBJMGR_IFACE, "InterfacesAdded",
      null, null, Gio.DBusSignalFlags.NONE, () => refresh()
    );

    // A device was removed
    const idRemoved = Gio.DBus.system.signal_subscribe(
      BLUEZ_SERVICE, OBJMGR_IFACE, "InterfacesRemoved",
      null, null, Gio.DBusSignalFlags.NONE, () => refresh()
    );

    // Any Device1 property changed (e.g. Connected)
    const idProps = Gio.DBus.system.signal_subscribe(
      BLUEZ_SERVICE, PROP_IFACE, "PropertiesChanged",
      null, DEVICE_IFACE, Gio.DBusSignalFlags.NONE, () => refresh()
    );

    return () => {
      Gio.DBus.system.signal_unsubscribe(idAdded);
      Gio.DBus.system.signal_unsubscribe(idRemoved);
      Gio.DBus.system.signal_unsubscribe(idProps);
    };
  }

  // ── IBluetoothController ─────────────────────────────────────────────────

  connect(devicePath: string): Promise<void> {
    return this._callDeviceMethod(devicePath, "Connect");
  }

  disconnect(devicePath: string): Promise<void> {
    return this._callDeviceMethod(devicePath, "Disconnect");
  }

  private _callDeviceMethod(path: string, method: string): Promise<void> {
    return new Promise((resolve, reject) => {
      Gio.DBus.system.call(
        BLUEZ_SERVICE, path, DEVICE_IFACE, method,
        null, null, Gio.DBusCallFlags.NONE, 15000, null,
        (conn, result) => {
          try {
            conn.call_finish(result);
            resolve();
          } catch (e) {
            reject(e);
          }
        }
      );
    });
  }

  // ── IAdapterRepository ───────────────────────────────────────────────────

  async getAdapter(): Promise<Adapter> {
    const objects = await getManagedObjects();
    for (const [path, ifaces] of Object.entries(objects)) {
      if (ADAPTER_IFACE in ifaces) {
        return extractAdapter(path, ifaces[ADAPTER_IFACE]);
      }
    }
    return { path: "", powered: false };
  }

  // ── IAdapterObserver ─────────────────────────────────────────────────────

  subscribeAdapter(onChange: (adapter: Adapter) => void): () => void {
    const refresh = () => {
      this.getAdapter()
        .then(onChange)
        .catch((e) => global.logError?.(`[bt-desklet] Adapter refresh error: ${e}`));
    };

    const id = Gio.DBus.system.signal_subscribe(
      BLUEZ_SERVICE, PROP_IFACE, "PropertiesChanged",
      null, ADAPTER_IFACE, Gio.DBusSignalFlags.NONE, () => refresh()
    );

    return () => {
      Gio.DBus.system.signal_unsubscribe(id);
    };
  }

  // ── IAdapterController ───────────────────────────────────────────────────

  async setPowered(powered: boolean): Promise<void> {
    const adapter = await this.getAdapter();
    if (!adapter.path) throw new Error("No Bluetooth adapter found");

    return new Promise((resolve, reject) => {
      Gio.DBus.system.call(
        BLUEZ_SERVICE,
        adapter.path,
        PROP_IFACE,
        "Set",
        new GLib.Variant("(ssv)", [
          ADAPTER_IFACE,
          "Powered",
          new GLib.Variant("b", powered),
        ]),
        null,
        Gio.DBusCallFlags.NONE,
        5000,
        null,
        (conn, result) => {
          try {
            conn.call_finish(result);
            resolve();
          } catch (e) {
            reject(e);
          }
        }
      );
    });
  }
}
