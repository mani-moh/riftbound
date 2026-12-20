import type { GameEventMap } from '../types/omni';

export type GameEventKey = keyof GameEventMap;
export type GameEventHandler<K extends GameEventKey> = (payload: GameEventMap[K]) => void;

export interface EventLogRecord<K extends GameEventKey = GameEventKey> {
  seq: number;
  type: K;
  payload: GameEventMap[K];
  ts: number;
}

const RING_CAPACITY = 40;

class TypedEventBus {
  private listeners = new Map<GameEventKey, Set<(payload: unknown) => void>>();
  private ringBuffer: Array<EventLogRecord | undefined> = new Array(RING_CAPACITY);
  private writeIdx = 0;
  private totalEmitted = 0;
  private seq = 0;

  /** Subscribe to an event. Returns an unsubscribe cleanup callback. */
  on<K extends GameEventKey>(type: K, handler: GameEventHandler<K>): () => void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    const wrapped = handler as (payload: unknown) => void;
    set.add(wrapped);
    return () => {
      this.off(type, handler);
    };
  }

  /** Subscribe to an event for a single invocation. */
  once<K extends GameEventKey>(type: K, handler: GameEventHandler<K>): () => void {
    const off = this.on(type, (payload) => {
      off();
      handler(payload);
    });
    return off;
  }

  /** Remove a specific subscriber handler. */
  off<K extends GameEventKey>(type: K, handler: GameEventHandler<K>): void {
    const set = this.listeners.get(type);
    if (!set) return;
    set.delete(handler as (payload: unknown) => void);
    if (set.size === 0) this.listeners.delete(type);
  }

  /** Emit a strongly typed payload with isolated try/catch per handler and ring-buffer logging. */
  emit<K extends GameEventKey>(type: K, payload: GameEventMap[K]): void {
    const rec: EventLogRecord<K> = {
      seq: ++this.seq,
      type,
      payload,
      ts: Date.now(),
    };
    this.ringBuffer[this.writeIdx] = rec;
    this.writeIdx = (this.writeIdx + 1) % RING_CAPACITY;
    this.totalEmitted += 1;

    const set = this.listeners.get(type);
    if (!set || set.size === 0) return;

    // Copy snapshot so once() unsubscriptions never skip adjacent handlers.
    const handlers = Array.from(set);
    for (let i = 0; i < handlers.length; i++) {
      try {
        handlers[i](payload);
      } catch (err) {
        if (typeof console !== 'undefined' && console.warn) {
          console.warn(`[eventBus] handler error on "${type}"`, err);
        }
      }
    }
  }

  /** Clear listeners for a single event type, or all listeners if omitted. */
  clear(type?: GameEventKey): void {
    if (type) this.listeners.delete(type);
    else this.listeners.clear();
  }

  /** Return recent events from the 40-entry circular buffer in chronological order. */
  getRecentEvents(limit = RING_CAPACITY): EventLogRecord[] {
    const count = Math.min(Math.max(0, limit), this.totalEmitted, RING_CAPACITY);
    const out: EventLogRecord[] = [];
    for (let i = count; i > 0; i--) {
      const idx = (this.writeIdx - i + RING_CAPACITY) % RING_CAPACITY;
      const item = this.ringBuffer[idx];
      if (item) out.push(item);
    }
    return out;
  }

  /** Inspect active subscriber count for diagnostics/tests. */
  getSubscriberCount(type?: GameEventKey): number {
    if (type) return this.listeners.get(type)?.size ?? 0;
    let total = 0;
    this.listeners.forEach((set) => {
      total += set.size;
    });
    return total;
  }
}

export const eventBus = new TypedEventBus();
