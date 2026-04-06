export interface IAdapterController {
  /** Power the Bluetooth adapter on or off. */
  setPowered(powered: boolean): Promise<void>;
}
