CREATE TABLE notifications
(
    id           UUID PRIMARY KEY,
    recipient_id UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    project_id   UUID        NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
    ticket_id    UUID REFERENCES tickets (id) ON DELETE CASCADE,
    type         VARCHAR(32) NOT NULL,
    message      TEXT        NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL,
    read_at      TIMESTAMPTZ
);

CREATE INDEX idx_notifications_recipient_created
    ON notifications (recipient_id, created_at DESC, id DESC);