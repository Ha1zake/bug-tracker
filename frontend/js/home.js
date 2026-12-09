document.addEventListener('DOMContentLoaded', async () => {
  const ctx = await initAppShell({ activeNav: 'home' });
  if (!ctx) return;

  const { user, projects, notifications } = ctx;
  const projectsMap = new Map(projects.map((p) => [p.id, p.name]));

  document.getElementById('greeting-title').textContent =
    `Здравствуйте, ${user.displayName}`;
  document.getElementById('projects-count').textContent = String(projects.length);

  const ticketBatches = await Promise.all(
    projects.map((p) =>
      apiRequest(`/api/projects/${encodeURIComponent(p.id)}/tickets`).catch(() => [])
    )
  );

  const emptyEl = document.getElementById('projects-empty');
  const gridEl = document.getElementById('projects-grid');

  if (projects.length === 0) {
    emptyEl.hidden = false;
  } else {
    projects.forEach((project, idx) => {
      const projTickets = ticketBatches[idx] || [];
      const inProgress = projTickets.filter((t) => t.status === 'IN_PROGRESS').length;

      const card = document.createElement('article');
      card.className = 'project-card';

      const body = document.createElement('div');
      const top = document.createElement('div');
      top.className = 'project-card-top';

      const title = document.createElement('h3');
      title.className = 'project-card-title';
      title.textContent = project.name;

      const badge = document.createElement('span');
      badge.className = 'role-badge';
      badge.textContent = `Ваша роль: ${formatRole(project.role)}`;

      top.append(title, badge);
      body.appendChild(top);

      const desc = document.createElement('p');
      desc.className = 'project-card-desc';
      desc.textContent = project.description || 'Описание не указано';
      body.appendChild(desc);

      const footer = document.createElement('div');
      footer.className = 'project-card-footer';

      const stats = document.createElement('span');
      stats.textContent = `Тикетов: ${projTickets.length} · В разработке: ${inProgress}`;

      const openLink = document.createElement('a');
      openLink.className = 'text-link';
      openLink.href = `project.html?id=${encodeURIComponent(project.id)}`;
      openLink.textContent = 'Открыть проект →';

      footer.append(stats, openLink);
      card.append(body, footer);
      gridEl.appendChild(card);
    });
  }

  const myTicketsList = document.getElementById('my-tickets-list');
  const myTicketsEmpty = document.getElementById('my-tickets-empty');

  const myTickets = ticketBatches
    .flat()
    .filter((t) => t.assigneeId === user.id && t.status !== 'CLOSED')
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  document.getElementById('my-tickets-count').textContent = String(myTickets.length);

  if (myTickets.length === 0) {
    myTicketsEmpty.hidden = false;
  } else {
    myTickets.slice(0, 6).forEach((ticket) => {
      const item = document.createElement('article');
      item.className = 'compact-item';

      const info = document.createElement('div');
      const title = document.createElement('p');
      title.className = 'compact-item-title';
      title.textContent = ticket.title;

      const meta = document.createElement('p');
      meta.className = 'compact-item-meta';
      const projName = projectsMap.get(ticket.projectId) || 'Проект';
      meta.textContent = `${projName} · Исполнитель: ${user.displayName} · Дедлайн: ${formatDate(ticket.dueDate)}`;

      info.append(title, meta);

      const right = document.createElement('div');
      right.className = 'compact-item-right';
      right.appendChild(createStatusBadge(ticket.status));

      const link = document.createElement('a');
      link.className = 'text-link';
      link.href = `ticket.html?projectId=${encodeURIComponent(ticket.projectId)}&id=${encodeURIComponent(ticket.id)}`;
      link.textContent = 'Открыть тикет →';
      right.appendChild(link);

      item.append(info, right);
      myTicketsList.appendChild(item);
    });
  }

  const unreadNotifs = notifications.filter((n) => !n.readAt);
  const notifsList = document.getElementById('unread-notifs-list');
  const notifsEmpty = document.getElementById('unread-notifs-empty');

  document.getElementById('unread-notifs-count').textContent =
    String(unreadNotifs.length);

  if (unreadNotifs.length === 0) {
    notifsEmpty.hidden = false;
  } else {
    unreadNotifs.slice(0, 4).forEach((n) => {
      const item = document.createElement('article');
      item.className = 'compact-item';

      const info = document.createElement('div');
      const title = document.createElement('p');
      title.className = 'compact-item-title';
      title.textContent = formatNotificationType(n.type);

      const meta = document.createElement('p');
      meta.className = 'compact-item-meta';
      meta.textContent = `${n.message} · ${projectsMap.get(n.projectId) || 'Проект'}`;

      info.append(title, meta);

      const targetUrl = n.ticketId
        ? `ticket.html?projectId=${encodeURIComponent(n.projectId)}&id=${encodeURIComponent(n.ticketId)}`
        : `project.html?id=${encodeURIComponent(n.projectId)}`;

      const link = document.createElement('a');
      link.className = 'text-link';
      link.href = targetUrl;
      link.textContent = 'Открыть →';
      link.addEventListener('click', async (event) => {
        event.preventDefault();
        try {
          await apiRequest(`/api/notifications/${encodeURIComponent(n.id)}/read`, {
            method: 'PATCH',
          });
        } finally {
          window.location.href = targetUrl;
        }
      });

      item.append(info, link);
      notifsList.appendChild(item);
    });
  }
});
