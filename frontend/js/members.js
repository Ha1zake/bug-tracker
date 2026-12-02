document.addEventListener('DOMContentLoaded', async () => {
  const projectId = getQueryParam('projectId');
  const ctx = await initAppShell({ activeProjectId: projectId });
  if (!ctx) return;

  const pageError = document.getElementById('page-error');
  const pageErrorText = document.getElementById('page-error-text');
  const membersView = document.getElementById('members-view');

  if (!projectId) {
    pageErrorText.textContent = 'Не указан идентификатор проекта.';
    pageError.hidden = false;
    return;
  }

  const encodedId = encodeURIComponent(projectId);
  setupProjectTabs(projectId, 'members');

  const alertError = document.getElementById('members-alert-error');
  const alertErrorText = document.getElementById('members-alert-error-text');
  const alertSuccess = document.getElementById('members-alert-success');
  const searchInput = document.getElementById('member-search');
  const tbody = document.getElementById('members-table-body');
  const rolesActions = document.getElementById('roles-actions');
  const saveBtn = document.getElementById('save-roles-btn');
  const cancelBtn = document.getElementById('cancel-roles-btn');

  const ASSIGNABLE_ROLES = ['DEVELOPER', 'TESTER', 'UNASSIGNED'];

  let project = null;
  let members = [];
  const pendingChanges = new Map();

  function updateActionButtons() {
    const hasChanges = pendingChanges.size > 0;
    saveBtn.disabled = !hasChanges;
    cancelBtn.disabled = !hasChanges;
  }

  function renderTable() {
    const query = searchInput.value.trim().toLowerCase();
    const isManager = project.role === 'MANAGER';
    tbody.innerHTML = '';

    const filtered = members.filter((m) =>
      m.displayName.toLowerCase().includes(query)
    );

    if (filtered.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 2;
      td.className = 'page-subtitle';
      td.textContent = 'Участники не найдены.';
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }

    filtered.forEach((member) => {
      const tr = document.createElement('tr');

      const nameTd = document.createElement('td');
      nameTd.className = 'table-title-cell';
      nameTd.textContent = member.displayName;
      if (member.userId === ctx.user.id) {
        const tag = document.createElement('span');
        tag.className = 'you-tag';
        tag.textContent = 'Это вы';
        nameTd.appendChild(tag);
      }

      const roleTd = document.createElement('td');

      if (isManager && member.role !== 'MANAGER') {
        const select = document.createElement('select');
        select.className = 'form-select form-select--sm';
        select.setAttribute('aria-label', `Роль участника ${member.displayName}`);

        ASSIGNABLE_ROLES.forEach((roleValue) => {
          const opt = document.createElement('option');
          opt.value = roleValue;
          opt.textContent = formatRole(roleValue);
          select.appendChild(opt);
        });

        select.value = pendingChanges.get(member.userId) || member.role;
        select.addEventListener('change', () => {
          alertError.hidden = true;
          alertSuccess.hidden = true;
          if (select.value === member.role) {
            pendingChanges.delete(member.userId);
          } else {
            pendingChanges.set(member.userId, select.value);
          }
          updateActionButtons();
        });

        roleTd.appendChild(select);
      } else {
        const badge = document.createElement('span');
        badge.className = 'role-badge';
        badge.textContent = formatRole(member.role);
        roleTd.appendChild(badge);
      }

      tr.append(nameTd, roleTd);
      tbody.appendChild(tr);
    });
  }

  try {
    [project, members] = await Promise.all([
      apiRequest(`/api/projects/${encodedId}`),
      apiRequest(`/api/projects/${encodedId}/members`),
    ]);

    document.title = `Участники · ${project.name} — Баг-трекер`;
    const breadcrumbLink = document.getElementById('breadcrumb-project-link');
    breadcrumbLink.href = `project.html?id=${encodedId}`;
    breadcrumbLink.textContent = project.name;
    document.getElementById('project-subtitle').textContent =
      `${project.name} · Участников: ${members.length}`;

    if (project.role === 'MANAGER') {
      rolesActions.hidden = false;
    }

    renderTable();
    membersView.hidden = false;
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

  searchInput.addEventListener('input', renderTable);

  cancelBtn.addEventListener('click', () => {
    pendingChanges.clear();
    alertError.hidden = true;
    alertSuccess.hidden = true;
    updateActionButtons();
    renderTable();
  });

  saveBtn.addEventListener('click', async () => {
    alertError.hidden = true;
    alertSuccess.hidden = true;
    saveBtn.disabled = true;
    cancelBtn.disabled = true;
    saveBtn.textContent = 'Сохранение...';

    try {
      for (const [userId, newRole] of pendingChanges.entries()) {
        const updated = await apiRequest(
          `/api/projects/${encodedId}/members/${encodeURIComponent(userId)}/role`,
          {
            method: 'PATCH',
            body: JSON.stringify({ role: newRole }),
          }
        );
        const target = members.find((m) => m.userId === userId);
        if (target) {
          target.role = updated.role;
        }
      }

      pendingChanges.clear();
      alertSuccess.hidden = false;
      renderTable();
    } catch (err) {
      if (err.status === 401) {
        window.location.replace('login.html');
        return;
      }
      alertErrorText.textContent = err.detail;
      alertError.hidden = false;
    } finally {
      saveBtn.textContent = 'Сохранить изменения ролей';
      updateActionButtons();
    }
  });
});
