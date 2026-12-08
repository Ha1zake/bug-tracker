package io.github.ha1zake.bugtracker.ticket;

import jakarta.validation.constraints.NotNull;

public record ReviewFixRequest(
        @NotNull Boolean approved,
        String returnReason
) {
}
