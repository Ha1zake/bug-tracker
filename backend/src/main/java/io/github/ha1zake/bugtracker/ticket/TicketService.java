package io.github.ha1zake.bugtracker.ticket;

import io.github.ha1zake.bugtracker.notification.Notification;
import io.github.ha1zake.bugtracker.notification.NotificationRepository;
import io.github.ha1zake.bugtracker.notification.NotificationType;
import io.github.ha1zake.bugtracker.project.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@Service
public class TicketService {
    private final TicketRepository ticketRepository;
    private final ProjectMembershipRepository projectMembershipRepository;
    private final FixAttemptRepository fixAttemptRepository;
    private final FixReviewRepository fixReviewRepository;
    private final NotificationRepository notificationRepository;

    public TicketService(
            TicketRepository ticketRepository,
            ProjectMembershipRepository projectMembershipRepository,
            FixAttemptRepository fixAttemptRepository,
            FixReviewRepository fixReviewRepository,
            NotificationRepository notificationRepository) {
        this.ticketRepository = ticketRepository;
        this.projectMembershipRepository = projectMembershipRepository;
        this.fixAttemptRepository = fixAttemptRepository;
        this.fixReviewRepository = fixReviewRepository;
        this.notificationRepository = notificationRepository;
    }

    @Transactional
    public TicketResponse create(UUID projectId, String email, CreateTicketRequest request) {
        ProjectMembership member = requireMembership(projectId, email);
        ProjectRole role = member.getRole();

        if (role != ProjectRole.TESTER && role != ProjectRole.MANAGER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }

        ticketRepository.lockProjectForTicketChange(projectId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));

        Ticket ticket = new Ticket(
                member.getProject(),
                member.getUser(),
                request.title().strip(),
                request.description(),
                request.stepsToReproduce(),
                request.expectedResult(),
                request.actualResult(),
                request.environment(),
                request.priority()
        );

        var savedTicket = ticketRepository.save(ticket);

        notifyOtherProjectMembers(
                savedTicket,
                member.getUser().getId(),
                NotificationType.TICKET_CREATED,
                "Новый тикет: " + savedTicket.getTitle()
        );

        return toResponse(savedTicket);
    }

    @Transactional(readOnly = true)
    public List<TicketResponse> listTickets(UUID projectId, String email) {
        requireMembership(projectId, email);
        return ticketRepository.findAllByProject_IdOrderByCreatedAtDescIdDesc(projectId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public TicketResponse claim(UUID projectId, UUID ticketId, String email) {
        var member = requireMembership(projectId, email);
        var role = member.getRole();
        if (role != ProjectRole.DEVELOPER && role != ProjectRole.MANAGER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        int updated = ticketRepository.claimIfAvailable(projectId, ticketId, member.getUser(), TicketStatus.NEW, TicketStatus.IN_PROGRESS);
        var ticket = ticketRepository.findByIdAndProject_Id(ticketId, projectId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (updated == 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Тикет уже нельзя взять в работу");
        }
        return toResponse(ticket);

    }

    @Transactional
    public TicketResponse assign(UUID projectId, UUID ticketId, UUID assigneeId, String email) {
        var manager = requireMembership(projectId, email);
        if (manager.getRole() != ProjectRole.MANAGER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        var assignee = projectMembershipRepository.findById(new ProjectMembershipId(projectId, assigneeId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Участник не найден в этом проекте"));
        var role = assignee.getRole();
        if (role != ProjectRole.DEVELOPER && role != ProjectRole.MANAGER) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Этому участнику нельзя назначить тикет");
        }
        ticketRepository.lockProjectForTicketChange(projectId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));

        int updated = ticketRepository.assignTicket(projectId, ticketId, assigneeId);

        var ticket = ticketRepository.findByIdAndProject_Id(ticketId, projectId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));

        if (updated > 0) {
            notificationRepository.save(new Notification(
                    ticket.getAssignee(),
                    ticket.getProject(),
                    ticket,
                    NotificationType.TICKET_ASSIGNED,
                    "Вам назначен тикет: " + ticket.getTitle()
            ));
        }

        return toResponse(ticket);
    }

    @Transactional
    public TicketResponse submitFix(
            UUID projectId,
            UUID ticketId,
            String email,
            SubmitFixRequest request) {
        var member = requireMembership(projectId, email);
        var ticket = ticketRepository.findForUpdate(projectId, ticketId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        var assignee = ticket.getAssignee();
        if (assignee == null || !assignee.getId().equals(member.getUser().getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Передать исправление может только текущий исполнитель");
        }
        if (ticket.getStatus() != TicketStatus.IN_PROGRESS && ticket.getStatus() != TicketStatus.RETURNED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Тикет сейчас нельзя передать на проверку");
        }
        fixAttemptRepository.save(new FixAttempt(
                ticket,
                member.getUser(),
                request.summary().strip(),
                request.releaseVersion().strip(),
                request.links()
        ));
        ticket.submitForReview();
        return toResponse(ticket);

    }

    @Transactional
    public TicketResponse reviewFix(
            UUID projectId,
            UUID ticketId,
            UUID attemptId,
            String email,
            ReviewFixRequest request) {
        var member = requireMembership(projectId, email);
        var role = member.getRole();

        if (role != ProjectRole.TESTER && role != ProjectRole.MANAGER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Проверять исправления могут только тестировщик и руководитель");
        }
        ticketRepository.lockProjectForTicketChange(projectId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        var ticket = ticketRepository.findForUpdate(projectId, ticketId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (ticket.getStatus() != TicketStatus.IN_REVIEW) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Тикет сейчас не на проверке");
        }
        var attempt = fixAttemptRepository
                .findFirstByTicket_IdOrderBySubmittedAtDescIdDesc(ticketId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT,
                        "Нет попытки для проверки"));
        if (!attempt.getId().equals(attemptId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Откройте последнюю попытку исправления");
        }
        boolean approved = request.approved();
        String reason = request.returnReason();
        if (!approved && (reason == null || reason.isBlank())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Укажите причину возврата");
        }
        fixReviewRepository.save(new FixReview(
                attempt,
                member.getUser(),
                approved,
                approved ? null : reason.strip()
        ));
        ticket.applyReview(approved);
        var assignee = ticket.getAssignee();

        if (assignee != null) {
            NotificationType type;
            String message;

            if (approved) {
                type = NotificationType.FIX_ACCEPTED;
                message = "Исправление принято, тикет закрыт: " + ticket.getTitle();
            } else {
                type = NotificationType.FIX_RETURNED;
                message = "Тикет возвращён на доработку: " + ticket.getTitle()
                        + ". Причина: " + reason.strip();
            }

            notificationRepository.save(new Notification(
                    assignee, ticket.getProject(), ticket, type, message
            ));
        }
        return toResponse(ticket);

    }

    @Transactional(readOnly = true)
    public List<FixAttemptResponse> listFixAttempts(
            UUID projectId,
            UUID ticketId,
            String email) {
        requireMembership(projectId, email);

        ticketRepository.findByIdAndProject_Id(ticketId, projectId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));

        return fixAttemptRepository.findAllByTicket_IdOrderBySubmittedAtDescIdDesc(ticketId).stream()
                .map(this::toFixAttemptResponse)
                .toList();
    }

    @Transactional
    public TicketResponse updateDueDate(
            UUID projectId,
            UUID ticketId,
            String email,
            UpdateTicketDueDateRequest request
    ) {
        var member = requireMembership(projectId, email);
        if (member.getRole() != ProjectRole.MANAGER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Только руководитель может изменить срок сдачи");
        }
        var ticket = ticketRepository.findForUpdate(projectId, ticketId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));

        ticket.setDueDate(request.dueDate());
        return toResponse(ticket);
    }

    @Transactional
    public TicketResponse update(
            UUID projectId, UUID ticketId, String email, UpdateTicketRequest request
    ) {
        var member = requireMembership(projectId, email);
        var role = member.getRole();
        if (role != ProjectRole.TESTER && role != ProjectRole.MANAGER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        String[] textFields = {
                request.title(),
                request.description(),
                request.stepsToReproduce(),
                request.expectedResult(),
                request.actualResult(),
                request.environment()
        };
        boolean hasUpdate = request.priority() != null;
        for (String value : textFields) {
            if (value == null) {
                continue;
            }
            if (value.isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Переданные текстовые поля не должны быть пустыми");
            }
            hasUpdate = true;
        }
        if (!hasUpdate) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Передайте хотя бы одно поле для изменения");
        }
        ticketRepository.lockProjectForTicketChange(projectId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));

        var ticket = ticketRepository.findForUpdate(projectId, ticketId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));

        if (ticket.getStatus() == TicketStatus.CLOSED) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Закрытый тикет нельзя редактировать");
        }

        var before = toResponse(ticket);

        ticket.updateDetails(
                request.title(),
                request.description(),
                request.stepsToReproduce(),
                request.expectedResult(),
                request.actualResult(),
                request.environment(),
                request.priority()
        );

        var updated = toResponse(ticket);
        if (!before.equals(updated)) {
            notifyOtherProjectMembers(
                    ticket, member.getUser().getId(), NotificationType.TICKET_UPDATED,
                    "Тикет изменён: " + ticket.getTitle()
            );
        }

        return updated;
    }


    private ProjectMembership requireMembership(UUID projectId, String email) {
        return projectMembershipRepository.findForUser(projectId, email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    private TicketResponse toResponse(Ticket ticket) {
        return new TicketResponse(
                ticket.getId(),
                ticket.getProject().getId(),
                ticket.getAuthor().getId(),
                ticket.getTitle(),
                ticket.getDescription(),
                ticket.getStepsToReproduce(),
                ticket.getExpectedResult(),
                ticket.getActualResult(),
                ticket.getEnvironment(),
                ticket.getPriority(),
                ticket.getStatus(),
                ticket.getCreatedAt(),
                ticket.getAssignee() == null ? null : ticket.getAssignee().getId(),
                ticket.getDueDate()
        );
    }

    private FixAttemptResponse toFixAttemptResponse(FixAttempt attempt) {
        var review = attempt.getReview();
        FixAttemptResponse.ReviewResponse reviewResponse = null;
        if (review != null) {
            reviewResponse = new FixAttemptResponse.ReviewResponse(
                    review.getReviewer().getId(),
                    review.getApproved(),
                    review.getReturnReason(),
                    review.getReviewedAt()
            );
        }
        return new FixAttemptResponse(
                attempt.getId(),
                attempt.getAuthor().getId(),
                attempt.getSummary(),
                attempt.getReleaseVersion(),
                attempt.getSubmittedAt(),
                List.copyOf(attempt.getLinks()),
                reviewResponse
        );
    }

    private void notifyOtherProjectMembers(
            Ticket ticket, UUID actorId, NotificationType type, String message
    ) {
        var project = ticket.getProject();
        for (var membership : projectMembershipRepository.findAllForProject(project.getId())) {
            var recipient = membership.getUser();
            if (!recipient.getId().equals(actorId)) {
                notificationRepository.save(new Notification(recipient, project, ticket, type, message));
            }
        }
    }

}
