document.addEventListener('DOMContentLoaded', async () => {
  const projectId = getQueryParam('projectId') || getQueryParam('id');
  const ctx = await initAppShell({ activeProjectId: projectId });
  if (!ctx) return;

  const { user } = ctx;
  const pageError = document.getElementById('page-error');
  const pageErrorText = document.getElementById('page-error-text');
  const createView = document.getElementById('create-ticket-view');

  if (!projectId) {
    pageErrorText.textContent = 'Не указан идентификатор проекта.';
    pageError.hidden = false;
    return;
  }

  const idParam = encodeURIComponent(projectId);
  let project;

  try {
    project = await apiRequest(`/api/projects/${idParam}`);
  } catch (err) {
    if (err.status === 401) {
      window.location.replace('login.html');
      return;
    }
    pageErrorText.textContent =
      err.status === 404 ? 'Проект не найден.' : err.detail;
    pageError.hidden = false;
    return;
  }

  if (project.role !== 'TESTER' && project.role !== 'MANAGER') {
    pageErrorText.textContent =
      'Создавать баг-тикеты могут только тестировщик и руководитель проекта.';
    pageError.hidden = false;
    return;
  }

  const ticketsUrl = `tickets.html?projectId=${idParam}`;
  document.title = `Новый тикет · ${project.name} — Баг-трекер`;
  document.getElementById('breadcrumb-project-link').href = `project.html?id=${idParam}`;
  document.getElementById('breadcrumb-project-link').textContent = project.name;
  document.getElementById('breadcrumb-tickets-link').href = ticketsUrl;
  document.getElementById('cancel-link').href = ticketsUrl;
  document.getElementById('project-name-meta').textContent = project.name;
  document.getElementById('author-name-meta').textContent = user.displayName;

  setupProjectTabs(project.id, 'tickets');

  const form = document.getElementById('create-ticket-form');
  const submitBtn = document.getElementById('submit-btn');
  const errorAlert = document.getElementById('form-error-alert');
  const errorAlertText = document.getElementById('form-error-text');

  const attachmentsInput = document.getElementById('attachments-input');
  const addAttachmentBtn = document.getElementById('add-attachment-btn');
  const pendingList = document.getElementById('pending-attachments');
  const attachmentsError = document.getElementById('error-attachments');

  const selectedFiles = [];

  const fieldNames = [
    'title',
    'description',
    'stepsToReproduce',
    'expectedResult',
    'actualResult',
    'environment',
    'priority',
  ];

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
      size.textContent = formatFileSize(file.size);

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
  }

  addAttachmentBtn.addEventListener('click', () => attachmentsInput.click());

  attachmentsInput.addEventListener('change', () => {
    attachmentsError.textContent = '';
    const files = Array.from(attachmentsInput.files || []);
    attachmentsInput.value = '';

    for (const file of files) {
      if (selectedFiles.length >= MAX_ATTACHMENTS_COUNT) {
        attachmentsError.textContent = `Максимум ${MAX_ATTACHMENTS_COUNT} файлов.`;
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

    const payload = {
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
      if (!payload[name]) {
        showFieldError(name, 'Обязательное поле не заполнено');
        isValid = false;
      }
    });

    if (payload.title.length > 200) {
      showFieldError('title', 'Максимум 200 символов');
      isValid = false;
    }

    if (!isValid) {
      errorAlertText.textContent =
        'Тикет не создан: заполните обязательные поля. Остальные введённые сведения и вложения сохранены в форме.';
      errorAlert.hidden = false;
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Создание тикета...';

    try {
      const created = await apiRequest(`/api/projects/${idParam}/tickets`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      const ticketParam = encodeURIComponent(created.id);
      const failedUploads = [];

      if (selectedFiles.length > 0) {
        submitBtn.textContent = 'Загрузка вложений...';
        for (const file of selectedFiles) {
          const formData = new FormData();
          formData.append('file', file);
          try {
            await apiUpload(
              `/api/projects/${idParam}/tickets/${ticketParam}/attachments`,
              formData
            );
          } catch (uploadErr) {
            failedUploads.push(file.name);
          }
        }
      }

      const nextUrl = `ticket.html?projectId=${idParam}&id=${ticketParam}` +
        (failedUploads.length > 0 ? '&uploadWarn=1' : '');
      window.location.replace(nextUrl);
    } catch (err) {
      if (err.status === 401) {
        window.location.replace('login.html');
        return;
      }
      errorAlertText.textContent =
        err.status === 403
          ? 'Недостаточно прав для создания тикета.'
          : err.detail;
      errorAlert.hidden = false;

      if (err.errors) {
        Object.entries(err.errors).forEach(([field, msg]) => {
          showFieldError(field, msg);
        });
      }
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Создать тикет';
    }
  });

  createView.hidden = false;
});
