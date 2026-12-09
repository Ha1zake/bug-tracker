package io.github.ha1zake.bugtracker.ticket;


import io.github.ha1zake.bugtracker.user.User;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TicketRepository extends JpaRepository<Ticket, UUID> {
    List<Ticket> findAllByProject_IdOrderByCreatedAtDescIdDesc(UUID projectId);

    Optional<Ticket> findByIdAndProject_Id(UUID id, UUID projectId);

    @Modifying(clearAutomatically = true)
    @Query("""
            update Ticket t
            set t.assignee = :assignee, t.status = :nextStatus
            where t.id = :ticketId and t.project.id = :projectId
            and t.status = :expectedStatus
            and t.assignee is null
            """)
    int claimIfAvailable(
            @Param("projectId") UUID projectId,
            @Param("ticketId") UUID ticketId,
            @Param("assignee") User assignee,
            @Param("expectedStatus") TicketStatus expectedStatus,
            @Param("nextStatus") TicketStatus nextStatus
    );

    @Modifying(clearAutomatically = true)
    @Query(value = """
            UPDATE tickets
            SET assignee_id = :assigneeId,
            status = CASE
            WHEN status = 'NEW' AND assignee_id IS NULL THEN 'IN_PROGRESS'
            ELSE status
            END
            WHERE id = :ticketId AND project_id = :projectId AND (assignee_id IS NULL OR assignee_id <> :assigneeId)
            """, nativeQuery = true)
    int assignTicket(
            @Param("projectId") UUID projectId,
            @Param("ticketId") UUID ticketId,
            @Param("assigneeId") UUID assigneeId
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from Ticket t where t.id = :ticketId and t.project.id = :projectId")
    Optional<Ticket> findForUpdate(
            @Param("projectId") UUID projectId,
            @Param("ticketId") UUID ticketId
    );

    @Query(value = """
            SELECT id FROM tickets
            WHERE project_id = :projectId
            ORDER BY id
            FOR UPDATE
            """, nativeQuery = true)
    List<UUID> lockIdsInProject(@Param("projectId") UUID projectId);

    @Query(value = "SELECT id FROM projects WHERE id = :projectId FOR KEY SHARE",
            nativeQuery = true)
    Optional<UUID> lockProjectForTicketChange(@Param("projectId") UUID projectId);

}
