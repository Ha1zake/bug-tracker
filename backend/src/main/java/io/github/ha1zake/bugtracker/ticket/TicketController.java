package io.github.ha1zake.bugtracker.ticket;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;

import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/projects/{projectId}/tickets")
public class TicketController {
    private final TicketService ticketService;

    public record AssignTicketRequest(@NotNull UUID assigneeId) {
    }

    public TicketController(TicketService ticketService) {
        this.ticketService = ticketService;
    }

    @GetMapping
    public List<TicketResponse> listTickets(@PathVariable("projectId") UUID projectId,
                                            Principal principal) {
        return ticketService.listTickets(projectId, principal.getName());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public TicketResponse create(
            @PathVariable("projectId") UUID projectId,
            Principal principal,
            @Valid @RequestBody CreateTicketRequest request
    ) {
        return ticketService.create(projectId, principal.getName(), request);
    }

    @PostMapping("/{ticketId}/claim")
    public TicketResponse claim(
            @PathVariable("ticketId") UUID ticketId,
            @PathVariable("projectId") UUID projectId,
            Principal principal
    ) {
        return ticketService.claim(projectId, ticketId, principal.getName());
    }

    @PatchMapping("/{ticketId}/assignee")
    public TicketResponse assign(
            @PathVariable("projectId") UUID projectId,
            @PathVariable("ticketId") UUID ticketId,
            @Valid @RequestBody AssignTicketRequest request,
            Principal principal
    ) {
        return ticketService.assign(projectId, ticketId, request.assigneeId, principal.getName());
    }

    @PostMapping("/{ticketId}/fix-attempts")
    public TicketResponse submitFix(
            @PathVariable("projectId") UUID projectId,
            @PathVariable("ticketId") UUID ticketId,
            @Valid @RequestBody SubmitFixRequest request,
            Principal principal
    ) {
        return ticketService.submitFix(projectId, ticketId, principal.getName(), request);
    }

    @PostMapping("/{ticketId}/fix-attempts/{attemptId}/review")
    public TicketResponse reviewFix(
            @PathVariable("projectId") UUID projectId,
            @PathVariable("ticketId") UUID ticketId,
            @PathVariable("attemptId") UUID attemptId,
            @Valid @RequestBody ReviewFixRequest request,
            Principal principal
    ) {
        return ticketService.reviewFix(projectId, ticketId, attemptId, principal.getName(), request);
    }

    @GetMapping("/{ticketId}/fix-attempts")
    public List<FixAttemptResponse> listFixAttempts(
            @PathVariable("projectId") UUID projectId,
            @PathVariable("ticketId") UUID ticketId,
            Principal principal
    ) {
        return ticketService.listFixAttempts(projectId, ticketId, principal.getName());
    }

    @PostMapping("/{ticketId}/dueDate")
    public TicketResponse setDueDate(
            @PathVariable("ticketId") UUID ticketId,
            @PathVariable("projectId") UUID projectId,
            @Valid @RequestBody UpdateTicketDueDateRequest request,
            Principal principal
    ) {
        return ticketService.updateDueDate(projectId, ticketId, principal.getName(), request);
    }

    @PatchMapping("/{ticketId}")
    public TicketResponse update(
            @PathVariable("projectId") UUID projectId,
            @PathVariable("ticketId") UUID ticketId,
            @Valid @RequestBody UpdateTicketRequest request,
            Principal principal
    ) {
        return ticketService.update(projectId, ticketId, principal.getName(), request);
    }

}