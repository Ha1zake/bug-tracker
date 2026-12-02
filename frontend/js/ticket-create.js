document.addEventListener('DOMContentLoaded', async () => {
  const projectId = getQueryParam('projectId');
  const ctx = await initAppShell({ activeProjectId: projectId });
  if (!ctx) return;

  const pageError = document.getElementById('page-error');
  const pageErrorText = document.getElementById('page-error-text');
  const createView = document.getElementById('create-ticket-view');

  if (!projectId) {
    pageErrorText.textContent = 'Не указан идентификатор проекта.';
    pageError.hidden = false;
    return;
  }

  const encodedId = encodeURIComponent(projectId);
  const ticketsUrl = `tickets.html?projectId=${encodedId}`;
  setupProjectTabs(projectId, 'tickets');

  let project;
  try {
    project = await apiRequest(`/api/projects/${encodedId}`);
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

  if (project.role !== 'MANAGER' && project.role !== 'TESTER') {
    pageErrorText.textContent =
      'Создавать баг-тикеты могут только тестировщик и руководитель проекта.';
    pageError.hidden = false;
    return;
  }

  document.title = `Новый тикет · ${project.name} — Баг-трекер`;
  const breadcrumbProject = document.getElementById('breadcrumb-project-link');
  breadcrumbProject.href = `project.html?id=${encodedId}`;
  breadcrumbProject.textContent = project.name;
  document.getElementById('breadcrumb-tickets-link').href = ticketsUrl;
  document.getElementById('project-subtitle').textContent =
    `${project.name} · Автор: ${ctx.user.displayName}`;
  document.getElementById('cancel-link').href = ticketsUrl;

  createView.hidden = false;

  const form = document.getElementById('create-ticket-form');
  const submitBtn = document.getElementById('submit-btn');
  const errorAlert = document.getElementById('form-error-alert');
  const errorAlertText = document.getElementById('form-error-text');

  const fieldNames = [
    'title',
    'description',
    'stepsToReproduce',
    'expectedResult',
    'actualResult',
    'environment',
    'priority',
  ];

  const fields = Object.fromEntries(
    fieldNames.map((name) => [name, document.getElementById(name)])
  );
  const errorLabels = Object.fromEntries(
    fieldNames.map((name) => [name, document.getElementById(`error-${name}`)])
  );

  function clearErrors() {
    errorAlert.hidden = true;
    errorAlertText.textContent = '';
    fieldNames.forEach((name) => {
      fields[name].classList.remove('is-invalid');
      errorLabels[name].textContent = '';
    });
  }

  function setFieldError(name, message) {
    if (!fields[name]) return;
    fields[name].classList.add('is-invalid');
    errorLabels[name].textContent = message;
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearErrors();

    const payload = {
      title: fields.title.value.trim(),
      description: fields.description.value.trim(),
      stepsToReproduce: fields.stepsToReproduce.value.trim(),
      expectedResult: fields.expectedResult.value.trim(),
      actualResult: fields.actualResult.value.trim(),
      environment: fields.environment.value.trim(),
      priority: fields.priority.value,
    };

    let isValid = true;
    fieldNames.forEach((name) => {
      if (!payload[name]) {
        setFieldError(name, 'Обязательное поле');
        isValid = false;
      }
    });

    if (payload.title.length > 200) {
      setFieldError('title', 'Максимум 200 символов');
      isValid = false;
    }

    if (!isValid) {
      errorAlertText.textContent =
        'Тикет не создан: заполните все обязательные поля.';
      errorAlert.hidden = false;
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Создание...';

    try {
      const created = await apiRequest(`/api/projects/${encodedId}/tickets`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      window.location.replace(
        `ticket.html?projectId=${encodedId}&ticketId=${encodeURIComponent(created.id)}`
      );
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
        Object.entries(err.errors).forEach(([field, message]) => {
          setFieldError(field, message);
        });
      }
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Создать тикет';
    }
  });
});
