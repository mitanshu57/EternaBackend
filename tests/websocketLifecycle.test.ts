import { describe, expect, it, vi } from 'vitest';
import RedisMock from 'ioredis-mock';
import type { SocketStream } from '@fastify/websocket';
import { ActiveOrderStore } from '../src/orders/activeOrderStore';
import { StatusGateway } from '../src/orders/statusGateway';

const redis = new (RedisMock as any)();

function createStream() {
  const send = vi.fn();
  const socket = {
    readyState: 1,
    send,
    on: vi.fn(),
  } as any;
  const stream = { socket } as SocketStream;
  return { stream, send };
}

describe('StatusGateway WebSocket lifecycle', () => {
  it('replays last snapshot and streams new updates', async () => {
    const gateway = new StatusGateway(new ActiveOrderStore(redis));
    const orderId = 'ws-order';

    await gateway.push({ orderId, status: 'routing', timestamp: new Date().toISOString() });

    const { stream, send } = createStream();
    gateway.attach(orderId, stream);
    await gateway.replay(orderId, stream);

    expect(send).toHaveBeenCalledTimes(1);
    expect(JSON.parse(send.mock.calls[0][0]).status).toBe('routing');

    await gateway.push({ orderId, status: 'building', timestamp: new Date().toISOString() });
    await gateway.push({ orderId, status: 'submitted', timestamp: new Date().toISOString() });

    expect(send).toHaveBeenCalledTimes(3);
    const statuses = send.mock.calls.map(([payload]: [string]) => JSON.parse(payload).status);
    expect(statuses).toEqual(['routing', 'building', 'submitted']);
  });
});
