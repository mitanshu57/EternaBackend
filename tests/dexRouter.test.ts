import { describe, expect, it } from 'vitest';
import { DexRouter } from '../src/orders/dex/dexRouter';
import { isBetterQuote, DexClient, DexQuote } from '../src/orders/dex/types';
import { MarketOrderRequest } from '../src/orders/types';

class StaticDexClient implements DexClient {
  constructor(public readonly name: DexQuote['venue'], private readonly quote: Partial<DexQuote>) {}

  async getQuote(order: MarketOrderRequest): Promise<DexQuote> {
    return {
      venue: this.name,
      price: this.quote.price ?? 10,
      liquidity: this.quote.liquidity ?? order.amount,
      latencyMs: 10,
      updatedAt: new Date().toISOString(),
    };
  }
}

const order: MarketOrderRequest = {
  wallet: 'wallet',
  baseMint: 'base',
  quoteMint: 'quote',
  amount: 10,
  side: 'buy',
  slippageBps: 50,
};

describe('isBetterQuote', () => {
  it('prefers lower price for buy orders', () => {
    const ray = { venue: 'raydium', price: 10, liquidity: 100, latencyMs: 10, updatedAt: '' } as DexQuote;
    const met = { venue: 'meteora', price: 12, liquidity: 100, latencyMs: 10, updatedAt: '' } as DexQuote;
    expect(isBetterQuote('buy', ray, met)).toBe(true);
  });

  it('prefers higher price for sell orders', () => {
    const ray = { venue: 'raydium', price: 10, liquidity: 100, latencyMs: 10, updatedAt: '' } as DexQuote;
    const met = { venue: 'meteora', price: 12, liquidity: 100, latencyMs: 10, updatedAt: '' } as DexQuote;
    expect(isBetterQuote('sell', ray, met)).toBe(false);
  });

  it('uses liquidity as tiebreaker', () => {
    const ray = { venue: 'raydium', price: 10, liquidity: 50, latencyMs: 10, updatedAt: '' } as DexQuote;
    const met = { venue: 'meteora', price: 10, liquidity: 100, latencyMs: 10, updatedAt: '' } as DexQuote;
    expect(isBetterQuote('buy', ray, met)).toBe(false);
  });
});

describe('DexRouter', () => {
  const logger = {
    info: () => null,
  } as any;

  it('selects Raydium when cheaper for buy order', async () => {
    const router = new DexRouter(
      new StaticDexClient('raydium', { price: 9 }),
      new StaticDexClient('meteora', { price: 11 }),
      logger,
    );
    const routed = await router.selectBest(order);
    expect(routed.route.venue).toBe('raydium');
  });

  it('selects Meteora when better for sell order', async () => {
    const router = new DexRouter(
      new StaticDexClient('raydium', { price: 9 }),
      new StaticDexClient('meteora', { price: 11 }),
      logger,
    );
    const routed = await router.selectBest({ ...order, side: 'sell' });
    expect(routed.route.venue).toBe('meteora');
  });
});
