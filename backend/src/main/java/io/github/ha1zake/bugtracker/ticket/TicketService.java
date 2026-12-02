package io.github.ha1zake.bugtracker.ticket;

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

    public TicketService(TicketRepository ticketRepository, ProjectMembershipRepository projectMembershipRepository) {
        this.ticketRepository = ticketRepository;
        this.projectMembershipRepository = projectMembershipRepository;
    }

    @Transactional
    public TicketResponse create(UUID projectId, String email, CreateTicketRequest request) {
        ProjectMembership member = requireMembership(projectId, email);
        ProjectRole role = member.getRole();
        if (role != ProjectRole.TESTER && role != ProjectRole.MANAGER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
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
        return toResponse(ticketRepository.save(ticket));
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
        int updated = ticketRepository.assignTicket(projectId, ticketId, assigneeId);
        if (updated == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Тикет не найден");
        }
        return ticketRepository.findByIdAndProject_Id(ticketId, projectId)
                .map(this::toResponse)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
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
                ticket.getAssignee() == null ? null : ticket.getAssignee().getId()
        );
    }
}
