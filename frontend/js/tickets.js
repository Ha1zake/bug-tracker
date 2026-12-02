document.addEventListener('DOMContentLoaded', async () => {
  const projectId = getQueryParam('projectId');
  const ctx = await initAppShell({ activeProjectId: projectId });
  if (!ctx) return;

  const pageError = document.getElementById('page-error');
  const pageErrorText = document.getElementById('page-error-text');
  const ticketsView = document.getElementById('tickets-view');

  if (!projectId) {
    pageErrorText.textContent = 'Не указан идентификатор проекта.';
    pageError.hidden = false;
    return;
  }

  const encodedId = encodeURIComponent(projectId);
  setupProjectTabs(projectId, 'tickets');

  const searchInput = document.getElementById('ticket-search');
  const statusSelect = document.getElementById('filter-status');
  const assigneeSelect = document.getElementById('filter-assignee');
  const emptyEl = document.getElementById('tickets-empty');
  const tableWrap = document.getElementById('tickets-table-wrap');
  const tbody = document.getElementById('tickets-table-body');
  const counterEl = document.getElementById('tickets-counter');

  let tickets = [];
  let membersById = new Map();

  function renderList() {
    const query = searchInput.value.trim().toLowerCase();
    const statusFilter = statusSelect.value;
    const assigneeFilter = assigneeSelect.value;

    const filtered = tickets.filter((ticket) => {
      if (query && !ticket.title.toLowerCase().includes(query)) {
        return false;
      }
      if (statusFilter && ticket.status !== statusFilter) {
        return false;
      }
      if (assigneeFilter === '__UNASSIGNED__' && ticket.assigneeId !== null) {
        return false;
      }
      if (
        assigneeFilter &&
        assigneeFilter !== '__UNASSIGNED__' &&
        ticket.assigneeId !== assigneeFilter
      ) {
        return false;
      }
      return true;
    });

    tbody.innerHTML = '';

    if (filtered.length === 0) {
      tableWrap.hidden = true;
      emptyEl.hidden = false;
      return;
    }

    emptyEl.hidden = true;
    tableWrap.hidden = false;

    filtered.forEach((ticket) => {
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

    counterEl.textContent =
      `Показано ${filtered.length} из ${tickets.length} тикетов · Нажмите на тикет, чтобы открыть`;
  }

  try {
    const [project, members, loadedTickets] = await Promise.all([
      apiRequest(`/api/projects/${encodedId}`),
      apiRequest(`/api/projects/${encodedId}/members`),
      apiRequest(`/api/projects/${encodedId}/tickets`),
    ]);

    tickets = loadedTickets;
    membersById = new Map(members.map((m) => [m.userId, m]));

    document.title = `Тикеты · ${project.name} — Баг-трекер`;
    const breadcrumbLink = document.getElementById('breadcrumb-project-link');
    breadcrumbLink.href = `project.html?id=${encodedId}`;
    breadcrumbLink.textContent = project.name;
    document.getElementById('project-name').textContent = project.name;
    document.getElementById('project-meta').textContent =
      `Участников: ${members.length} · Ваша роль: ${formatRole(project.role)}`;

    if (project.role === 'MANAGER' || project.role === 'TESTER') {
      const createBtn = document.getElementById('create-ticket-btn');
      createBtn.href = `ticket-create.html?projectId=${encodedId}`;
      createBtn.hidden = false;
    }

    document.getElementById('stat-total').textContent = String(tickets.length);
    document.getElementById('stat-new').textContent =
      String(tickets.filter((t) => t.status === 'NEW').length);
    document.getElementById('stat-in-progress').textContent =
      String(tickets.filter((t) => t.status === 'IN_PROGRESS').length);
    document.getElementById('stat-closed').textContent =
      String(tickets.filter((t) => t.status === 'CLOSED').length);

    members
      .filter((m) => m.role === 'DEVELOPER' || m.role === 'MANAGER')
      .forEach((m) => {
        const opt = document.createElement('option');
        opt.value = m.userId;
        opt.textContent = m.displayName;
        assigneeSelect.appendChild(opt);
      });

    renderList();
    ticketsView.hidden = false;
  } catch (err) {
    if (err.status === 401) {
      window.location.replace('login.html');
      return;
    }
    pageErrorText.textContent =
      err.status === 404
        ? 'Проект не найден или у вас нет к нему доступа.'
        : err.detail;
    pageError.hidden = false;
    return;
  }

  searchInput.addEventListener('input', renderList);
  statusSelect.addEventListener('change', renderList);
  assigneeSelect.addEventListener('change', renderList);
});
