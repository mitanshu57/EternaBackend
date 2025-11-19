import { z } from 'zod';
import { MarketOrderRequest, OrderSide } from './types';

export const marketOrderSchema = z.object({
  wallet: z.string().min(32),
  baseMint: z.string().min(32),
  quoteMint: z.string().min(32),
  amount: z.number().positive(),
  side: z.custom<OrderSide>((val) => val === 'buy' || val === 'sell', {
    message: 'side must be buy or sell',
  }),
  slippageBps: z.number().min(5).max(500).default(50),
});

export type MarketOrderInput = z.infer<typeof marketOrderSchema>;

export function normalizeOrder(input: MarketOrderInput): MarketOrderRequest {
  return {
    ...input,
  };
}
