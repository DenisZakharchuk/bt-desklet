import type { IAdapterController } from "../../domain/ports/IAdapterController";

export class SetAdapterPowerUseCase {
  constructor(private readonly controller: IAdapterController) {}

  execute(powered: boolean): Promise<void> {
    return this.controller.setPowered(powered);
  }
}
