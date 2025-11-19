import { randomUUID } from 'crypto';
import { MarketOrderRequest } from '../types';
import { DexClient, DexQuote } from './types';

const BASE_PRICE = 12.5;

function jitter(amount: number) {
  const variance = amount * (Math.random() * 0.05);
  const direction = Math.random() > 0.5 ? 1 : -1;
  return amount + variance * direction;
}

export class MockDexClient implements DexClient {
  constructor(public readonly name: DexQuote['venue']) {}

  async getQuote(order: MarketOrderRequest): Promise<DexQuote> {
    const latency = 1500 + Math.random() * 800;
    await new Promise((resolve) => setTimeout(resolve, latency));

    const sideFactor = order.side === 'buy' ? 1.01 : 0.99;
    const priceBase = BASE_PRICE * sideFactor * (this.name === 'raydium' ? 1 : 0.98);
    const quote: DexQuote = {
      venue: this.name,
      price: jitter(priceBase),
      liquidity: jitter(order.amount * 3),
      latencyMs: Math.round(latency),
      updatedAt: new Date().toISOString(),
    };
    return quote;
  }

  createTxHash() {
    return randomUUID().replace(/-/g, '').slice(0, 32);
  }
}
