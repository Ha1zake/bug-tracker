document.addEventListener('DOMContentLoaded', async () => {
  const projectId = getQueryParam('projectId');
  const ticketId = getQueryParam('id');
  const ctx = await initAppShell({ activeProjectId: projectId });
  if (!ctx) return;

  const { user } = ctx;
  const pageError = document.getElementById('page-error');
  const pageErrorText = document.getElementById('page-error-text');
  const ticketView = document.getElementById('ticket-view');
  const actionError = document.getElementById('action-error');
  const actionErrorText = document.getElementById('action-error-text');
  const actionSuccess = document.getElementById('action-success');
  const actionSuccessText = document.getElementById('action-success-text');

  if (!projectId || !ticketId) {
    pageErrorText.textContent = 'Не указан идентификатор проекта или тикета.';
    pageError.hidden = false;
    return;
  }

  const idParam = encodeURIComponent(projectId);
  const ticketParam = encodeURIComponent(ticketId);
  const ticketApiBase = `/api/projects/${idParam}/tickets/${ticketParam}`;

  let project;
  let members = [];
  let ticket;
  let attachments = [];
  let fixAttempts = [];

  try {
    const [projRes, membersRes, ticketsRes, attachmentsRes, attemptsRes] =
      await Promise.all([
        apiRequest(`/api/projects/${idParam}`),
        apiRequest(`/api/projects/${idParam}/members`),
        apiRequest(`/api/projects/${idParam}/tickets`),
        apiRequest(`${ticketApiBase}/attachments`),
        apiRequest(`${ticketApiBase}/fix-attempts`),
      ]);

    project = projRes;
    members = membersRes;
    attachments = attachmentsRes;
    fixAttempts = attemptsRes;
    ticket = ticketsRes.find((t) => t.id === ticketId);

    if (!ticket) {
      pageErrorText.textContent = 'Тикет не найден в этом проекте.';
      pageError.hidden = false;
      return;
    }
  } catch (err) {
    if (err.status === 401) {
      window.location.replace('login.html');
      return;
    }
    pageErrorText.textContent =
      err.status === 404 ? 'Проект или тикет не найден.' : err.detail;
    pageError.hidden = false;
    return;
  }

  const membersMap = buildMembersMap(members);
  const assignableMembers = members.filter(
    (m) => m.role === 'DEVELOPER' || m.role === 'MANAGER'
  );
  const canManageAttachments =
    project.role === 'TESTER' || project.role === 'MANAGER';

  const ticketsUrl = `tickets.html?projectId=${idParam}`;
  document.getElementById('breadcrumb-project-link').href = `project.html?id=${idParam}`;
  document.getElementById('breadcrumb-project-link').textContent = project.name;
  document.getElementById('breadcrumb-tickets-link').href = ticketsUrl;
  document.getElementById('back-to-tickets').href = ticketsUrl;
  document.getElementById('project-name-meta').textContent = project.name;
  document.getElementById('project-role').textContent = formatRole(project.role);

  renderProjectTabs('project-tabs', project.id, 'tickets');

  if (getQueryParam('uploadWarn') === '1') {
    actionErrorText.textContent =
      'Тикет создан, но не все вложения удалось загрузить. Вы можете прикрепить их ниже.';
    actionError.hidden = false;
  }

  function clearFeedback() {
    actionError.hidden = true;
    actionSuccess.hidden = true;
  }

  function showError(message) {
    actionSuccess.hidden = true;
    actionErrorText.textContent = message;
    actionError.hidden = false;
  }

  function showSuccess(message) {
    actionError.hidden = true;
    actionSuccessText.textContent = message;
    actionSuccess.hidden = false;
  }

  function getMemberName(userId) {
    if (!userId) return 'Не назначен';
    const member = membersMap.get(userId);
    return member ? member.displayName : 'Участник проекта';
  }

  function renderAttachments() {
    const listEl = document.getElementById('attachments-list');
    const emptyEl = document.getElementById('attachments-empty');
    const uploadBox = document.getElementById('attachment-upload-box');
    const uploadBtn = document.getElementById('upload-attachment-btn');

    document.getElementById('attachments-count').textContent = String(attachments.length);
    listEl.innerHTML = '';

    if (attachments.length === 0) {
      emptyEl.hidden = false;
    } else {
      emptyEl.hidden = true;
      attachments.forEach((att) => {
        const item = document.createElement('div');
        item.className = 'attachment-item';

        const meta = document.createElement('div');
        meta.className = 'attachment-meta';

        const name = document.createElement('span');
        name.className = 'attachment-name';
        name.textContent = att.fileName;

        const size = document.createElement('span');
        size.className = 'attachment-size';
        size.textContent = `${formatFileSize(att.sizeBytes)} · ${att.mediaType}`;

        meta.append(name, size);

        const downloadLink = document.createElement('a');
        downloadLink.className = 'btn btn--secondary btn--sm';
        downloadLink.href = `${ticketApiBase}/attachments/${encodeURIComponent(att.id)}/download`;
        downloadLink.textContent = 'Скачать';

        item.append(meta, downloadLink);
        listEl.appendChild(item);
      });
    }

    uploadBox.hidden = !canManageAttachments;
    if (canManageAttachments) {
      uploadBtn.disabled = attachments.length >= MAX_ATTACHMENTS_COUNT;
      uploadBtn.textContent =
        attachments.length >= MAX_ATTACHMENTS_COUNT
          ? 'Достигнут лимит (10 файлов)'
          : '+ Прикрепить файл';
    }
  }

  function renderFixAttempts() {
    const listEl = document.getElementById('attempts-list');
    const emptyEl = document.getElementById('attempts-empty');
    document.getElementById('attempts-count').textContent = String(fixAttempts.length);
    listEl.innerHTML = '';

    if (fixAttempts.length === 0) {
      emptyEl.hidden = false;
      return;
    }

    emptyEl.hidden = true;

    fixAttempts.forEach((attempt) => {
      const card = document.createElement('article');
      card.className = 'attempt-card';

      const header = document.createElement('div');
      header.className = 'attempt-header';

      const release = document.createElement('span');
      release.className = 'attempt-release';
      release.textContent = `Релиз ${attempt.releaseVersion}`;

      const meta = document.createElement('span');
      meta.className = 'attempt-meta';
      meta.textContent = `${getMemberName(attempt.authorId)} · ${formatDateTime(attempt.submittedAt)}`;

      header.append(release, meta);

      const summary = document.createElement('p');
      summary.className = 'ticket-field-text';
      summary.style.marginBottom = '10px';
      summary.textContent = attempt.summary;

      const linksUl = document.createElement('ul');
      linksUl.className = 'attempt-links';
      (attempt.links || []).forEach((url) => {
        const li = document.createElement('li');
        if (isSafeHttpUrl(url)) {
          const a = document.createElement('a');
          a.href = url;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.textContent = url;
          li.appendChild(a);
        } else {
          li.textContent = url;
        }
        linksUl.appendChild(li);
      });

      card.append(header, summary, linksUl);

      if (attempt.review) {
        const rev = attempt.review;
        const reviewBox = document.createElement('div');
        reviewBox.className = rev.approved
          ? 'review-box review-box--approved'
          : 'review-box review-box--returned';

        const revHeader = document.createElement('div');
        revHeader.className = 'review-box-header';

        const revStatus = document.createElement('span');
        revStatus.textContent = rev.approved
          ? 'Проверено · Исправление принято'
          : 'Возвращено на доработку';

        const revMeta = document.createElement('span');
        revMeta.style.fontWeight = '500';
        revMeta.style.fontSize = '12px';
        revMeta.textContent = `${getMemberName(rev.reviewerId)} · ${formatDateTime(rev.reviewedAt)}`;

        revHeader.append(revStatus, revMeta);
        reviewBox.appendChild(revHeader);

        if (rev.returnReason) {
          const reason = document.createElement('p');
          reason.style.margin = '4px 0 0';
          reason.style.whiteSpace = 'pre-wrap';
          reason.textContent = rev.returnReason;
          reviewBox.appendChild(reason);
        }

        card.appendChild(reviewBox);
      }

      listEl.appendChild(card);
    });
  }

  function renderTicketState() {
    document.title = `${ticket.title} — ${project.name}`;
    document.getElementById('ticket-title').textContent = ticket.title;
    document.getElementById('ticket-description').textContent = ticket.description;
    document.getElementById('ticket-steps').textContent = ticket.stepsToReproduce;
    document.getElementById('ticket-expected').textContent = ticket.expectedResult;
    document.getElementById('ticket-actual').textContent = ticket.actualResult;
    document.getElementById('ticket-environment').textContent = ticket.environment;

    const statusContainer = document.getElementById('meta-status');
    statusContainer.innerHTML = '';
    statusContainer.appendChild(
      createPill(formatStatus(ticket.status), `status-${ticket.status}`)
    );

    const priorityContainer = document.getElementById('meta-priority');
    priorityContainer.innerHTML = '';
    priorityContainer.appendChild(
      createPill(formatPriority(ticket.priority), `priority-${ticket.priority}`)
    );

    const isAssignee = ticket.assigneeId === user.id;
    document.getElementById('assignee-self-badge').hidden = !isAssignee;
    document.getElementById('meta-author').textContent = getMemberName(ticket.authorId);
    document.getElementById('meta-assignee').textContent = getMemberName(ticket.assigneeId);
    document.getElementById('meta-due-date').textContent = formatDate(ticket.dueDate);
    document.getElementById('meta-created').textContent = formatDateTime(ticket.createdAt);

    const canClaim =
      (project.role === 'DEVELOPER' || project.role === 'MANAGER') &&
      ticket.status === 'NEW' &&
      !ticket.assigneeId;
    document.getElementById('claim-panel').hidden = !canClaim;

    const managePanel = document.getElementById('manage-panel');
    if (project.role === 'MANAGER') {
      document.getElementById('manage-panel-title').textContent = ticket.assigneeId
        ? 'Исполнитель и дедлайн'
        : 'Назначение и дедлайн';
      document.getElementById('manage-current-text').textContent =
        `Исполнитель: ${getMemberName(ticket.assigneeId)} · Дедлайн: ${formatDate(ticket.dueDate)}`;

      const assigneeSelect = document.getElementById('assignee-select');
      assigneeSelect.innerHTML = '';

      const emptyOpt = document.createElement('option');
      emptyOpt.value = '';
      emptyOpt.textContent = ticket.assigneeId ? '— Без изменений —' : 'Не назначен';
      assigneeSelect.appendChild(emptyOpt);

      assignableMembers.forEach((m) => {
        const opt = document.createElement('option');
        opt.value = m.userId;
        opt.textContent = `${m.displayName} (${formatRole(m.role)})`;
        if (ticket.assigneeId === m.userId) {
          opt.selected = true;
        }
        assigneeSelect.appendChild(opt);
      });

      document.getElementById('due-date-input').value = ticket.dueDate || '';
      managePanel.hidden = false;
    } else {
      managePanel.hidden = true;
    }

    const returnPanel = document.getElementById('return-reason-panel');
    const latestAttempt = fixAttempts[0] || null;
    if (
      ticket.status === 'RETURNED' &&
      latestAttempt &&
      latestAttempt.review &&
      !latestAttempt.review.approved
    ) {
      const rev = latestAttempt.review;
      document.getElementById('return-reason-meta').textContent =
        `${getMemberName(rev.reviewerId)} · ${formatDateTime(rev.reviewedAt)} · Релиз ${latestAttempt.releaseVersion}`;
      document.getElementById('return-reason-text').textContent = rev.returnReason || '';
      returnPanel.hidden = false;
    } else {
      returnPanel.hidden = true;
    }

    const canSubmitFix =
      isAssignee &&
      (ticket.status === 'IN_PROGRESS' || ticket.status === 'RETURNED');
    document.getElementById('submit-fix-panel').hidden = !canSubmitFix;

    const reviewPanel = document.getElementById('review-fix-panel');
    const canReview =
      (project.role === 'TESTER' || project.role === 'MANAGER') &&
      ticket.status === 'IN_REVIEW' &&
      latestAttempt &&
      !latestAttempt.review;

    if (canReview) {
      const preview = document.getElementById('latest-attempt-preview');
      preview.innerHTML = '';

      const addRow = (keyText, valueNode) => {
        const row = document.createElement('div');
        row.className = 'info-row';
        const key = document.createElement('span');
        key.className = 'info-key';
        key.textContent = keyText;
        row.append(key, valueNode);
        preview.appendChild(row);
      };

      const relVal = document.createElement('span');
      relVal.className = 'info-value';
      relVal.textContent = latestAttempt.releaseVersion;
      addRow('Релиз', relVal);

      const sumVal = document.createElement('span');
      sumVal.className = 'info-value';
      sumVal.textContent = latestAttempt.summary;
      addRow('Исправление', sumVal);

      const linksWrap = document.createElement('div');
      linksWrap.className = 'info-value';
      (latestAttempt.links || []).forEach((url, idx) => {
        if (idx > 0) linksWrap.appendChild(document.createElement('br'));
        if (isSafeHttpUrl(url)) {
          const a = document.createElement('a');
          a.href = url;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.className = 'text-link';
          a.textContent = url;
          linksWrap.appendChild(a);
        } else {
          linksWrap.appendChild(document.createTextNode(url));
        }
      });
      addRow('Ссылки', linksWrap);

      reviewPanel.hidden = false;
    } else {
      reviewPanel.hidden = true;
    }
  }

  const fileInput = document.getElementById('attachment-file-input');
  const uploadBtn = document.getElementById('upload-attachment-btn');

  uploadBtn.addEventListener('click', () => fileInput.click());

  fileInput.addEventListener('change', async () => {
    clearFeedback();
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (!file) return;

    const validationMsg = validateAttachmentFile(file);
    if (validationMsg) {
      showError(validationMsg);
      return;
    }

    uploadBtn.disabled = true;
    uploadBtn.textContent = 'Загрузка...';

    try {
      const formData = new FormData();
      formData.append('file', file);
      const uploaded = await apiUpload(`${ticketApiBase}/attachments`, formData);
      attachments.push(uploaded);
      attachments.sort((a, b) => a.fileName.localeCompare(b.fileName));
      renderAttachments();
      showSuccess(`Файл «${uploaded.fileName}» прикреплён к тикету.`);
    } catch (err) {
      if (err.status === 401) {
        window.location.replace('login.html');
        return;
      }
      showError(err.detail);
      renderAttachments();
    }
  });

  const claimBtn = document.getElementById('claim-btn');
  claimBtn.addEventListener('click', async () => {
    clearFeedback();
    claimBtn.disabled = true;
    claimBtn.textContent = 'Назначение...';

    try {
      ticket = await apiRequest(`${ticketApiBase}/claim`, { method: 'POST' });
      renderTicketState();
      showSuccess('Вы взяли тикет в разработку.');
    } catch (err) {
      if (err.status === 401) {
        window.location.replace('login.html');
        return;
      }
      showError(
        err.status === 409 ? 'Тикет уже занят другим исполнителем.' : err.detail
      );
    } finally {
      claimBtn.disabled = false;
      claimBtn.textContent = 'Взять в разработку';
    }
  });

  document.getElementById('manage-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    clearFeedback();

    const selectedAssignee = document.getElementById('assignee-select').value;
    const selectedDueDate = document.getElementById('due-date-input').value;

    const assigneeChanged =
      Boolean(selectedAssignee) && selectedAssignee !== (ticket.assigneeId || '');
    const dueDateChanged =
      Boolean(selectedDueDate) && selectedDueDate !== (ticket.dueDate || '');

    if (!assigneeChanged && !dueDateChanged) {
      showError('Выберите нового исполнителя или укажите дату дедлайна.');
      return;
    }

    const saveBtn = document.getElementById('manage-save-btn');
    saveBtn.disabled = true;
    saveBtn.textContent = 'Сохранение...';

    try {
      if (assigneeChanged) {
        ticket = await apiRequest(`${ticketApiBase}/assignee`, {
          method: 'PATCH',
          body: JSON.stringify({ assigneeId: selectedAssignee }),
        });
      }
      if (dueDateChanged) {
        ticket = await apiRequest(`${ticketApiBase}/dueDate`, {
          method: 'POST',
          body: JSON.stringify({ dueDate: selectedDueDate }),
        });
      }
      renderTicketState();
      showSuccess('Параметры тикета обновлены.');
    } catch (err) {
      if (err.status === 401) {
        window.location.replace('login.html');
        return;
      }
      showError(err.detail);
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Сохранить изменения';
    }
  });

  document.getElementById('submit-fix-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    clearFeedback();

    const summary = document.getElementById('fix-summary').value.trim();
    const releaseVersion = document.getElementById('fix-release').value.trim();
    const linksRaw = document.getElementById('fix-links').value;
    const links = linksRaw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    if (!summary) {
      showError('Опишите, что было исправлено.');
      return;
    }
    if (!releaseVersion || releaseVersion.length > 100) {
      showError('Укажите версию релиза (до 100 символов).');
      return;
    }
    if (links.length === 0 || links.some((url) => !isSafeHttpUrl(url))) {
      showError(
        'Укажите хотя бы одну корректную ссылку (начинается с http:// или https://, без пробелов).'
      );
      return;
    }

    const submitFixBtn = document.getElementById('submit-fix-btn');
    submitFixBtn.disabled = true;
    submitFixBtn.textContent = 'Отправка...';

    try {
      ticket = await apiRequest(`${ticketApiBase}/fix-attempts`, {
        method: 'POST',
        body: JSON.stringify({ summary, releaseVersion, links }),
      });
      fixAttempts = await apiRequest(`${ticketApiBase}/fix-attempts`);
      document.getElementById('submit-fix-form').reset();
      renderFixAttempts();
      renderTicketState();
      showSuccess('Исправление передано на проверку.');
    } catch (err) {
      if (err.status === 401) {
        window.location.replace('login.html');
        return;
      }
      showError(err.detail);
    } finally {
      submitFixBtn.disabled = false;
      submitFixBtn.textContent = 'Передать на проверку';
    }
  });

  async function handleReview(approved) {
    clearFeedback();
    const latestAttempt = fixAttempts[0];
    if (!latestAttempt) {
      showError('Нет попытки исправления для проверки.');
      return;
    }

    const reasonInput = document.getElementById('review-reason');
    const returnReason = reasonInput.value.trim();

    if (!approved && !returnReason) {
      showError('При возврате на доработку необходимо указать причину.');
      return;
    }

    const approveBtn = document.getElementById('approve-fix-btn');
    const returnBtn = document.getElementById('return-fix-btn');
    approveBtn.disabled = true;
    returnBtn.disabled = true;

    try {
      const attemptParam = encodeURIComponent(latestAttempt.attemptId);
      ticket = await apiRequest(`${ticketApiBase}/fix-attempts/${attemptParam}/review`, {
        method: 'POST',
        body: JSON.stringify({
          approved,
          returnReason: approved ? null : returnReason,
        }),
      });
      fixAttempts = await apiRequest(`${ticketApiBase}/fix-attempts`);
      reasonInput.value = '';
      renderFixAttempts();
      renderTicketState();
      showSuccess(
        approved
          ? 'Исправление подтверждено. Тикет закрыт.'
          : 'Тикет возвращён на доработку.'
      );
    } catch (err) {
      if (err.status === 401) {
        window.location.replace('login.html');
        return;
      }
      showError(err.detail);
    } finally {
      approveBtn.disabled = false;
      returnBtn.disabled = false;
    }
  }

  document.getElementById('approve-fix-btn').addEventListener('click', () => handleReview(true));
  document.getElementById('return-fix-btn').addEventListener('click', () => handleReview(false));

  renderAttachments();
  renderFixAttempts();
  renderTicketState();
  ticketView.hidden = false;
});
