package io.github.ha1zake.bugtracker.ticket;

import jakarta.validation.constraints.Size;

public record UpdateTicketRequest(
        @Size(max = 200) String title,
        String description,
        String stepsToReproduce,
        String expectedResult,
        String actualResult,
        String environment,
        TicketPriority priority
) {
}
