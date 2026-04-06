import type { IBluetoothController } from "../../domain/ports/IBluetoothController";

export class ConnectDeviceUseCase {
  constructor(private readonly controller: IBluetoothController) {}

  execute(devicePath: string): Promise<void> {
    return this.controller.connect(devicePath);
  }
}
