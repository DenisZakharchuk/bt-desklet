import type { Device } from "../entities/Device";

/** Returns an unsubscribe function that cleans up the underlying signal. */
export interface IDeviceObserver {
  subscribe(onChange: (devices: Device[]) => void): () => void;
}
