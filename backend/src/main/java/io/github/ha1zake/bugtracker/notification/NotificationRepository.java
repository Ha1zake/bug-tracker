package io.github.ha1zake.bugtracker.notification;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface NotificationRepository extends JpaRepository<Notification, UUID> {
    List<Notification> findAllByRecipient_IdOrderByCreatedAtDescIdDesc(UUID recipientId);

    Optional<Notification> findByIdAndRecipient_Id(UUID id, UUID recipientId);

    @Modifying
    @Query("""
            update Notification n
            set n.readAt = :readAt
            where n.id = :id
              and n.recipient.id = :recipientId
              and n.readAt is null
            """)
    int markReadIfUnread(
            @Param("id") UUID id,
            @Param("recipientId") UUID recipientId,
            @Param("readAt") Instant readAt
    );
}
