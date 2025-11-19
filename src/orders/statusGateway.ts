import type { SocketStream } from '@fastify/websocket';
import { ActiveOrderStore } from './activeOrderStore';
import { StatusUpdate } from './types';

export class StatusGateway {
  private streams = new Map<string, Set<SocketStream>>();

  constructor(private readonly activeStore: ActiveOrderStore) {}

  attach(orderId: string, stream: SocketStream) {
    if (!this.streams.has(orderId)) {
      this.streams.set(orderId, new Set());
    }
    this.streams.get(orderId)!.add(stream);

    stream.socket.on('close', () => {
      this.streams.get(orderId)?.delete(stream);
    });
  }

  async replay(orderId: string, stream: SocketStream) {
    const snapshot = await this.activeStore.get(orderId);
    if (snapshot) {
      stream.socket.send(JSON.stringify({ orderId, ...snapshot } satisfies StatusUpdate));
    }
  }

  async push(update: StatusUpdate) {
    await this.activeStore.set(update.orderId, {
      status: update.status,
      venue: update.venue,
      txHash: update.txHash,
      finalPrice: update.finalPrice,
      error: update.error,
      metadata: update.metadata,
      updatedAt: update.timestamp,
    });

    const listeners = this.streams.get(update.orderId);
    if (!listeners) return;

    for (const stream of listeners) {
      const isOpen = stream.socket.readyState === (stream.socket as any).OPEN || stream.socket.readyState === 1;
      if (isOpen) {
        stream.socket.send(JSON.stringify(update));
      }
    }
  }

  async teardown(orderId: string) {
    await this.activeStore.remove(orderId);
    this.streams.delete(orderId);
  }
}
