import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OrderQueue } from '../src/orders/orderQueue';

const addMock = vi.fn();
const workerClose = vi.fn();
const queueClose = vi.fn();
let handler: any;
let failedHandler: any;

vi.mock('bullmq', () => {
  class QueueMock {
    constructor() {}
    add = addMock;
    close = queueClose;
  }
  class WorkerMock {
    constructor(_name: string, jobHandler: any) {
      handler = jobHandler;
    }
    on(_event: string, cb: any) {
      failedHandler = cb;
    }
    close = workerClose;
  }
  return { Queue: QueueMock, Worker: WorkerMock };
});

describe('OrderQueue', () => {
  const redisStub = {} as any;
  const engine = {
    process: vi.fn(),
    handleFailure: vi.fn(),
  } as any;
  const logger = { info: vi.fn(), error: vi.fn() } as any;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('enqueues order jobs', async () => {
    const queue = new OrderQueue(redisStub, engine, logger);
    await queue.enqueue({ id: '1' } as any);
    expect(addMock).toHaveBeenCalledWith('order-exec', { order: { id: '1' } });
  });

  it('processes jobs via engine', async () => {
    const queue = new OrderQueue(redisStub, engine, logger);
    const job = { id: 'job', data: { order: { id: '1' } } } as any;
    await handler(job);
    expect(engine.process).toHaveBeenCalledWith(job.data.order);
  });

  it('invokes failure handler', async () => {
    const queue = new OrderQueue(redisStub, engine, logger);
    const job = { data: { order: { id: '1' } } } as any;
    await failedHandler(job, new Error('boom'));
    expect(engine.handleFailure).toHaveBeenCalledWith('1', expect.any(Error));
    await queue.close();
    expect(workerClose).toHaveBeenCalled();
    expect(queueClose).toHaveBeenCalled();
  });
});
