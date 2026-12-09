package io.github.ha1zake.bugtracker.ticket;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record TicketResponse(
        UUID id,
        UUID projectId,
        UUID authorId,
        String title,
        String description,
        String stepsToReproduce,
        String expectedResult,
        String actualResult,
        String environment,
        TicketPriority priority,
        TicketStatus status,
        Instant createdAt,
        UUID assigneeId,
        LocalDate dueDate

) {
}
