import { randomUUID } from 'crypto';
import { Logger } from 'pino';
import { marketOrderSchema, normalizeOrder } from './orderSchema';
import { OrderQueue } from './orderQueue';
import { OrderRepository } from './orderRepository';
import { StatusGateway } from './statusGateway';
import { MarketOrderRequest } from './types';

export class OrderService {
  constructor(
    private readonly repository: OrderRepository,
    private readonly queue: OrderQueue,
    private readonly gateway: StatusGateway,
    private readonly log: Logger,
  ) {}

  async executeMarketOrder(payload: unknown) {
    const parsed = normalizeOrder(marketOrderSchema.parse(payload));
    const order: MarketOrderRequest & { id: string } = {
      ...parsed,
      id: randomUUID(),
    };

    await this.repository.create(order);

    await this.gateway.push({
      orderId: order.id,
      status: 'pending',
      timestamp: new Date().toISOString(),
    });

    await this.queue.enqueue(order);

    this.log.info({ orderId: order.id }, 'order.enqueued');
    return order;
  }
}
