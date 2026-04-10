import type { Device } from "../../domain/entities/Device";
import type { Adapter } from "../../domain/entities/Adapter";
import type { IDeviceRepository } from "../../domain/ports/IDeviceRepository";
import type { IDeviceObserver } from "../../domain/ports/IDeviceObserver";
import type { IBluetoothController } from "../../domain/ports/IBluetoothController";
import type { IAdapterRepository } from "../../domain/ports/IAdapterRepository";
import type { IAdapterObserver } from "../../domain/ports/IAdapterObserver";
import type { IAdapterController } from "../../domain/ports/IAdapterController";
import type { ILogger } from "../logging/ILogger";

// GJS runtime globals — declared in src/types/cinnamon.d.ts, resolved at runtime.
const Gio = imports.gi.Gio;
const GLib = imports.gi.GLib;

const BLUEZ_SERVICE = "org.bluez";
const DEVICE_IFACE  = "org.bluez.Device1";
const ADAPTER_IFACE = "org.bluez.Adapter1";
const PROP_IFACE    = "org.freedesktop.DBus.Properties";
const OBJMGR_IFACE  = "org.freedesktop.DBus.ObjectManager";

type UnpackedProps  = Record<string, unknown>;
type ManagedObjects = Record<string, Record<string, UnpackedProps>>;

/**
 * Safely unpack a single property value that may still be a GLib.Variant
 * after deep_unpack() — GJS 1.72 does not always recursively unpack 'v' types
 * within nested dicts. Calling .unpack() extracts the underlying JS value.
 */
function unpackProp(val: unknown): unknown {
  if (val != null && typeof val === "object" && "unpack" in (val as object)) {
    return (val as GLibVariant).unpack();
  }
  return val;
}

function getManagedObjects(): Promise<ManagedObjects> {
  return new Promise((resolve, reject) => {
    Gio.DBus.system.call(
      BLUEZ_SERVICE, "/", OBJMGR_IFACE, "GetManagedObjects",
      null,
      null, // null avoids passing a GLib.VariantType boxed object, which causes
            // "Wrong type GObject_Boxed" errors in GJS 1.72.
      Gio.DBusCallFlags.NONE,
      5000,
      null,
      (conn, result) => {
        try {
          const reply = conn.call_finish(result);
          // reply is a tuple (a{oa{sa{sv}}}); extract the first element.
          const objects = reply.get_child_value(0).deep_unpack() as ManagedObjects;
          resolve(objects);
        } catch (e) {
          reject(e);
        }
      }
    );
  });
}

function extractDevice(path: string, props: UnpackedProps): Device | null {
  if (!unpackProp(props["Paired"])) return null;
  const mac = String(unpackProp(props["Address"]) ?? "");
  return {
    path,
    mac,
    name:      String(unpackProp(props["Name"]) ?? (mac || "Unknown")),
    connected: Boolean(unpackProp(props["Connected"]) ?? false),
    paired:    true,
  };
}

function extractAdapter(path: string, props: UnpackedProps): Adapter {
  return {
    path,
    powered: Boolean(unpackProp(props["Powered"]) ?? false),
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
  constructor(private readonly _log: ILogger) {}

  // ── IDeviceRepository ────────────────────────────────────────────────────

  async getDevices(): Promise<Device[]> {
    this._log.debug("getDevices: calling GetManagedObjects");
    const objects = await getManagedObjects();
    const devices: Device[] = [];
    for (const [path, ifaces] of Object.entries(objects)) {
      if (DEVICE_IFACE in ifaces) {
        const device = extractDevice(path, ifaces[DEVICE_IFACE]);
        if (device) {
          devices.push(device);
          this._log.debug(
            `getDevices: found device "${device.name}" (${device.mac}) connected=${device.connected}`
          );
        }
      }
    }
    this._log.info(`getDevices: ${devices.length} paired device(s)`);
    return devices;
  }

  // ── IDeviceObserver ──────────────────────────────────────────────────────

  subscribe(onChange: (devices: Device[]) => void): () => void {
    this._log.debug("subscribe: registering device DBus signals");

    const refresh = () => {
      this._log.debug("subscribe: device signal received, refreshing device list");
      this.getDevices()
        .then(onChange)
        .catch((e) => this._log.error("subscribe: device refresh failed", e));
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

    this._log.info(
      `subscribe: device signals registered (ids: ${idAdded}, ${idRemoved}, ${idProps})`
    );

    return () => {
      this._log.debug("subscribe: unsubscribing device signals");
      Gio.DBus.system.signal_unsubscribe(idAdded);
      Gio.DBus.system.signal_unsubscribe(idRemoved);
      Gio.DBus.system.signal_unsubscribe(idProps);
    };
  }

  // ── IBluetoothController ─────────────────────────────────────────────────

  connect(devicePath: string): Promise<void> {
    this._log.info(`connect: "${devicePath}"`);
    return this._callDeviceMethod(devicePath, "Connect");
  }

  disconnect(devicePath: string): Promise<void> {
    this._log.info(`disconnect: "${devicePath}"`);
    return this._callDeviceMethod(devicePath, "Disconnect");
  }

  private _callDeviceMethod(path: string, method: string): Promise<void> {
    this._log.debug(`_callDeviceMethod: ${method} → ${path}`);
    return new Promise((resolve, reject) => {
      Gio.DBus.system.call(
        BLUEZ_SERVICE, path, DEVICE_IFACE, method,
        null, null, Gio.DBusCallFlags.NONE, 15000, null,
        (conn, result) => {
          try {
            conn.call_finish(result);
            this._log.debug(`_callDeviceMethod: ${method} succeeded for ${path}`);
            resolve();
          } catch (e) {
            this._log.error(`_callDeviceMethod: ${method} failed for ${path}`, e);
            reject(e);
          }
        }
      );
    });
  }

  // ── IAdapterRepository ───────────────────────────────────────────────────

  async getAdapter(): Promise<Adapter> {
    this._log.debug("getAdapter: calling GetManagedObjects");
    const objects = await getManagedObjects();
    for (const [path, ifaces] of Object.entries(objects)) {
      if (ADAPTER_IFACE in ifaces) {
        const adapter = extractAdapter(path, ifaces[ADAPTER_IFACE]);
        this._log.info(`getAdapter: found adapter at "${path}" powered=${adapter.powered}`);
        return adapter;
      }
    }
    this._log.warn("getAdapter: no Bluetooth adapter found — returning default (off)");
    return { path: "", powered: false };
  }

  // ── IAdapterObserver ─────────────────────────────────────────────────────

  subscribeAdapter(onChange: (adapter: Adapter) => void): () => void {
    this._log.debug("subscribeAdapter: registering adapter PropertiesChanged signal");

    const refresh = () => {
      this._log.debug("subscribeAdapter: adapter signal received, refreshing state");
      this.getAdapter()
        .then(onChange)
        .catch((e) => this._log.error("subscribeAdapter: adapter refresh failed", e));
    };

    const id = Gio.DBus.system.signal_subscribe(
      BLUEZ_SERVICE, PROP_IFACE, "PropertiesChanged",
      null, ADAPTER_IFACE, Gio.DBusSignalFlags.NONE, () => refresh()
    );

    this._log.info(`subscribeAdapter: adapter signal registered (id: ${id})`);

    return () => {
      this._log.debug(`subscribeAdapter: unsubscribing adapter signal (id: ${id})`);
      Gio.DBus.system.signal_unsubscribe(id);
    };
  }

  // ── IAdapterController ───────────────────────────────────────────────────

  /**
   * Clears any rfkill soft-block on the bluetooth subsystem.
   * Resolves only after the rfkill process has exited — no arbitrary delays.
   * Gracefully resolves (does not reject) if rfkill is unavailable so the
   * DBus Powered write is still attempted.
   */
  private _rfkillUnblock(): Promise<void> {
    this._log.debug("setPowered: running rfkill unblock bluetooth");
    return new Promise((resolve) => {
      let proc: GioSubprocess;
      try {
        proc = new Gio.Subprocess(["rfkill", "unblock", "bluetooth"], Gio.SubprocessFlags.NONE);
      } catch (e) {
        this._log.warn(`setPowered: rfkill unavailable, skipping unblock: ${e}`);
        resolve();
        return;
      }
      proc.wait_async(null, (p, result) => {
        try {
          p.wait_finish(result);
          this._log.debug("setPowered: rfkill unblock completed");
        } catch (e) {
          // Don't reject — let the DBus write attempt proceed regardless
          this._log.warn(`setPowered: rfkill unblock did not exit cleanly: ${e}`);
        }
        resolve();
      });
    });
  }

  async setPowered(powered: boolean): Promise<void> {
    this._log.info(`setPowered: ${powered}`);
    const adapter = await this.getAdapter();
    if (!adapter.path) throw new Error("No Bluetooth adapter found");

    // When an external manager (e.g. Mint's Bluetooth applet) turns off the
    // adapter it also sets an rfkill soft-block. A direct DBus Powered=true
    // write then fails with "org.bluez.Error.Failed: Failed".
    // Unblocking via rfkill first clears the soft-block so BlueZ can proceed.
    // We use Gio.Subprocess + wait_async so we only proceed after rfkill exits —
    // no arbitrary timeout guesswork.
    if (powered) {
      await this._rfkillUnblock();
    }

    this._log.debug(`setPowered: writing Powered=${powered} to "${adapter.path}"`);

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
            this._log.debug(`setPowered: write succeeded (powered=${powered})`);
            resolve();
          } catch (e) {
            this._log.error(`setPowered: write failed (powered=${powered})`, e);
            reject(e);
          }
        }
      );
    });
  }
}
