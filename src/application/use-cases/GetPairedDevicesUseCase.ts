import type { IDeviceRepository } from "../../domain/ports/IDeviceRepository";
import type { Device } from "../../domain/entities/Device";

export class GetPairedDevicesUseCase {
  constructor(private readonly repo: IDeviceRepository) {}

  execute(): Promise<Device[]> {
    return this.repo.getDevices();
  }
}
