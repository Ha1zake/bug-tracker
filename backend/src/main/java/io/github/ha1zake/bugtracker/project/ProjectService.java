package io.github.ha1zake.bugtracker.project;

import io.github.ha1zake.bugtracker.notification.Notification;
import io.github.ha1zake.bugtracker.notification.NotificationRepository;
import io.github.ha1zake.bugtracker.notification.NotificationType;
import io.github.ha1zake.bugtracker.ticket.TicketAttachmentService;
import io.github.ha1zake.bugtracker.user.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@Service
public class ProjectService {
    private final ProjectRepository projectRepository;
    private final UserRepository userRepository;
    private final ProjectMembershipRepository projectMembershipRepository;
    private final TicketAttachmentService ticketAttachmentService;
    private final NotificationRepository notificationRepository;

    public ProjectService(
            ProjectRepository projectRepository,
            UserRepository userRepository,
            ProjectMembershipRepository projectMembershipRepository,
            TicketAttachmentService ticketAttachmentService,
            NotificationRepository notificationRepository) {
        this.projectRepository = projectRepository;
        this.userRepository = userRepository;
        this.projectMembershipRepository = projectMembershipRepository;
        this.ticketAttachmentService = ticketAttachmentService;
        this.notificationRepository = notificationRepository;
    }

    @Transactional
    public ProjectResponse create(String creatorEmail, CreateProjectRequest request) {
        var creator = userRepository.findByEmail(creatorEmail)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        var project = projectRepository.save(
                new Project(request.name().strip(), request.description())
        );
        projectMembershipRepository.save(
                new ProjectMembership(project, creator, ProjectRole.MANAGER)
        );
        return new ProjectResponse(
                project.getId(),
                project.getName(),
                project.getDescription(),
                ProjectRole.MANAGER
        );
    }

    @Transactional(readOnly = true)
    public List<ProjectResponse> listMine(String email) {
        return projectMembershipRepository.findAllForUser(email).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public ProjectResponse get(UUID projectId, String email) {
        return toResponse(requireMembership(projectId, email));
    }

    @Transactional
    public ProjectResponse update(UUID projectId, String email, UpdateProjectRequest request) {
        ProjectMembership membership = requireManager(projectId, email);
        membership.getProject().updateDetails(
                request.name().strip(),
                request.description()
        );
        return toResponse(membership);
    }

    @Transactional
    public void delete(UUID projectId, String email) {
        requireManager(projectId, email);
        projectRepository.lockForDelete(projectId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));

        ticketAttachmentService.deleteProjectFilesAfterCommit(projectId);
        projectMembershipRepository.deleteAllForProject(projectId);
        projectRepository.deleteById(projectId);
    }

    @Transactional(readOnly = true)
    public UUID getInviteCode(UUID projectId, String email) {
        return requireManager(projectId, email).getProject().getInviteCode();
    }

    @Transactional
    public ProjectResponse join(UUID inviteCode, String email) {
        var user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        var project = projectRepository.findByInviteCode(inviteCode)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Код приглашения не найден"));
        projectMembershipRepository.addMemberIfAbsent(project.getId(), user.getId());
        return toResponse(
                requireMembership(project.getId(), email)
        );

    }

    @Transactional(readOnly = true)
    public List<ProjectMemberResponse> listMembers(UUID projectId, String email) {
        requireMembership(projectId, email);
        return projectMembershipRepository.findAllForProject(projectId).stream()
                .map(this::toMemberResponse)
                .toList();
    }

    @Transactional
    public ProjectMemberResponse changeMemberRole(
            UUID projectId, UUID userId, ProjectRole role, String email
    ) {
        requireManager(projectId, email);

        projectRepository.lockForMembershipChange(projectId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));

        var membership = projectMembershipRepository.findForRoleUpdate(projectId, userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Пользователь не состоит в проекте"));

        if (role == ProjectRole.MANAGER || membership.getRole() == ProjectRole.MANAGER) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Не удалось сменить руководителя");
        }

        if (membership.getRole() == role) {
            return toMemberResponse(membership);
        }

        membership.setRole(role);

        String roleName = switch (role) {
            case DEVELOPER -> "разработчик";
            case TESTER -> "тестировщик";
            case UNASSIGNED -> "без роли";
            case MANAGER -> "руководитель";
        };

        var project = membership.getProject();
        notificationRepository.save(new Notification(
                membership.getUser(),
                project,
                null,
                NotificationType.ROLE_CHANGED,
                "Ваша роль в проекте «" + project.getName() + "» изменена: " + roleName
        ));

        return toMemberResponse(membership);
    }

    private ProjectMemberResponse toMemberResponse(ProjectMembership membership) {
        var user = membership.getUser();
        return new ProjectMemberResponse(
                user.getId(),
                user.getDisplayName(),
                membership.getRole()
        );
    }

    private ProjectResponse toResponse(ProjectMembership membership) {
        Project project = membership.getProject();
        return new ProjectResponse(
                project.getId(),
                project.getName(),
                project.getDescription(),
                membership.getRole()
        );
    }

    private ProjectMembership requireMembership(UUID projectId, String email) {
        return projectMembershipRepository.findForUser(projectId, email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    private ProjectMembership requireManager(UUID projectId, String email) {
        ProjectMembership membership = requireMembership(projectId, email);
        if (membership.getRole() != ProjectRole.MANAGER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        return membership;
    }

}
