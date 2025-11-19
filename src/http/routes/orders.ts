import { FastifyInstance } from 'fastify';
import { OrderService } from '../../orders/orderService';
import { StatusGateway } from '../../orders/statusGateway';

interface OrderRouteDeps {
  orderService: OrderService;
  gateway: StatusGateway;
}

export async function registerOrderRoutes(fastify: FastifyInstance, deps: OrderRouteDeps) {
  fastify.route({
    method: 'POST',
    url: '/api/orders/execute',
    schema: {
      summary: 'Submit market order and receive status stream URL',
    },
    handler: async (request, reply) => {
      const order = await deps.orderService.executeMarketOrder(request.body);
      reply.code(202).send({
        orderId: order.id,
        streamUrl: `/api/orders/execute/${order.id}/stream`,
      });
    },
  });

  fastify.route({
    method: 'GET',
    url: '/api/orders/execute/:orderId/stream',
    websocket: true,
    handler: async (_, reply) => {
      reply.code(400).send({ message: 'Please upgrade to WebSocket' });
    },
    wsHandler: async (connection, request) => {
      const { orderId } = request.params as { orderId: string };
      deps.gateway.attach(orderId, connection);
      await deps.gateway.replay(orderId, connection);
    },
  });
}
