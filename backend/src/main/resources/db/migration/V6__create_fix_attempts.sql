CREATE TABLE fix_attempts
(
    id              UUID PRIMARY KEY,
    ticket_id       UUID         NOT NULL REFERENCES tickets (id) ON DELETE CASCADE,
    author_id       UUID         NOT NULL REFERENCES users (id),
    summary         TEXT         NOT NULL,
    release_version VARCHAR(100) NOT NULL,
    submitted_at    TIMESTAMPTZ  NOT NULL
);
CREATE INDEX idx_fix_attempts_ticket_submitted
    ON fix_attempts (ticket_id, submitted_at DESC, id DESC);

CREATE TABLE fix_attempt_links
(
    fix_attempt_id UUID          NOT NULL REFERENCES fix_attempts (id) ON DELETE CASCADE,
    link_position  INTEGER       NOT NULL,
    url            VARCHAR(2048) NOT NULL,
    PRIMARY KEY (fix_attempt_id, link_position)
);