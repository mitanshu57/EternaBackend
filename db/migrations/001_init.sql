CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY,
  wallet TEXT NOT NULL,
  base_mint TEXT NOT NULL,
  quote_mint TEXT NOT NULL,
  amount NUMERIC NOT NULL,
  side TEXT NOT NULL,
  status TEXT NOT NULL,
  venue TEXT,
  tx_hash TEXT,
  final_price NUMERIC,
  error TEXT,
  slippage_bps INTEGER DEFAULT 50,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
