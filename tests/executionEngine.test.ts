import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ExecutionEngine } from '../src/orders/executionEngine';
import { DexRouter } from '../src/orders/dex/dexRouter';
import { OrderRepository } from '../src/orders/orderRepository';
import { MarketOrderRequest } from '../src/orders/types';

vi.mock('../src/lib/delay', () => ({
  delay: () => Promise.resolve(),
}));

class FakeRepository implements OrderRepository {
  public statuses: { id: string; status: string }[] = [];
  async create() {
    throw new Error('not implemented');
  }
  async updateStatus(orderId: string, status: any) {
    this.statuses.push({ id: orderId, status });
  }
  async recordFill() {
    return;
  }
  async recordFailure() {
    return;
  }
}

class FakeGateway {
  public updates: string[] = [];
  async push(update: any) {
    this.updates.push(update.status);
  }
  async teardown() {
    return;
  }
}

class FakeRouter extends DexRouter {
  constructor(private readonly price: number) {
    super(
      { name: 'raydium', getQuote: async () => ({ price, venue: 'raydium', liquidity: 100, latencyMs: 10, updatedAt: '' }) } as any,
      { name: 'meteora', getQuote: async () => ({ price: price + 1, venue: 'meteora', liquidity: 100, latencyMs: 10, updatedAt: '' }) } as any,
      { info: () => null } as any,
    );
  }
}

describe('ExecutionEngine', () => {
  const order: MarketOrderRequest & { id: string } = {
    id: 'order-1',
    wallet: 'wallet',
    baseMint: 'base',
    quoteMint: 'quote',
    amount: 10,
    side: 'buy',
    slippageBps: 50,
  };

  let repository: FakeRepository;
  let gateway: FakeGateway;
  let router: FakeRouter;
  let engine: ExecutionEngine;

  beforeEach(() => {
    repository = new FakeRepository();
    gateway = new FakeGateway() as any;
    router = new FakeRouter(10);
    engine = new ExecutionEngine(router, repository, gateway, console as any);
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
  });

  it('emits routing lifecycle events', async () => {
    await engine.process(order);
    expect(gateway.updates).toEqual(['routing', 'building', 'submitted', 'confirmed']);
  });

  it('fails when slippage breached', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(1);
    await expect(engine.process(order)).rejects.toThrow(/slippage/);
  });
});
