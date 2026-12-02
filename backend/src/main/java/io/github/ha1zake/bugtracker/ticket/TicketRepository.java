package io.github.ha1zake.bugtracker.ticket;


import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.repository.CrudRepository;

import java.util.List;
import java.util.UUID;

public interface TicketRepository extends JpaRepository<Ticket, UUID> {
    List<Ticket> findAllByProject_IdOrderByCreatedAtDescIdDesc(UUID projectId);
}
