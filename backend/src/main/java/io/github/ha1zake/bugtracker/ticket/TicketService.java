package io.github.ha1zake.bugtracker.ticket;

import io.github.ha1zake.bugtracker.project.ProjectMembership;
import io.github.ha1zake.bugtracker.project.ProjectMembershipRepository;
import io.github.ha1zake.bugtracker.project.ProjectRepository;
import io.github.ha1zake.bugtracker.project.ProjectRole;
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
        if(role != ProjectRole.TESTER && role != ProjectRole.MANAGER) {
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
                ticket.getCreatedAt()
        );

    }
}
