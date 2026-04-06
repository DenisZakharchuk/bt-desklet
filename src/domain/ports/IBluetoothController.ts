export interface IBluetoothController {
  /** Connect to a paired device by its DBus object path. */
  connect(devicePath: string): Promise<void>;
  /** Disconnect from a connected device by its DBus object path. */
  disconnect(devicePath: string): Promise<void>;
}
