import { EventEmitter } from "node:events";
import type { ServerEvent } from "@scheduler/shared";

const CHANNEL = "event";

export class EventBroker {
  private readonly emitter = new EventEmitter();

  constructor() {
    this.emitter.setMaxListeners(0);
  }

  publish(event: ServerEvent): void {
    this.emitter.emit(CHANNEL, event);
  }

  subscribe(listener: (event: ServerEvent) => void): () => void {
    this.emitter.on(CHANNEL, listener);
    return () => this.emitter.off(CHANNEL, listener);
  }
}
