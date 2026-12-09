package io.github.ha1zake.bugtracker.notification;

import io.github.ha1zake.bugtracker.user.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;

    public NotificationService(NotificationRepository notificationRepository,
                               UserRepository userRepository) {
        this.notificationRepository = notificationRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public List<NotificationResponse> listMine(String email) {
        UUID recipientId = getUserId(email);

        return notificationRepository
                .findAllByRecipient_IdOrderByCreatedAtDescIdDesc(recipientId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public void markRead(UUID id, String email) {
        UUID recipientId = getUserId(email);
        int updated = notificationRepository.markReadIfUnread(id, recipientId, Instant.now());

        if (updated == 0
                && notificationRepository.findByIdAndRecipient_Id(id, recipientId).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
    }

    private UUID getUserId(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED))
                .getId();
    }

    private NotificationResponse toResponse(Notification notification) {
        var ticket = notification.getTicket();
        return new NotificationResponse(
                notification.getId(),
                notification.getProject().getId(),
                ticket == null ? null : ticket.getId(),
                notification.getType(),
                notification.getMessage(),
                notification.getCreatedAt(),
                notification.getReadAt()
        );
    }
}