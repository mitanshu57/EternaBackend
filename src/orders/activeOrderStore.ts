import { Redis } from 'ioredis';
import { OrderStatus } from './types';

interface ActiveOrderState {
  status: OrderStatus;
  venue?: string;
  txHash?: string;
  finalPrice?: number;
  error?: string;
  metadata?: Record<string, unknown>;
  updatedAt: string;
}

export class ActiveOrderStore {
  constructor(private readonly redis: Redis) {}

  private key(orderId: string) {
    return `active:order:${orderId}`;
  }

  async set(orderId: string, state: ActiveOrderState) {
    await this.redis.set(this.key(orderId), JSON.stringify(state), 'EX', 60 * 15);
  }

  async get(orderId: string): Promise<ActiveOrderState | null> {
    const raw = await this.redis.get(this.key(orderId));
    return raw ? (JSON.parse(raw) as ActiveOrderState) : null;
  }

  async remove(orderId: string) {
    await this.redis.del(this.key(orderId));
  }
}
