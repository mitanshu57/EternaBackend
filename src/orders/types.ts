export type OrderSide = 'buy' | 'sell';

export type OrderStatus =
  | 'pending'
  | 'routing'
  | 'building'
  | 'submitted'
  | 'confirmed'
  | 'failed';

export interface MarketOrderRequest {
  wallet: string;
  baseMint: string;
  quoteMint: string;
  amount: number;
  side: OrderSide;
  slippageBps?: number;
}

export interface OrderEntity extends MarketOrderRequest {
  id: string;
  status: OrderStatus;
  venue?: string;
  txHash?: string;
  finalPrice?: number;
  error?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface StatusUpdate {
  orderId: string;
  status: OrderStatus;
  venue?: string;
  txHash?: string;
  finalPrice?: number;
  error?: string;
  metadata?: Record<string, unknown>;
  timestamp: string;
}
