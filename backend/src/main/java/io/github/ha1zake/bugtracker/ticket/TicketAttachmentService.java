package io.github.ha1zake.bugtracker.ticket;

import io.github.ha1zake.bugtracker.project.ProjectMembershipRepository;
import io.github.ha1zake.bugtracker.project.ProjectRole;

import org.slf4j.LoggerFactory;
import org.springframework.core.io.Resource;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

import org.slf4j.Logger;

@Service
public class TicketAttachmentService {
    private static final long MAX_FILE_SIZE = 20L * 1024 * 1024;
    private static final int MAX_ATTACHMENT = 10;
    private static final Logger log = LoggerFactory.getLogger(TicketAttachmentService.class);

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

    @Transactional(readOnly = true)
    public List<TicketAttachmentResponse> list(UUID projectId, UUID ticketId, String email) {
        requireTicketAccess(projectId, ticketId, email);

        return ticketAttachmentRepository
                .findAllByTicket_IdOrderByFileNameAscIdAsc(ticketId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public AttachmentDownload download(
            UUID projectId,
            UUID ticketId,
            UUID attachmentId,
            String email
    ) {
        requireTicketAccess(projectId, ticketId, email);
        var attachment = ticketAttachmentRepository.findByIdAndTicket_Id(attachmentId, ticketId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));

        Path path = attachmentPath(attachment.getId());
        if (!Files.isRegularFile(path) || !Files.isReadable(path)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND,
                    "Файл не найден");
        }
        return new AttachmentDownload(
                attachment.getFileName(),
                new FileSystemResource(path)
        );
    }

    public void deleteProjectFilesAfterCommit(UUID projectId) {
        ticketRepository.lockIdsInProject(projectId);
        List<UUID> attachmentIds = ticketAttachmentRepository.findAllByProject_Id(projectId);
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                for (UUID attachmentId : attachmentIds) {
                    try {
                        Files.deleteIfExists(attachmentPath(attachmentId));
                    } catch (IOException e) {
                        log.warn("Не удалось удалить файл вложения {}", attachmentId, e);
                    }
                }
            }
        });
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

    private void requireTicketAccess(UUID projectId, UUID ticketId, String email) {
        projectMembershipRepository.findForUser(projectId, email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        ticketRepository.findByIdAndProject_Id(ticketId, projectId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    private TicketAttachmentResponse toResponse(TicketAttachment attachment) {
        return new TicketAttachmentResponse(
                attachment.getId(),
                attachment.getFileName(),
                attachment.getMediaType(),
                attachment.getSizeBytes()
        );
    }

    private Path attachmentPath(UUID attachmentId) {
        return uploadDirectory.resolve(attachmentId.toString());
    }

    public record AttachmentDownload(
            String fileName,
            Resource resource
    ) {
    }

}
