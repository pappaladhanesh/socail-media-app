CREATE TYPE notification_type AS ENUM
  ('like','comment','follow','mention','message','reply');

CREATE TABLE notifications (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  recipient_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  actor_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type         notification_type NOT NULL,
  reference_id UUID,
  is_read      BOOLEAN DEFAULT FALSE,
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_notifs_recipient ON notifications(recipient_id, created_at DESC);
CREATE INDEX idx_notifs_unread    ON notifications(recipient_id) WHERE is_read = FALSE;
