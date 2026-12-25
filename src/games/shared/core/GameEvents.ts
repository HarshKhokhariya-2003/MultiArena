/** Tiny typed event emitter. Listener lists are copied on emit only when mutated mid-dispatch. */
export class Emitter<Events extends Record<string, unknown>> {
  private listeners: { [K in keyof Events]?: Array<(payload: Events[K]) => void> } = {};

  on<K extends keyof Events>(type: K, fn: (payload: Events[K]) => void): () => void {
    const list = (this.listeners[type] ??= []);
    list.push(fn);
    return () => this.off(type, fn);
  }

  off<K extends keyof Events>(type: K, fn: (payload: Events[K]) => void): void {
    const list = this.listeners[type];
    if (!list) return;
    const i = list.indexOf(fn);
    if (i >= 0) this.listeners[type] = list.filter((_, idx) => idx !== i);
  }

  emit<K extends keyof Events>(type: K, payload: Events[K]): void {
    const list = this.listeners[type];
    if (!list) return;
    for (const fn of list) fn(payload);
  }

  clear(): void {
    this.listeners = {};
  }
}
