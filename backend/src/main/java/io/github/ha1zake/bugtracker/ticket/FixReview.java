package io.github.ha1zake.bugtracker.ticket;

import io.github.ha1zake.bugtracker.user.User;
import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "fix_reviews")
public class FixReview {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "fix_attempt_id", nullable = false, unique = true)
    private FixAttempt fixAttempt;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "reviewer_id", nullable = false)
    private User reviewer;

    @Column(nullable = false)
    private Boolean approved;

    @Column(name = "return_reason", columnDefinition = "text")
    private String returnReason;

    @Column(name = "reviewed_at", nullable = false)
    private Instant reviewedAt;

    protected FixReview() {
    }

    public FixReview(
            FixAttempt fixAttempt,
            User reviewer,
            boolean approved,
            String returnReason
    ) {
        this.fixAttempt = fixAttempt;
        this.reviewer = reviewer;
        this.approved = approved;
        this.returnReason = returnReason;
        this.reviewedAt = Instant.now();
    }

    public User getReviewer() {
        return reviewer;
    }

    public Boolean getApproved() {
        return approved;
    }

    public String getReturnReason() {
        return returnReason;
    }

    public Instant getReviewedAt() {
        return reviewedAt;
    }

    public UUID getId() {
        return id;
    }
}
