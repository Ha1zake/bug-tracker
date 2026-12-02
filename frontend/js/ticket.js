document.addEventListener('DOMContentLoaded', async () => {
  const projectId = getQueryParam('projectId');
  const ticketId = getQueryParam('ticketId');
  const ctx = await initAppShell({ activeProjectId: projectId });
  if (!ctx) return;

  const pageError = document.getElementById('page-error');
  const pageErrorText = document.getElementById('page-error-text');
  const ticketView = document.getElementById('ticket-view');

  if (!projectId || !ticketId) {
    pageErrorText.textContent = 'Не указан идентификатор проекта или тикета.';
    pageError.hidden = false;
    return;
  }

  const encodedProjectId = encodeURIComponent(projectId);
  const encodedTicketId = encodeURIComponent(ticketId);
  const ticketsUrl = `tickets.html?projectId=${encodedProjectId}`;
  setupProjectTabs(projectId, 'tickets');

  const actionError = document.getElementById('action-error-alert');
  const actionErrorText = document.getElementById('action-error-text');
  const actionSuccess = document.getElementById('action-success-alert');
  const actionSuccessText = document.getElementById('action-success-text');

  const claimCard = document.getElementById('claim-card');
  const claimBtn = document.getElementById('claim-btn');
  const assignCard = document.getElementById('assign-card');
  const assignCardTitle = document.getElementById('assign-card-title');
  const assignCurrentText = document.getElementById('assign-current-text');
  const assignSelect = document.getElementById('assign-select');
  const assignForm = document.getElementById('assign-form');
  const assignSubmitBtn = document.getElementById('assign-submit-btn');
  const assignHint = document.getElementById('assign-hint');

  let project = null;
  let ticket = null;
  let membersById = new Map();
  let assignableMembers = [];

  function clearActionAlerts() {
    actionError.hidden = true;
    actionSuccess.hidden = true;
  }

  function renderTicket() {
    const author = membersById.get(ticket.authorId);
    const assignee = ticket.assigneeId ? membersById.get(ticket.assigneeId) : null;

    document.title = `${ticket.title} — Баг-трекер`;
    document.getElementById('breadcrumb-ticket-title').textContent = ticket.title;
    document.getElementById('ticket-title').textContent = ticket.title;
    document.getElementById('ticket-meta').textContent =
      `${project.name} · Просмотр сведений о баге · Ваша роль: ${formatRole(project.role)}`;

    document.getElementById('ticket-description').textContent = ticket.description;
    document.getElementById('ticket-steps').textContent = ticket.stepsToReproduce;
    document.getElementById('ticket-expected').textContent = ticket.expectedResult;
    document.getElementById('ticket-actual').textContent = ticket.actualResult;
    document.getElementById('ticket-environment').textContent = ticket.environment;

    const statusEl = document.getElementById('ticket-status-badge');
    statusEl.className = statusBadgeClass(ticket.status);
    statusEl.textContent = formatStatus(ticket.status);

    const priorityEl = document.getElementById('ticket-priority');
    priorityEl.className = priorityBadgeClass(ticket.priority);
    priorityEl.textContent = formatPriority(ticket.priority);

    document.getElementById('ticket-assignee').textContent =
      assignee ? assignee.displayName : 'Не назначен';
    document.getElementById('ticket-author').textContent =
      author ? author.displayName : 'Неизвестен';
    document.getElementById('ticket-created-at').textContent =
      formatDateTime(ticket.createdAt);

    const canClaim =
      (project.role === 'DEVELOPER' || project.role === 'MANAGER') &&
      ticket.status === 'NEW' &&
      !ticket.assigneeId;
    claimCard.hidden = !canClaim;

    if (project.role === 'MANAGER') {
      assignCard.hidden = false;
      assignCardTitle.textContent = ticket.assigneeId
        ? 'Изменить исполнителя'
        : 'Назначение исполнителя';
      assignCurrentText.textContent = assignee
        ? `Сейчас: ${assignee.displayName}`
        : 'Сейчас: исполнитель не назначен';

      assignSelect.innerHTML = '';
      if (!ticket.assigneeId) {
        const placeholder = document.createElement('option');
        placeholder.value = '';
        placeholder.textContent = 'Выберите исполнителя...';
        placeholder.disabled = true;
        placeholder.selected = true;
        assignSelect.appendChild(placeholder);
      }

      assignableMembers.forEach((member) => {
        const opt = document.createElement('option');
        opt.value = member.userId;
        opt.textContent =
          member.userId === ctx.user.id
            ? `${member.displayName} (вы)`
            : `${member.displayName} (${formatRole(member.role)})`;
        if (ticket.assigneeId === member.userId) {
          opt.selected = true;
        }
        assignSelect.appendChild(opt);
      });

      assignHint.textContent =
        ticket.status === 'NEW' && !ticket.assigneeId
          ? 'После назначения статус тикета автоматически изменится на «В разработке».'
          : `Текущий статус «${formatStatus(ticket.status)}» сохранится.`;
    }
  }

  try {
    const [loadedProject, members, tickets] = await Promise.all([
      apiRequest(`/api/projects/${encodedProjectId}`),
      apiRequest(`/api/projects/${encodedProjectId}/members`),
      apiRequest(`/api/projects/${encodedProjectId}/tickets`),
    ]);

    project = loadedProject;
    membersById = new Map(members.map((m) => [m.userId, m]));
    assignableMembers = members.filter(
      (m) => m.role === 'MANAGER' || m.role === 'DEVELOPER'
    );

    ticket = tickets.find((t) => t.id === ticketId);
    if (!ticket) {
      pageErrorText.textContent = 'Тикет не найден в этом проекте.';
      pageError.hidden = false;
      return;
    }

    const breadcrumbProject = document.getElementById('breadcrumb-project-link');
    breadcrumbProject.href = `project.html?id=${encodedProjectId}`;
    breadcrumbProject.textContent = project.name;
    document.getElementById('breadcrumb-tickets-link').href = ticketsUrl;
    document.getElementById('back-to-tickets-link').href = ticketsUrl;

    renderTicket();
    ticketView.hidden = false;
  } catch (err) {
    if (err.status === 401) {
      window.location.replace('login.html');
      return;
    }
    pageErrorText.textContent =
      err.status === 404
        ? 'Проект или тикет не найдены.'
        : err.detail;
    pageError.hidden = false;
    return;
  }

  claimBtn.addEventListener('click', async () => {
    clearActionAlerts();
    claimBtn.disabled = true;
    claimBtn.textContent = 'Назначение...';

    try {
      ticket = await apiRequest(
        `/api/projects/${encodedProjectId}/tickets/${encodedTicketId}/claim`,
        { method: 'POST' }
      );
      renderTicket();
      actionSuccessText.textContent =
        'Вы взяли тикет в работу. Статус изменён на «В разработке».';
      actionSuccess.hidden = false;
    } catch (err) {
      if (err.status === 401) {
        window.location.replace('login.html');
        return;
      }
      actionErrorText.textContent =
        err.status === 409
          ? 'Тикет уже нельзя взять в работу (возможно, его уже взял другой разработчик).'
          : err.detail;
      actionError.hidden = false;
    } finally {
      claimBtn.disabled = false;
      claimBtn.textContent = 'Взять в разработку';
    }
  });

  assignForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearActionAlerts();

    const assigneeId = assignSelect.value;
    if (!assigneeId) {
      actionErrorText.textContent = 'Выберите исполнителя из списка.';
      actionError.hidden = false;
      return;
    }

    assignSubmitBtn.disabled = true;
    assignSubmitBtn.textContent = 'Сохранение...';

    try {
      ticket = await apiRequest(
        `/api/projects/${encodedProjectId}/tickets/${encodedTicketId}/assignee`,
        {
          method: 'PATCH',
          body: JSON.stringify({ assigneeId }),
        }
      );
      renderTicket();
      const assignee = membersById.get(ticket.assigneeId);
      actionSuccessText.textContent =
        `Исполнителем назначен: ${assignee ? assignee.displayName : 'участник'}.`;
      actionSuccess.hidden = false;
    } catch (err) {
      if (err.status === 401) {
        window.location.replace('login.html');
        return;
      }
      actionErrorText.textContent = err.detail;
      actionError.hidden = false;
    } finally {
      assignSubmitBtn.disabled = false;
      assignSubmitBtn.textContent = 'Сохранить изменения';
    }
  });
});
