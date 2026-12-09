document.addEventListener('DOMContentLoaded', async () => {
  const projectId = getQueryParam('projectId');
  const ticketId = getQueryParam('id') || getQueryParam('ticketId');
  const ctx = await initAppShell({ activeProjectId: projectId });
  if (!ctx) return;

  const pageError = document.getElementById('page-error');
  const pageErrorText = document.getElementById('page-error-text');
  const editView = document.getElementById('edit-ticket-view');

  if (!projectId || !ticketId) {
    pageErrorText.textContent = 'Не указан идентификатор проекта или тикета.';
    pageError.hidden = false;
    return;
  }

  const idParam = encodeURIComponent(projectId);
  const ticketParam = encodeURIComponent(ticketId);
  const ticketApiBase = `/api/projects/${idParam}/tickets/${ticketParam}`;
  const ticketUrl = `ticket.html?projectId=${idParam}&id=${ticketParam}`;
  const ticketsUrl = `tickets.html?projectId=${idParam}`;

  let project;
  let members = [];
  let ticket;
  let existingAttachments = [];

  try {
    const [projRes, membersRes, ticketsRes, attachmentsRes] = await Promise.all([
      apiRequest(`/api/projects/${idParam}`),
      apiRequest(`/api/projects/${idParam}/members`),
      apiRequest(`/api/projects/${idParam}/tickets`),
      apiRequest(`${ticketApiBase}/attachments`),
    ]);

    project = projRes;
    members = membersRes;
    existingAttachments = attachmentsRes;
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

  if (project.role !== 'TESTER' && project.role !== 'MANAGER') {
    pageErrorText.textContent =
      'Редактировать тикет могут только тестировщик и руководитель проекта.';
    pageError.hidden = false;
    return;
  }

  if (ticket.status === 'CLOSED') {
    pageErrorText.textContent = 'Закрытый тикет нельзя редактировать.';
    pageError.hidden = false;
    return;
  }

  const membersMap = buildMembersMap(members);
  const author = membersMap.get(ticket.authorId);

  document.title = `Редактирование · ${ticket.title} — Баг-трекер`;
  document.getElementById('breadcrumb-project-link').href = `project.html?id=${idParam}`;
  document.getElementById('breadcrumb-project-link').textContent = project.name;
  document.getElementById('breadcrumb-tickets-link').href = ticketsUrl;
  document.getElementById('breadcrumb-ticket-link').href = ticketUrl;
  document.getElementById('breadcrumb-ticket-link').textContent = ticket.title;
  document.getElementById('cancel-link').href = ticketUrl;
  document.getElementById('project-name-meta').textContent = project.name;
  document.getElementById('author-name-meta').textContent =
    author ? author.displayName : 'Участник проекта';

  setupProjectTabs(project.id, 'tickets');

  const fieldNames = [
    'title',
    'description',
    'stepsToReproduce',
    'expectedResult',
    'actualResult',
    'environment',
    'priority',
  ];

  document.getElementById('title').value = ticket.title;
  document.getElementById('description').value = ticket.description;
  document.getElementById('stepsToReproduce').value = ticket.stepsToReproduce;
  document.getElementById('expectedResult').value = ticket.expectedResult;
  document.getElementById('actualResult').value = ticket.actualResult;
  document.getElementById('environment').value = ticket.environment;
  document.getElementById('priority').value = ticket.priority;

  const form = document.getElementById('edit-ticket-form');
  const submitBtn = document.getElementById('submit-btn');
  const errorAlert = document.getElementById('form-error-alert');
  const errorAlertText = document.getElementById('form-error-text');

  const existingList = document.getElementById('existing-attachments');
  const pendingList = document.getElementById('pending-attachments');
  const attachmentsInput = document.getElementById('attachments-input');
  const addAttachmentBtn = document.getElementById('add-attachment-btn');
  const attachmentsError = document.getElementById('error-attachments');

  const selectedFiles = [];

  function updateAttachmentButtonState() {
    const total = existingAttachments.length + selectedFiles.length;
    addAttachmentBtn.disabled = total >= MAX_ATTACHMENTS_COUNT;
    addAttachmentBtn.textContent =
      total >= MAX_ATTACHMENTS_COUNT
        ? 'Достигнут лимит (10 файлов)'
        : 'Прикрепить файл';
  }

  function renderExistingAttachments() {
    existingList.innerHTML = '';
    existingAttachments.forEach((att) => {
      const item = document.createElement('div');
      item.className = 'attachment-item';

      const meta = document.createElement('div');
      meta.className = 'attachment-meta';

      const name = document.createElement('span');
      name.className = 'attachment-name';
      name.textContent = att.fileName;

      const size = document.createElement('span');
      size.className = 'attachment-size';
      size.textContent = `${formatFileSize(att.sizeBytes)} · уже прикреплён`;

      meta.append(name, size);

      const downloadLink = document.createElement('a');
      downloadLink.className = 'btn btn--secondary btn--sm';
      downloadLink.href = `${ticketApiBase}/attachments/${encodeURIComponent(att.id)}/download`;
      downloadLink.textContent = 'Скачать';

      item.append(meta, downloadLink);
      existingList.appendChild(item);
    });
    updateAttachmentButtonState();
  }

  function renderPendingFiles() {
    pendingList.innerHTML = '';
    selectedFiles.forEach((file, index) => {
      const item = document.createElement('div');
      item.className = 'attachment-item';

      const meta = document.createElement('div');
      meta.className = 'attachment-meta';

      const name = document.createElement('span');
      name.className = 'attachment-name';
      name.textContent = file.name;

      const size = document.createElement('span');
      size.className = 'attachment-size';
      size.textContent = `${formatFileSize(file.size)} · новый файл`;

      meta.append(name, size);

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'btn btn--secondary btn--sm';
      removeBtn.textContent = 'Удалить';
      removeBtn.addEventListener('click', () => {
        selectedFiles.splice(index, 1);
        attachmentsError.textContent = '';
        renderPendingFiles();
      });

      item.append(meta, removeBtn);
      pendingList.appendChild(item);
    });
    updateAttachmentButtonState();
  }

  addAttachmentBtn.addEventListener('click', () => attachmentsInput.click());

  attachmentsInput.addEventListener('change', () => {
    attachmentsError.textContent = '';
    const files = Array.from(attachmentsInput.files || []);
    attachmentsInput.value = '';

    for (const file of files) {
      if (existingAttachments.length + selectedFiles.length >= MAX_ATTACHMENTS_COUNT) {
        attachmentsError.textContent = `К тикету можно прикрепить не более ${MAX_ATTACHMENTS_COUNT} файлов.`;
        break;
      }
      const validationMsg = validateAttachmentFile(file);
      if (validationMsg) {
        attachmentsError.textContent = validationMsg;
        continue;
      }
      selectedFiles.push(file);
    }

    renderPendingFiles();
  });

  function clearErrors() {
    errorAlert.hidden = true;
    errorAlertText.textContent = '';
    attachmentsError.textContent = '';
    fieldNames.forEach((name) => {
      document.getElementById(name).classList.remove('is-invalid');
      document.getElementById(`error-${name}`).textContent = '';
    });
  }

  function showFieldError(name, message) {
    const input = document.getElementById(name);
    const label = document.getElementById(`error-${name}`);
    if (input) input.classList.add('is-invalid');
    if (label) label.textContent = message;
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearErrors();

    const currentValues = {
      title: document.getElementById('title').value.trim(),
      description: document.getElementById('description').value.trim(),
      stepsToReproduce: document.getElementById('stepsToReproduce').value.trim(),
      expectedResult: document.getElementById('expectedResult').value.trim(),
      actualResult: document.getElementById('actualResult').value.trim(),
      environment: document.getElementById('environment').value.trim(),
      priority: document.getElementById('priority').value,
    };

    let isValid = true;
    fieldNames.forEach((name) => {
      if (!currentValues[name]) {
        showFieldError(name, 'Обязательное поле не заполнено');
        isValid = false;
      }
    });

    if (currentValues.title.length > 200) {
      showFieldError('title', 'Максимум 200 символов');
      isValid = false;
    }

    if (!isValid) {
      errorAlertText.textContent =
        'Изменения не сохранены: заполните все обязательные поля.';
      errorAlert.hidden = false;
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const patchPayload = {};
    fieldNames.forEach((name) => {
      if (currentValues[name] !== ticket[name]) {
        patchPayload[name] = currentValues[name];
      }
    });

    const hasFieldChanges = Object.keys(patchPayload).length > 0;
    const hasNewFiles = selectedFiles.length > 0;

    if (!hasFieldChanges && !hasNewFiles) {
      errorAlertText.textContent =
        'Вы не внесли изменений. Отредактируйте поля тикета или прикрепите новый файл.';
      errorAlert.hidden = false;
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Сохранение...';

    try {
      if (hasFieldChanges) {
        await apiRequest(ticketApiBase, {
          method: 'PATCH',
          body: JSON.stringify(patchPayload),
        });
      }

      const failedUploads = [];
      if (hasNewFiles) {
        submitBtn.textContent = 'Загрузка вложений...';
        for (const file of selectedFiles) {
          const formData = new FormData();
          formData.append('file', file);
          try {
            await apiUpload(`${ticketApiBase}/attachments`, formData);
          } catch (uploadErr) {
            failedUploads.push(file.name);
          }
        }
      }

      const nextUrl = ticketUrl + (failedUploads.length > 0 ? '&uploadWarn=1' : '');
      window.location.replace(nextUrl);
    } catch (err) {
      if (err.status === 401) {
        window.location.replace('login.html');
        return;
      }
      errorAlertText.textContent =
        err.status === 403
          ? 'Недостаточно прав для редактирования тикета.'
          : err.status === 409
            ? 'Закрытый тикет нельзя редактировать.'
            : err.detail;
      errorAlert.hidden = false;
      window.scrollTo({ top: 0, behavior: 'smooth' });

      if (err.errors) {
        Object.entries(err.errors).forEach(([field, msg]) => {
          showFieldError(field, msg);
        });
      }
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Сохранить изменения';
    }
  });

  renderExistingAttachments();
  editView.hidden = false;
});
