package io.github.ha1zake.bugtracker.ticket;

import io.github.ha1zake.bugtracker.user.User;
import jakarta.persistence.*;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "fix_attempts")
public class FixAttempt {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ticket_id", nullable = false)
    private Ticket ticket;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "author_id", nullable = false)
    private User author;

    @Column(nullable = false, columnDefinition = "text")
    private String summary;


    @Column(name = "release_version", nullable = false, length = 100)
    private String releaseVersion;

    @Column(name = "submitted_at", nullable = false)
    private Instant submittedAt;

    @OneToOne(fetch = FetchType.LAZY, mappedBy = "fixAttempt")
    private FixReview review;

    @ElementCollection
    @CollectionTable(
            name = "fix_attempt_links",
            joinColumns = @JoinColumn(name = "fix_attempt_id")
    )
    @OrderColumn(name = "link_position", nullable = false)
    @Column(name = "url", nullable = false, length = 2048)
    private List<String> links = new ArrayList<>();

    protected FixAttempt() {
    }

    public FixAttempt(
            Ticket ticket,
            User author,
            String summary,
            String releaseVersion,
            List<String> links) {
        this.ticket = ticket;
        this.author = author;
        this.summary = summary;
        this.releaseVersion = releaseVersion;
        this.submittedAt = Instant.now();
        this.links = links;
    }

    public UUID getId() {
        return id;
    }

    public User getAuthor() {
        return author;
    }

    public String getSummary() {
        return summary;
    }

    public String getReleaseVersion() {
        return releaseVersion;
    }

    public Instant getSubmittedAt() {
        return submittedAt;
    }

    public FixReview getReview() {
        return review;
    }

    public List<String> getLinks() {
        return links;
    }
}
