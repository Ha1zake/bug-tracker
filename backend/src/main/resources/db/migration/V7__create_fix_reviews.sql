CREATE TABLE fix_reviews
(
    id             UUID PRIMARY KEY,
    fix_attempt_id UUID        NOT NULL UNIQUE
        REFERENCES fix_attempts (id) ON DELETE CASCADE,
    reviewer_id    UUID        NOT NULL REFERENCES users (id),
    approved       BOOLEAN     NOT NULL,
    return_reason  TEXT,
    reviewed_at    TIMESTAMPTZ NOT NULL,
        CHECK (
            approved OR (return_reason IS NOT NULL AND trim(return_reason) != '')
            )
);