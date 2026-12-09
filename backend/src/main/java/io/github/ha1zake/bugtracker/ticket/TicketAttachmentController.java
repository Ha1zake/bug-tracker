package io.github.ha1zake.bugtracker.ticket;

import org.springframework.core.io.Resource;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.security.Principal;
import java.util.List;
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

    @GetMapping
    public List<TicketAttachmentResponse> list(
            @PathVariable("projectId") UUID projectId,
            @PathVariable("ticketId") UUID ticketId,
            Principal principal
    ) {
        return ticketAttachmentService.list(projectId, ticketId, principal.getName());
    }

    @GetMapping("/{attachmentId}/download")
    public ResponseEntity<Resource> download(
            @PathVariable("projectId") UUID projectId,
            @PathVariable("ticketId") UUID ticketId,
            @PathVariable("attachmentId") UUID attachmentId,
            Principal principal
    ) {
        var file = ticketAttachmentService.download(
                projectId, ticketId, attachmentId, principal.getName()
        );
        var disposition = ContentDisposition.attachment()
                .filename(file.fileName(), StandardCharsets.UTF_8)
                .build();
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .cacheControl(CacheControl.noStore())
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .body(file.resource());
    }

}
