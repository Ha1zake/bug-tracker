package io.github.ha1zake.bugtracker.ticket;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateTicketRequest(
        @NotBlank @Size(max = 200) String title,
        @NotBlank String description,
        @NotBlank String stepsToReproduce,
        @NotBlank String expectedResult,
        @NotBlank String actualResult,
        @NotBlank String environment,
        @NotNull TicketPriority priority
) {
}
