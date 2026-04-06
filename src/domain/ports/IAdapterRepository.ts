import type { Adapter } from "../entities/Adapter";

export interface IAdapterRepository {
  getAdapter(): Promise<Adapter>;
}
