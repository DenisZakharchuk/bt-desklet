import type { IBluetoothController } from "../../domain/ports/IBluetoothController";

export class DisconnectDeviceUseCase {
  constructor(private readonly controller: IBluetoothController) {}

  execute(devicePath: string): Promise<void> {
    return this.controller.disconnect(devicePath);
  }
}
