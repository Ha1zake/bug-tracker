package io.github.ha1zake.bugtracker.ticket;

import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;

public record UpdateTicketDueDateRequest(
        @NotNull LocalDate dueDate
) {
}
