document.addEventListener('DOMContentLoaded', async () => {
  const projectId = getQueryParam('id');
  const ctx = await initAppShell({ activeProjectId: projectId });
  if (!ctx) return;

  const errorBox = document.getElementById('page-error');
  const errorText = document.getElementById('page-error-text');
  const projectView = document.getElementById('project-view');

  if (!projectId) {
    errorText.textContent = 'Не указан идентификатор проекта.';
    errorBox.hidden = false;
    return;
  }

  const encodedId = encodeURIComponent(projectId);
  setupProjectTabs(projectId, 'overview');

  try {
    const [project, members, tickets] = await Promise.all([
      apiRequest(`/api/projects/${encodedId}`),
      apiRequest(`/api/projects/${encodedId}/members`),
      apiRequest(`/api/projects/${encodedId}/tickets`),
    ]);

    const roleLabel = formatRole(project.role);
    const membersById = new Map(members.map((m) => [m.userId, m]));
    const manager = members.find((m) => m.role === 'MANAGER');

    document.title = `${project.name} — Баг-трекер`;
    document.getElementById('breadcrumb-name').textContent = project.name;
    document.getElementById('project-name').textContent = project.name;
    document.getElementById('project-role').textContent = roleLabel;
    document.getElementById('project-members-count').textContent =
      `Участников: ${members.length}`;
    document.getElementById('project-members-box').textContent = String(members.length);
    document.getElementById('project-manager-name').textContent =
      manager ? manager.displayName : '—';
    document.getElementById('project-description').textContent =
      project.description || 'Описание проекта не указано.';

    document.getElementById('all-tickets-link').href =
      `tickets.html?projectId=${encodedId}`;

    const counts = { NEW: 0, IN_PROGRESS: 0, IN_REVIEW: 0, RETURNED: 0, CLOSED: 0 };
    tickets.forEach((t) => {
      if (counts[t.status] !== undefined) counts[t.status] += 1;
    });
    document.getElementById('stat-total').textContent = String(tickets.length);
    document.getElementById('stat-new').textContent = String(counts.NEW);
    document.getElementById('stat-in-progress').textContent = String(counts.IN_PROGRESS);
    document.getElementById('stat-in-review').textContent = String(counts.IN_REVIEW);
    document.getElementById('stat-returned').textContent = String(counts.RETURNED);
    document.getElementById('stat-closed').textContent = String(counts.CLOSED);

    if (tickets.length === 0) {
      document.getElementById('recent-tickets-empty').hidden = false;
      if (project.role === 'MANAGER' || project.role === 'TESTER') {
        const createBtn = document.getElementById('create-first-ticket-btn');
        createBtn.href = `ticket-create.html?projectId=${encodedId}`;
        createBtn.hidden = false;
      }
    } else {
      const tbody = document.getElementById('recent-tickets-body');
      tickets.slice(0, 5).forEach((ticket) => {
        const tr = document.createElement('tr');
        tr.className = 'is-clickable';
        tr.addEventListener('click', () => {
          window.location.href =
            `ticket.html?projectId=${encodedId}&ticketId=${encodeURIComponent(ticket.id)}`;
        });

        const titleTd = document.createElement('td');
        titleTd.className = 'table-title-cell';
        titleTd.textContent = ticket.title;

        const priorityTd = document.createElement('td');
        const priorityBadge = document.createElement('span');
        priorityBadge.className = priorityBadgeClass(ticket.priority);
        priorityBadge.textContent = formatPriority(ticket.priority);
        priorityTd.appendChild(priorityBadge);

        const statusTd = document.createElement('td');
        const statusBadge = document.createElement('span');
        statusBadge.className = statusBadgeClass(ticket.status);
        statusBadge.textContent = formatStatus(ticket.status);
        statusTd.appendChild(statusBadge);

        const assigneeTd = document.createElement('td');
        const assignee = ticket.assigneeId ? membersById.get(ticket.assigneeId) : null;
        assigneeTd.textContent = assignee ? assignee.displayName : 'Не назначен';

        const createdTd = document.createElement('td');
        createdTd.textContent = formatShortDate(ticket.createdAt);

        tr.append(titleTd, priorityTd, statusTd, assigneeTd, createdTd);
        tbody.appendChild(tr);
      });
      document.getElementById('recent-tickets-wrap').hidden = false;
    }

    if (project.role === 'MANAGER') {
      document.getElementById('edit-project-link').href = `project-edit.html?id=${encodedId}`;
      document.getElementById('delete-project-link').href = `project-delete.html?id=${encodedId}`;
      document.getElementById('manager-edit-actions').hidden = false;
      document.getElementById('manager-danger-zone').hidden = false;

      const inviteData = await apiRequest(`/api/projects/${encodedId}/invite-code`);
      const inviteValueEl = document.getElementById('invite-code-value');
      inviteValueEl.textContent = inviteData.inviteCode;
      document.getElementById('invite-code-card').hidden = false;

      const copyBtn = document.getElementById('copy-invite-btn');
      const copyFeedback = document.getElementById('copy-feedback');
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(inviteData.inviteCode);
          copyFeedback.hidden = false;
          setTimeout(() => {
            copyFeedback.hidden = true;
          }, 2500);
        } catch (e) {
          window.prompt('Скопируйте код приглашения:', inviteData.inviteCode);
        }
      });
    }

    projectView.hidden = false;
  } catch (err) {
    if (err.status === 401) {
      window.location.replace('login.html');
      return;
    }
    errorText.textContent =
      err.status === 404
        ? 'Проект не найден или у вас нет к нему доступа.'
        : err.detail;
    errorBox.hidden = false;
  }
});
