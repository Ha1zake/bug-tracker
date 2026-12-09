package io.github.ha1zake.bugtracker.ticket;

import io.github.ha1zake.bugtracker.project.Project;
import io.github.ha1zake.bugtracker.user.User;
import jakarta.persistence.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "tickets")
public class Ticket {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "project_id", nullable = false)
    private Project project;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "author_id", nullable = false)
    private User author;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(nullable = false, columnDefinition = "text")
    private String description;

    @Column(name = "steps_to_reproduce", nullable = false, columnDefinition = "text")
    private String stepsToReproduce;

    @Column(name = "expected_result", nullable = false, columnDefinition = "text")
    private String expectedResult;

    @Column(name = "actual_result", nullable = false, columnDefinition = "text")
    private String actualResult;

    @Column(nullable = false, columnDefinition = "text")
    private String environment;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private TicketPriority priority;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private TicketStatus status;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "assignee_id")
    private User assignee;

    @Column(name = "due_date")
    private LocalDate dueDate;

    protected Ticket() {
    }

    public Ticket(
            Project project,
            User author,
            String title,
            String description,
            String stepsToReproduce,
            String expectedResult,
            String actualResult,
            String environment,
            TicketPriority priority
    ) {
        this.project = project;
        this.author = author;
        this.title = title;
        this.description = description;
        this.stepsToReproduce = stepsToReproduce;
        this.expectedResult = expectedResult;
        this.actualResult = actualResult;
        this.environment = environment;
        this.priority = priority;
        this.status = TicketStatus.NEW;
        this.createdAt = Instant.now();
    }

    public UUID getId() {
        return id;
    }

    public Project getProject() {
        return project;
    }

    public User getAuthor() {
        return author;
    }

    public String getTitle() {
        return title;
    }

    public String getDescription() {
        return description;
    }

    public String getStepsToReproduce() {
        return stepsToReproduce;
    }

    public String getExpectedResult() {
        return expectedResult;
    }

    public String getActualResult() {
        return actualResult;
    }

    public String getEnvironment() {
        return environment;
    }

    public TicketPriority getPriority() {
        return priority;
    }

    public TicketStatus getStatus() {
        return status;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public User getAssignee() {
        return assignee;
    }

    public LocalDate getDueDate() {
        return dueDate;
    }

    public void submitForReview() {
        this.status = TicketStatus.IN_REVIEW;
    }

    public void applyReview(boolean approved) {
        if (approved) {
            this.status = TicketStatus.CLOSED;
        } else {
            this.status = TicketStatus.RETURNED;
        }
    }

    public void setDueDate(LocalDate dueDate) {
        this.dueDate = dueDate;
    }

    public void updateDetails(
            String title,
            String description,
            String stepsToReproduce,
            String expectedResult,
            String actualResult,
            String environment,
            TicketPriority priority
    ) {
        if (title != null) {
            this.title = title.strip();
        }
        if (description != null) {
            this.description = description;
        }
        if (stepsToReproduce != null) {
            this.stepsToReproduce = stepsToReproduce;
        }
        if (expectedResult != null) {
            this.expectedResult = expectedResult;
        }
        if (actualResult != null) {
            this.actualResult = actualResult;
        }
        if (environment != null) {
            this.environment = environment;
        }
        if (priority != null) {
            this.priority = priority;
        }
    }
}
