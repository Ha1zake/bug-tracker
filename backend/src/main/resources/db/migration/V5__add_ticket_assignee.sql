ALTER TABLE tickets
ADD COLUMN assignee_id UUID REFERENCES users(id)