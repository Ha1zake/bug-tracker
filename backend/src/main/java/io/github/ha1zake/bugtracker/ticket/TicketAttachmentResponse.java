package io.github.ha1zake.bugtracker.ticket;

import java.util.UUID;

public record TicketAttachmentResponse(
        UUID id,
        String fileName,
        String mediaType,
        long sizeBytes
) {
}
