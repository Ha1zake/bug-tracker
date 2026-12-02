const ROLE_LABELS = {
  MANAGER: 'Руководитель',
  DEVELOPER: 'Разработчик',
  TESTER: 'Тестировщик',
  UNASSIGNED: 'Участник',
};

function formatRole(role) {
  return ROLE_LABELS[role] || role;
}

function getQueryParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}

async function initAppShell({ activeProjectId = null } = {}) {
  let user;
  try {
    user = await apiRequest('/api/auth/me');
  } catch (err) {
    if (err.status === 401) {
      window.location.replace('login.html');
      return null;
    }
    throw err;
  }

  const userNameEl = document.getElementById('current-user-name');
  if (userNameEl) {
    userNameEl.textContent = user.displayName;
  }

  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      logoutBtn.disabled = true;
      try {
        await apiRequest('/api/auth/logout', { method: 'POST' });
      } finally {
        window.location.replace('login.html');
      }
    });
  }

  let projects = [];
  try {
    projects = await apiRequest('/api/projects');
  } catch (err) {
    if (err.status === 401) {
      window.location.replace('login.html');
      return null;
    }
  }

  const sidebarList = document.getElementById('sidebar-projects');
  if (sidebarList) {
    sidebarList.innerHTML = '';

    if (projects.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'sidebar-empty';
      empty.textContent = 'Нет проектов';
      sidebarList.appendChild(empty);
    } else {
      projects.forEach((project) => {
        const link = document.createElement('a');
        link.href = `project.html?id=${encodeURIComponent(project.id)}`;
        link.className = 'sidebar-link';
        if (activeProjectId && project.id === activeProjectId) {
          link.classList.add('is-active');
        }
        link.textContent = project.name;
        sidebarList.appendChild(link);
      });
    }
  }

  return { user, projects };
}

const TICKET_STATUS_LABELS = {
  NEW: 'Новый',
  IN_PROGRESS: 'В разработке',
  IN_REVIEW: 'На проверке',
  RETURNED: 'Возвращён',
  CLOSED: 'Закрыт',
};

const TICKET_PRIORITY_LABELS = {
  LOW: 'Низкий',
  MEDIUM: 'Средний',
  HIGH: 'Высокий',
  CRITICAL: 'Критический',
};

function formatStatus(status) {
  return TICKET_STATUS_LABELS[status] || status;
}

function formatPriority(priority) {
  return TICKET_PRIORITY_LABELS[priority] || priority;
}

function statusBadgeClass(status) {
  return `status-badge status-badge--${String(status || '').toLowerCase()}`;
}

function priorityBadgeClass(priority) {
  return `priority-badge priority-badge--${String(priority || '').toLowerCase()}`;
}

function formatDateTime(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  return date.toLocaleString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatShortDate(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  return date.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'short',
  });
}

function setupProjectTabs(projectId, activeTab) {
  const encodedId = encodeURIComponent(projectId);
  const map = {
    overview: { id: 'tab-overview', href: `project.html?id=${encodedId}` },
    tickets: { id: 'tab-tickets', href: `tickets.html?projectId=${encodedId}` },
    members: { id: 'tab-members', href: `members.html?projectId=${encodedId}` },
  };

  Object.entries(map).forEach(([key, cfg]) => {
    const el = document.getElementById(cfg.id);
    if (!el) return;
    el.href = cfg.href;
    el.classList.toggle('is-active', key === activeTab);
  });
}
