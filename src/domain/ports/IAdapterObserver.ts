import type { Adapter } from "../entities/Adapter";

/** Returns an unsubscribe function that cleans up the underlying signal. */
export interface IAdapterObserver {
  subscribeAdapter(onChange: (adapter: Adapter) => void): () => void;
}
