package io.github.ha1zake.bugtracker.ticket;

import io.github.ha1zake.bugtracker.project.ProjectMembershipRepository;
import io.github.ha1zake.bugtracker.project.ProjectRole;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Locale;
import java.util.UUID;

@Service
public class TicketAttachmentService {
    private static final long MAX_FILE_SIZE = 20L * 1024 * 1024;
    private static final int MAX_ATTACHMENT = 10;

    private final TicketRepository ticketRepository;
    private final TicketAttachmentRepository ticketAttachmentRepository;
    private final ProjectMembershipRepository projectMembershipRepository;
    private final Path uploadDirectory;

    public TicketAttachmentService(
            TicketRepository ticketRepository,
            TicketAttachmentRepository ticketAttachmentRepository,
            ProjectMembershipRepository projectMembershipRepository,
            @Value("${app.attachments.directory}") String uploadDirectory
    ) {
        this.ticketRepository = ticketRepository;
        this.ticketAttachmentRepository = ticketAttachmentRepository;
        this.projectMembershipRepository = projectMembershipRepository;
        this.uploadDirectory = Path.of(uploadDirectory).toAbsolutePath();
    }

    @Transactional
    public TicketAttachmentResponse upload(
            UUID projectId,
            UUID ticketId,
            String email,
            MultipartFile file
    ) {
        var member = projectMembershipRepository.findForUser(projectId, email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));

        if (member.getRole() != ProjectRole.TESTER && member.getRole() != ProjectRole.MANAGER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Прикреплять файлы могут только тестировщики или руководитель");
        }

        if (file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Файл пустой");

        }
        if (file.getSize() > MAX_FILE_SIZE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Файл больше 20Мб");
        }
        String fileName = file.getOriginalFilename();
        if (fileName == null || fileName.isBlank() || fileName.length() > 255
                || fileName.contains("/") || fileName.contains("\\")
                || fileName.chars().anyMatch(Character::isISOControl)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Недопустимое имя файла");
        }
        String mediaType = mediaTypeFor(fileName);

        var ticket = ticketRepository.findForUpdate(projectId, ticketId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));

        if (ticketAttachmentRepository.countByTicket_Id(ticketId) >= MAX_ATTACHMENT) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "К тикету можно прикрепить не более 10 файлов");
        }

        var attachment = ticketAttachmentRepository.saveAndFlush(
                new TicketAttachment(
                        ticket,
                        fileName,
                        mediaType,
                        file.getSize()
                )
        );
        storeFile(file, attachment.getId());

        return new TicketAttachmentResponse(
                attachment.getId(),
                fileName,
                mediaType,
                attachment.getSizeBytes()
        );
    }

    private String mediaTypeFor(String fileName) {
        int dot = fileName.lastIndexOf('.');
        String extension = dot > 0
                ? fileName.substring(dot + 1).toLowerCase(Locale.ROOT)
                : "";
        return switch (extension) {
            case "png" -> "image/png";
            case "jpg", "jpeg" -> "image/jpeg";
            case "pdf" -> "application/pdf";
            case "txt", "log" -> "text/plain";
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Разрешены форматы типа: PNG, JPG, PDF, TXT, LOG");
        };
    }

    private void storeFile(MultipartFile file, UUID attachmentId) {
        Path destination = uploadDirectory.resolve(attachmentId.toString());
        try {
            Files.createDirectories(uploadDirectory);
            Path temporyFile = Files.createTempFile(uploadDirectory, "upload-", ".tmp");
            try {
                file.transferTo(temporyFile);
                Files.move(temporyFile, destination);
            } finally {
                Files.deleteIfExists(temporyFile);
            }
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,
                    "Не удалось сохранить файл", e);
        }
    }
}
