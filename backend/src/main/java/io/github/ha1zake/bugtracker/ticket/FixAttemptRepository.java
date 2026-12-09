package io.github.ha1zake.bugtracker.ticket;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface FixAttemptRepository extends JpaRepository<FixAttempt, UUID> {
    Optional<FixAttempt> findFirstByTicket_IdOrderBySubmittedAtDescIdDesc(UUID ticketId);

    @EntityGraph(attributePaths = {"links", "review"})
    List<FixAttempt> findAllByTicket_IdOrderBySubmittedAtDescIdDesc(UUID ticketId);
}
