package io.github.ha1zake.bugtracker.project;

import java.security.Principal;
import java.util.UUID;

public record ProjectMemberResponse(
        UUID userId,
        String displayName,
        ProjectRole role
) {
}
