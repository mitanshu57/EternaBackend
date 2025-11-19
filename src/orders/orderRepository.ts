import { pool } from '../db/pool';
import { MarketOrderRequest, OrderEntity, OrderStatus } from './types';

export interface OrderRepository {
  create(order: MarketOrderRequest & { id: string }): Promise<OrderEntity>;
  updateStatus(orderId: string, status: OrderStatus, data?: Partial<OrderEntity>): Promise<void>;
  recordFill(orderId: string, payload: { venue: string; finalPrice: number; txHash: string }): Promise<void>;
  recordFailure(orderId: string, error: string): Promise<void>;
}

export class PostgresOrderRepository implements OrderRepository {
  async create(order: MarketOrderRequest & { id: string }): Promise<OrderEntity> {
    const { rows } = await pool.query<OrderEntity>(
      `INSERT INTO orders (id, wallet, base_mint, quote_mint, amount, side, status, slippage_bps)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       RETURNING id, wallet, base_mint as "baseMint", quote_mint as "quoteMint", amount, side, status, venue, tx_hash as "txHash", final_price as "finalPrice", error, created_at as "createdAt", updated_at as "updatedAt", slippage_bps as "slippageBps"`,
      [
        order.id,
        order.wallet,
        order.baseMint,
        order.quoteMint,
        order.amount,
        order.side,
        'pending',
        order.slippageBps ?? 50,
      ],
    );
    return rows[0];
  }

  async updateStatus(orderId: string, status: OrderStatus, data: Partial<OrderEntity> = {}) {
    await pool.query(
      `UPDATE orders SET status = $2, venue = COALESCE($3, venue), tx_hash = COALESCE($4, tx_hash), final_price = COALESCE($5, final_price), error = COALESCE($6, error), updated_at = NOW() WHERE id = $1`,
      [orderId, status, data.venue ?? null, data.txHash ?? null, data.finalPrice ?? null, data.error ?? null],
    );
  }

  async recordFill(orderId: string, payload: { venue: string; finalPrice: number; txHash: string }) {
    await pool.query(
      `UPDATE orders SET status = 'confirmed', venue = $2, final_price = $3, tx_hash = $4, updated_at = NOW() WHERE id = $1`,
      [orderId, payload.venue, payload.finalPrice, payload.txHash],
    );
  }

  async recordFailure(orderId: string, error: string) {
    await pool.query(
      `UPDATE orders SET status = 'failed', error = $2, updated_at = NOW() WHERE id = $1`,
      [orderId, error],
    );
  }
}
