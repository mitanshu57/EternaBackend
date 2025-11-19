import { randomUUID } from 'crypto';
import { Logger } from 'pino';
import { delay } from '../lib/delay';
import { DexRouter } from './dex/dexRouter';
import { OrderRepository } from './orderRepository';
import { StatusGateway } from './statusGateway';
import { MarketOrderRequest, OrderStatus, StatusUpdate } from './types';

export class ExecutionEngine {
  constructor(
    private readonly router: DexRouter,
    private readonly repository: OrderRepository,
    private readonly gateway: StatusGateway,
    private readonly log: Logger,
  ) {}

  async process(order: MarketOrderRequest & { id: string }) {
    await this.transition(order.id, 'routing');
    const routed = await this.router.selectBest(order);

    await this.repository.updateStatus(order.id, 'routing', { venue: routed.route.venue });
    await this.transition(order.id, 'building', { venue: routed.route.venue });

    await delay(1000 + Math.random() * 1000);
    const txHash = randomUUID().replace(/-/g, '').slice(0, 32);
    await this.repository.updateStatus(order.id, 'submitted', { txHash, venue: routed.route.venue });
    await this.transition(order.id, 'submitted', { venue: routed.route.venue, txHash });

    await delay(1000 + Math.random() * 1000);
    const finalPrice = routed.route.price * (1 + (Math.random() - 0.5) * 0.02);
    const allowedDelta = routed.route.price * ((order.slippageBps ?? 50) / 10_000);
    const delta = Math.abs(finalPrice - routed.route.price);

    if (delta > allowedDelta) {
      throw new Error(`slippage exceeded: ${delta.toFixed(4)} > ${allowedDelta.toFixed(4)}`);
    }

    await this.repository.recordFill(order.id, {
      venue: routed.route.venue,
      finalPrice,
      txHash,
    });

    await this.transition(order.id, 'confirmed', {
      venue: routed.route.venue,
      txHash,
      finalPrice,
      metadata: { latencyMs: routed.route.latencyMs },
    });

    await this.gateway.teardown(order.id);
    this.log.info({ orderId: order.id, txHash }, 'order.confirmed');
  }

  async handleFailure(orderId: string, error: Error) {
    await this.repository.recordFailure(orderId, error.message);
    await this.transition(orderId, 'failed', { error: error.message });
    await this.gateway.teardown(orderId);
  }

  private async transition(orderId: string, status: OrderStatus, extras: Partial<StatusUpdate> = {}) {
    const update: StatusUpdate = {
      orderId,
      status,
      timestamp: new Date().toISOString(),
      venue: extras.venue,
      txHash: extras.txHash,
      finalPrice: extras.finalPrice,
      error: extras.error,
      metadata: extras.metadata,
    };

    await this.gateway.push(update);
  }
}
