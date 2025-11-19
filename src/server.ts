import Fastify from 'fastify';
import websocketPlugin from '@fastify/websocket';
import cors from '@fastify/cors';
import { env } from './config/env';
import { logger } from './logger';
import { createRedisClient } from './redis/client';
import { ActiveOrderStore } from './orders/activeOrderStore';
import { StatusGateway } from './orders/statusGateway';
import { PostgresOrderRepository } from './orders/orderRepository';
import { MockDexClient } from './orders/dex/mockDexClient';
import { DexRouter } from './orders/dex/dexRouter';
import { ExecutionEngine } from './orders/executionEngine';
import { OrderQueue } from './orders/orderQueue';
import { OrderService } from './orders/orderService';
import { registerOrderRoutes } from './http/routes/orders';
import { pool } from './db/pool';

export async function buildServer() {
  const fastify = Fastify({ logger: false, loggerInstance: logger });
  await fastify.register(websocketPlugin);
  await fastify.register(cors, { origin: true });

  const redis = createRedisClient();
  const activeStore = new ActiveOrderStore(redis);
  const gateway = new StatusGateway(activeStore);
  const repository = new PostgresOrderRepository();
  const raydium = new MockDexClient('raydium');
  const meteora = new MockDexClient('meteora');
  const router = new DexRouter(raydium, meteora, logger);
  const engine = new ExecutionEngine(router, repository, gateway, logger);
  const queue = new OrderQueue(redis, engine, logger);
  const orderService = new OrderService(repository, queue, gateway, logger);

  await registerOrderRoutes(fastify, { orderService, gateway });

  fastify.addHook('onClose', async () => {
    await queue.close();
    redis.disconnect();
    await pool.end();
  });

  return fastify;
}

export async function start() {
  const server = await buildServer();
  await server.listen({ port: env.PORT, host: '0.0.0.0' });
}
