ALTER TABLE projects
ADD COLUMN invite_code UUID NOT NULL DEFAULT gen_random_uuid(),
ADD CONSTRAINT uq_projects_invite_code UNIQUE (invite_code);