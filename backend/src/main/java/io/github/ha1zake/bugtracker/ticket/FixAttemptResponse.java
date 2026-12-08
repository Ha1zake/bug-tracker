package io.github.ha1zake.bugtracker.ticket;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record FixAttemptResponse(
        UUID attemptId,
        UUID authorId,
        String summary,
        String releaseVersion,
        Instant submittedAt,
        List<String> links,
        ReviewResponse review
) {
    public record ReviewResponse(
            UUID reviewerId,
            boolean approved,
            String returnReason,
            Instant reviewedAt
    ) {

    }
}
