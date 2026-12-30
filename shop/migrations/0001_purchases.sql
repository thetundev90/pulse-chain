CREATE TABLE purchases (
  id TEXT PRIMARY KEY,             -- the provider's checkout id
  player TEXT NOT NULL,
  pack TEXT NOT NULL,
  credits INTEGER NOT NULL,
  payment TEXT NOT NULL UNIQUE,    -- the provider's payment id, needed for refunds
  email_hash TEXT NOT NULL,        -- proves who paid when they ask for a refund
  paid_at INTEGER NOT NULL,
  withdrawn_at INTEGER,            -- the buyer asked for a refund
  reversed INTEGER NOT NULL DEFAULT 0   -- the money went back, so the game takes the credits out
);
CREATE INDEX purchases_player ON purchases (player, paid_at);
