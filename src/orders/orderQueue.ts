import { Queue, Worker, JobsOptions } from 'bullmq';
import type { Redis } from 'ioredis';
import { Logger } from 'pino';
import { env } from '../config/env';
import { ExecutionEngine } from './executionEngine';
import { MarketOrderRequest } from './types';

interface OrderJobData {
  order: MarketOrderRequest & { id: string };
}

export class OrderQueue {
  private readonly queue: Queue<OrderJobData>;
  private readonly worker: Worker<OrderJobData>;

  constructor(
    redis: Redis,
    private readonly engine: ExecutionEngine,
    private readonly log: Logger,
  ) {
    this.queue = new Queue<OrderJobData>(env.QUEUE_NAME, {
      connection: redis,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
        removeOnComplete: 50,
        removeOnFail: 500,
        limiter: {
          max: 100,
          duration: 60_000,
        },
      } satisfies JobsOptions,
    });

    this.worker = new Worker<OrderJobData>(
      env.QUEUE_NAME,
      async (job) => {
        this.log.info({ jobId: job.id, orderId: job.data.order.id }, 'order.job.started');
        await this.engine.process(job.data.order);
        this.log.info({ jobId: job.id, orderId: job.data.order.id }, 'order.job.finished');
      },
      {
        connection: redis,
        concurrency: 10,
      },
    );

    this.worker.on('failed', async (job, error) => {
      if (!job) return;
      this.log.error({ orderId: job.data.order.id, err: error }, 'order.job.failed');
      await this.engine.handleFailure(job.data.order.id, error as Error);
    });
  }

  async enqueue(order: MarketOrderRequest & { id: string }) {
    await this.queue.add('order-exec', { order });
  }

  async close() {
    await Promise.all([this.worker.close(), this.queue.close()]);
  }
}
