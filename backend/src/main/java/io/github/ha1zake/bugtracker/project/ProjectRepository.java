package io.github.ha1zake.bugtracker.project;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface ProjectRepository extends JpaRepository<Project, UUID> {
    Optional<Project> findByInviteCode(UUID inviteCode);

    @Query(value = "select id from projects where id = :projectId for update", nativeQuery = true)
    Optional<UUID> lockForDelete(@Param("projectId") UUID projectId);

    @Query(value = "SELECT id FROM projects WHERE id = :projectId FOR KEY SHARE",
            nativeQuery = true)
    Optional<UUID> lockForMembershipChange(@Param("projectId") UUID projectId);
}
