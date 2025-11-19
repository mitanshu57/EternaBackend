import { Logger } from 'pino';
import { MarketOrderRequest } from '../types';
import { DexClient, DexQuote, RoutedOrder, isBetterQuote } from './types';

export class DexRouter {
  constructor(
    private readonly raydium: DexClient,
    private readonly meteora: DexClient,
    private readonly log: Logger,
  ) {}

  async getQuotes(order: MarketOrderRequest): Promise<DexQuote[]> {
    const [raydiumQuote, meteoraQuote] = await Promise.all([
      this.raydium.getQuote(order),
      this.meteora.getQuote(order),
    ]);
    return [raydiumQuote, meteoraQuote];
  }

  async selectBest(order: MarketOrderRequest): Promise<RoutedOrder> {
    const quotes = await this.getQuotes(order);
    const [first, second] = quotes;
    const best = isBetterQuote(order.side, first, second) ? first : second;

    this.log.info(
      {
        orderId: (order as { id?: string }).id,
        quotes,
        selected: best.venue,
      },
      'dex.router.selected',
    );

    return { order, route: best };
  }
}
