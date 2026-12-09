package io.github.ha1zake.bugtracker.ticket;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TicketAttachmentRepository extends JpaRepository<TicketAttachment, UUID> {
    long countByTicket_Id(UUID ticketId);

    List<TicketAttachment> findAllByTicket_IdOrderByFileNameAscIdAsc(UUID ticketId);

    Optional<TicketAttachment> findByIdAndTicket_Id(UUID attachmentId, UUID ticketId);

    @Query("select a.id from TicketAttachment a where a.ticket.project.id = :projectId")
    List<UUID> findAllByProject_Id(@Param("projectId") UUID projectId);
}
