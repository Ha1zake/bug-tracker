package io.github.ha1zake.bugtracker.ticket;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.security.Principal;
import java.util.UUID;

@RestController
@RequestMapping("/api/projects/{projectId}/tickets/{ticketId}/attachments")
public class TicketAttachmentController {
    private final TicketAttachmentService ticketAttachmentService;

    public TicketAttachmentController(TicketAttachmentService ticketAttachmentService) {
        this.ticketAttachmentService = ticketAttachmentService;
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public TicketAttachmentResponse upload(
            @PathVariable("projectId") UUID projectId,
            @PathVariable("ticketId") UUID ticketId,
            @RequestParam("file") MultipartFile file,
            Principal principal
    ) {
        return ticketAttachmentService.upload(projectId, ticketId, principal.getName(), file);
    }
}
