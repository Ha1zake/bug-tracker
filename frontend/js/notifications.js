document.addEventListener('DOMContentLoaded', async () => {
  const ctx = await initAppShell({ activeNav: 'notifications' });
  if (!ctx) return;

  const { projects } = ctx;
  const notifications = ctx.notifications;

  const projectsMap = new Map(projects.map((p) => [p.id, p.name]));

  const projectFilter = document.getElementById('filter-project');
  projects.forEach((p) => {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = p.name;
    projectFilter.appendChild(opt);
  });

  const typeFilter = document.getElementById('filter-type');
  const tabAll = document.getElementById('tab-all');
  const tabUnread = document.getElementById('tab-unread');
  const markAllBtn = document.getElementById('mark-all-btn');
  const listEl = document.getElementById('notif-list');
  const emptyEl = document.getElementById('notif-empty');
  const footerEl = document.getElementById('notif-footer');
  const errorBox = document.getElementById('notif-error');
  const errorText = document.getElementById('notif-error-text');

  let mode = 'all';

  function getTargetUrl(n) {
    const projParam = encodeURIComponent(n.projectId);
    if (n.ticketId) {
      return `ticket.html?projectId=${projParam}&id=${encodeURIComponent(n.ticketId)}`;
    }
    return `project.html?id=${projParam}`;
  }

  async function markNotificationRead(id) {
    await apiRequest(`/api/notifications/${encodeURIComponent(id)}/read`, {
      method: 'PATCH',
    });
    const target = notifications.find((n) => n.id === id);
    if (target && !target.readAt) {
      target.readAt = new Date().toISOString();
    }
  }

  function render() {
    const unreadCount = notifications.filter((n) => !n.readAt).length;
    document.getElementById('count-all').textContent = String(notifications.length);
    document.getElementById('count-unread').textContent = String(unreadCount);
    updateNotificationsBadge(unreadCount);
    markAllBtn.hidden = unreadCount === 0;

    const selectedProject = projectFilter.value;
    const selectedType = typeFilter.value;

    const filtered = notifications.filter((n) => {
      if (mode === 'unread' && n.readAt) return false;
      if (selectedProject && n.projectId !== selectedProject) return false;
      if (selectedType && n.type !== selectedType) return false;
      return true;
    });

    listEl.innerHTML = '';

    if (filtered.length === 0) {
      emptyEl.hidden = false;
      footerEl.textContent = '';
      return;
    }

    emptyEl.hidden = true;

    filtered.forEach((n) => {
      const row = document.createElement('article');
      row.className = 'notif-row';

      const main = document.createElement('div');
      main.className = 'notif-row-main';

      const dot = document.createElement('span');
      dot.className = n.readAt ? 'notif-dot notif-dot--read' : 'notif-dot';

      const body = document.createElement('div');

      const title = document.createElement('h3');
      title.className = 'notif-row-title';
      title.textContent = formatNotificationType(n.type);

      const msg = document.createElement('p');
      msg.className = 'notif-row-message';
      msg.textContent = n.message;

      const meta = document.createElement('div');
      meta.className = 'notif-row-meta';
      meta.textContent = `${projectsMap.get(n.projectId) || 'Проект'} · ${formatDateTime(n.createdAt)}`;

      body.append(title, msg, meta);
      main.append(dot, body);

      const actions = document.createElement('div');
      actions.className = 'notif-row-actions';

      if (!n.readAt) {
        const markBtn = document.createElement('button');
        markBtn.type = 'button';
        markBtn.className = 'btn btn--secondary btn--sm';
        markBtn.textContent = 'Прочитано';
        markBtn.addEventListener('click', async () => {
          errorBox.hidden = true;
          markBtn.disabled = true;
          try {
            await markNotificationRead(n.id);
            render();
          } catch (err) {
            errorText.textContent = err.detail;
            errorBox.hidden = false;
            markBtn.disabled = false;
          }
        });
        actions.appendChild(markBtn);
      }

      const openLink = document.createElement('a');
      openLink.href = getTargetUrl(n);
      openLink.className = 'text-link';
      openLink.textContent = 'Открыть →';
      if (!n.readAt) {
        openLink.addEventListener('click', async (event) => {
          event.preventDefault();
          try {
            await markNotificationRead(n.id);
          } finally {
            window.location.href = getTargetUrl(n);
          }
        });
      }
      actions.appendChild(openLink);

      row.append(main, actions);
      listEl.appendChild(row);
    });

    footerEl.textContent = `Показано ${filtered.length} из ${notifications.length} уведомлений · Все события показаны`;
  }

  tabAll.addEventListener('click', () => {
    mode = 'all';
    tabAll.classList.add('is-active');
    tabUnread.classList.remove('is-active');
    render();
  });

  tabUnread.addEventListener('click', () => {
    mode = 'unread';
    tabUnread.classList.add('is-active');
    tabAll.classList.remove('is-active');
    render();
  });

  projectFilter.addEventListener('change', render);
  typeFilter.addEventListener('change', render);

  markAllBtn.addEventListener('click', async () => {
    errorBox.hidden = true;
    markAllBtn.disabled = true;
    markAllBtn.textContent = 'Обновление...';

    const unreadIds = notifications.filter((n) => !n.readAt).map((n) => n.id);
    try {
      await Promise.all(unreadIds.map((id) => markNotificationRead(id)));
      render();
    } catch (err) {
      errorText.textContent = err.detail;
      errorBox.hidden = false;
    } finally {
      markAllBtn.disabled = false;
      markAllBtn.textContent = 'Отметить все прочитанными';
    }
  });

  render();
});
