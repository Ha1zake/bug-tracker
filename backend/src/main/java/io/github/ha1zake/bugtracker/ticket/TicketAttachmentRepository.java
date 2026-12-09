package io.github.ha1zake.bugtracker.ticket;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.repository.CrudRepository;

import java.util.UUID;

public interface TicketAttachmentRepository extends JpaRepository<TicketAttachment, UUID> {
    long countByTicket_Id(UUID ticketId);
}
