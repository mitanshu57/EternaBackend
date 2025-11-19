# Eterna Order Execution Engine

Backend Task 2 implementation featuring a market order execution engine with deterministic lifecycle events, DEX routing, and WebSocket streaming.

## Why Market Orders?
Market orders emphasize the throughput and routing mechanics that this exercise highlights. They execute immediately, so the engine can focus on deterministic status updates, queueing, and slippage controls without introducing external triggers.

### Extending to Limit & Sniper Orders
Limit orders can re-use the same queue/worker path, but enqueue only when a price watcher (Raydium/Meteora quote poller) signals that the target price is available. Sniper orders piggy-back on the same execution engine, except their trigger source is a launch detector (new pool webhooks or slot subscriptions) that hands the order into the existing queue once the new token pair is live.

## Architecture Overview
- **Fastify + WebSocket** (`/api/orders/execute` & `/api/orders/execute/:id/stream`) for dual HTTP+WS handling.
- **BullMQ queue + Redis** for concurrency control (10 workers), rate limiting (≤100 orders/min), and exponential retries (max 3 attempts).
- **Mock DEX router** queries Raydium & Meteora simulators with realistic latency to pick the best venue based on side, price, and liquidity tiebreakers.
- **Execution engine** emits the lifecycle (`pending → routing → building → submitted → confirmed/failed`), enforces slippage protection, and records fills/failures in Postgres.
- **Active order cache** (Redis) stores the latest status for instant WebSocket replay when clients reconnect.

## Getting Started
1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Environment**
   - Copy `.env.example` → `.env` and update `POSTGRES_URL`, `REDIS_URL`, etc.
3. **Database**
   ```bash
   psql "$POSTGRES_URL" -f db/migrations/001_init.sql
   ```
4. **Redis** – start a local instance (e.g., `docker run -p 6379:6379 redis:7`).
5. **Run the server**
   ```bash
   npm run dev
   ```
   The API listens on `http://localhost:4000` by default.

## API Flow
1. `POST /api/orders/execute` with market order payload → returns `{ orderId, streamUrl }`.
2. Open a WebSocket to `streamUrl` for live status events (snapshot replay + streaming updates).
3. Final payload includes `confirmed` status with `txHash` and `finalPrice`, or `failed` with the error reason.

A Postman collection lives at `docs/postman_collection.json` for quick experimentation.

## Testing
```bash
npm test
```
The suite (11 tests) covers router selection, queue behaviour (enqueue + failure path), execution engine lifecycle/slippage logic, and a WS integration test verifying snapshot replay and streaming order.

## Notes
- The mock DEX clients simulate 2–5% price variance and 1.5–2.3s latency to mimic real RPC timing without requiring devnet trades.
- Swaps are executed as market orders today; supporting additional order types only requires new trigger services—the queue, router, and execution engine remain unchanged.
