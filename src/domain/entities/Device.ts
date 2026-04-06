export interface Device {
  /** DBus object path, e.g. /org/bluez/hci0/dev_AA_BB_CC_DD_EE_FF */
  path: string;
  /** Bluetooth MAC address, e.g. AA:BB:CC:DD:EE:FF */
  mac: string;
  /** Human-readable display name */
  name: string;
  connected: boolean;
  paired: boolean;
}
