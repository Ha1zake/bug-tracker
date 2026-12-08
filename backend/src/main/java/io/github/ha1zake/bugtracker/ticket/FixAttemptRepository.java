package io.github.ha1zake.bugtracker.ticket;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface FixAttemptRepository extends JpaRepository<FixAttempt, UUID> {
    Optional<FixAttempt> findFirstByTicket_IdOrderBySubmittedAtDescIdDesc(UUID ticketId);
}
