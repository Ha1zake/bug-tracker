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

function updateNotificationsBadge(unreadCount) {
  const badge = document.getElementById('topbar-notif-badge');
  if (!badge) return;
  badge.textContent = String(unreadCount);
  badge.classList.toggle('notif-badge--zero', unreadCount === 0);
}

async function initAppShell({ activeProjectId = null, activeNav = null } = {}) {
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

  const mainNav = document.querySelector('.sidebar > .sidebar-nav');
  if (mainNav && !mainNav.querySelector('a[href="notifications.html"]')) {
    const notifNavLink = document.createElement('a');
    notifNavLink.href = 'notifications.html';
    notifNavLink.className = 'sidebar-link';
    if (activeNav === 'notifications') {
      notifNavLink.classList.add('is-active');
    }
    notifNavLink.textContent = 'Уведомления';
    mainNav.appendChild(notifNavLink);
  }

  const topbar = document.querySelector('.topbar');
  if (topbar && !document.getElementById('topbar-notif-link')) {
    const notifLink = document.createElement('a');
    notifLink.id = 'topbar-notif-link';
    notifLink.href = 'notifications.html';
    notifLink.className = 'topbar-notif';
    notifLink.textContent = 'Уведомления ';

    const badge = document.createElement('span');
    badge.id = 'topbar-notif-badge';
    badge.className = 'notif-badge notif-badge--zero';
    badge.textContent = '0';

    notifLink.appendChild(badge);
    topbar.insertBefore(notifLink, topbar.firstChild);
  }

  let projects = [];
  let notifications = [];
  try {
    [projects, notifications] = await Promise.all([
      apiRequest('/api/projects'),
      apiRequest('/api/notifications'),
    ]);
  } catch (err) {
    if (err.status === 401) {
      window.location.replace('login.html');
      return null;
    }
  }

  const unreadCount = notifications.filter((n) => !n.readAt).length;
  updateNotificationsBadge(unreadCount);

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

  return { user, projects, notifications };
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

const ALLOWED_ATTACHMENT_EXTENSIONS = ['png', 'jpg', 'jpeg', 'pdf', 'txt', 'log'];
const MAX_ATTACHMENT_SIZE = 20 * 1024 * 1024;
const MAX_ATTACHMENTS_COUNT = 10;

const NOTIFICATION_TYPE_LABELS = {
  TICKET_CREATED: 'Новый баг-тикет в проекте',
  TICKET_ASSIGNED: 'Вам назначили задание',
  FIX_ACCEPTED: 'Исправление принято',
  FIX_RETURNED: 'Тикет возвращён на доработку',
  ROLE_CHANGED: 'Ваша роль изменена',
};

function formatNotificationType(type) {
  return NOTIFICATION_TYPE_LABELS[type] || type;
}

function formatDate(isoDate) {
  if (!isoDate) return 'Не установлен';
  const parts = String(isoDate).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return date.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

function validateAttachmentFile(file) {
  if (!file || file.size === 0) {
    return 'Файл пустой.';
  }
  if (file.size > MAX_ATTACHMENT_SIZE) {
    return `Файл «${file.name}» превышает лимит 20 МБ.`;
  }
  const dot = file.name.lastIndexOf('.');
  const ext = dot > 0 ? file.name.slice(dot + 1).toLowerCase() : '';
  if (!ALLOWED_ATTACHMENT_EXTENSIONS.includes(ext)) {
    return `Недопустимый формат «${file.name}». Разрешены: PNG, JPG, PDF, TXT, LOG.`;
  }
  return null;
}

function isSafeHttpUrl(url) {
  return /^https?:\/\/\S+$/.test(url);
}
