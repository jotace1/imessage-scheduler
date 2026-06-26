CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE messages (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seq            bigint GENERATED ALWAYS AS IDENTITY,
  recipient      text NOT NULL,
  body           text NOT NULL,
  status         text NOT NULL DEFAULT 'QUEUED'
                   CHECK (status IN ('QUEUED', 'ACCEPTED', 'SENT', 'DELIVERED', 'RECEIVED', 'FAILED')),
  gateway_ref    jsonb,
  created_at     timestamptz NOT NULL DEFAULT now(),
  accepted_at    timestamptz,
  sent_at        timestamptz,
  delivered_at   timestamptz,
  read_at        timestamptz,
  failed_at      timestamptz,
  failure_reason text,
  updated_at     timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX messages_seq_key ON messages (seq);

CREATE INDEX messages_queue_idx ON messages (seq) WHERE status = 'QUEUED';

CREATE INDEX messages_inflight_idx ON messages (updated_at)
  WHERE status IN ('ACCEPTED', 'SENT', 'DELIVERED');

CREATE INDEX messages_created_at_idx ON messages (created_at DESC);

CREATE TABLE scheduler_state (
  id               smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  last_released_at timestamptz
);

INSERT INTO scheduler_state (id, last_released_at) VALUES (1, NULL)
  ON CONFLICT (id) DO NOTHING;
