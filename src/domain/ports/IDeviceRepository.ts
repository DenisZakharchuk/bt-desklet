import type { Device } from "../entities/Device";

export interface IDeviceRepository {
  getDevices(): Promise<Device[]>;
}
