CREATE TABLE tickets (
    id UUID PRIMARY KEY,
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    author_id UUID NOT NULL REFERENCES users(id),
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    steps_to_reproduce TEXT NOT NULL,
    expected_result TEXT NOT NULL,
    actual_result TEXT NOT NULL,
    environment TEXT NOT NULL,
    priority VARCHAR(16) NOT NULL
        CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    status VARCHAR(16) NOT NULL
        CHECK (status IN ('NEW', 'IN_PROGRESS', 'IN_REVIEW', 'RETURNED', 'CLOSED')),
    created_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_tickets_project_created
    ON tickets (project_id, created_at DESC, id DESC);
)