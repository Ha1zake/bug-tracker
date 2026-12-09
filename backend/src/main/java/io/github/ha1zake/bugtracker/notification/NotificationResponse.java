package io.github.ha1zake.bugtracker.notification;

import java.time.Instant;
import java.util.UUID;

public record NotificationResponse(
        UUID id,
        UUID projectId,
        UUID ticketId,
        NotificationType type,
        String message,
        Instant createdAt,
        Instant readAt
) {
}
