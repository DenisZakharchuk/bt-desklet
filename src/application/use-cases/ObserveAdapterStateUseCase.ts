import type { IAdapterObserver } from "../../domain/ports/IAdapterObserver";
import type { Adapter } from "../../domain/entities/Adapter";

export class ObserveAdapterStateUseCase {
  constructor(private readonly observer: IAdapterObserver) {}

  /** Returns an unsubscribe function. */
  observe(onChange: (adapter: Adapter) => void): () => void {
    return this.observer.subscribeAdapter(onChange);
  }
}
