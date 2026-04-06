export interface Adapter {
  /** DBus object path, e.g. /org/bluez/hci0 */
  path: string;
  powered: boolean;
}
