import type { IDeviceObserver } from "../../domain/ports/IDeviceObserver";
import type { Device } from "../../domain/entities/Device";

export class ObserveDevicesUseCase {
  constructor(private readonly observer: IDeviceObserver) {}

  /** Returns an unsubscribe function. */
  observe(onChange: (devices: Device[]) => void): () => void {
    return this.observer.subscribe(onChange);
  }
}
