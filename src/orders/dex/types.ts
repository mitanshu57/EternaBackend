import { MarketOrderRequest, OrderSide } from '../types';

export interface DexQuote {
  venue: 'raydium' | 'meteora';
  price: number;
  liquidity: number;
  latencyMs: number;
  updatedAt: string;
}

export interface DexClient {
  name: DexQuote['venue'];
  getQuote(order: MarketOrderRequest): Promise<DexQuote>;
}

export interface RoutedOrder {
  route: DexQuote;
  order: MarketOrderRequest;
}

export function isBetterQuote(side: OrderSide, a: DexQuote, b: DexQuote) {
  if (side === 'buy') {
    if (a.price === b.price) {
      return a.liquidity >= b.liquidity;
    }
    return a.price < b.price;
  }

  if (a.price === b.price) {
    return a.liquidity >= b.liquidity;
  }

  return a.price > b.price;
}
