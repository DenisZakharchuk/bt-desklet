import type { IAdapterRepository } from "../../domain/ports/IAdapterRepository";
import type { Adapter } from "../../domain/entities/Adapter";

export class GetAdapterStateUseCase {
  constructor(private readonly repo: IAdapterRepository) {}

  execute(): Promise<Adapter> {
    return this.repo.getAdapter();
  }
}
