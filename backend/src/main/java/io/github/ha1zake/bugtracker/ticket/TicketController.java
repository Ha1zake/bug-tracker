package io.github.ha1zake.bugtracker.ticket;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;

import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/projects/{projectId}/tickets")
public class TicketController {
    private final TicketService ticketService;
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
}
