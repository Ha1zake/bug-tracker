CREATE TABLE ticket_attachments
(
    id         UUID PRIMARY KEY,
    ticket_id  UUID         NOT NULL REFERENCES tickets (id) ON DELETE CASCADE,
    file_name  VARCHAR(255) NOT NULL,
    media_type VARCHAR(100) NOT NULL,
    size_bytes BIGINT       NOT NULL
        CHECK ( size_bytes BETWEEN 1 AND 20971520)
);