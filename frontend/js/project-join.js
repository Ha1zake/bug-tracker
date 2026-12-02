document.addEventListener('DOMContentLoaded', async () => {
  const ctx = await initAppShell();
  if (!ctx) return;

  const form = document.getElementById('join-project-form');
  const codeInput = document.getElementById('inviteCode');
  const codeError = document.getElementById('error-inviteCode');
  const errorAlert = document.getElementById('form-error-alert');
  const errorAlertText = document.getElementById('form-error-text');
  const submitBtn = document.getElementById('submit-btn');

  const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  function clearErrors() {
    errorAlert.hidden = true;
    errorAlertText.textContent = '';
    codeInput.classList.remove('is-invalid');
    codeError.textContent = '';
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearErrors();

    const inviteCode = codeInput.value.trim();

    if (!inviteCode) {
      codeInput.classList.add('is-invalid');
      codeError.textContent = 'Укажите код';
      errorAlertText.textContent = 'Введите код приглашения в проект.';
      errorAlert.hidden = false;
      return;
    }

    if (!UUID_REGEX.test(inviteCode)) {
      codeInput.classList.add('is-invalid');
      codeError.textContent = 'Некорректный формат кода';
      errorAlertText.textContent =
        'Код приглашения должен быть в формате UUID. Проверьте, что скопировали его полностью.';
      errorAlert.hidden = false;
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Присоединение...';

    try {
      const project = await apiRequest('/api/projects/join', {
        method: 'POST',
        body: JSON.stringify({ inviteCode }),
      });
      window.location.replace(`project.html?id=${encodeURIComponent(project.id)}`);
    } catch (err) {
      if (err.status === 401) {
        window.location.replace('login.html');
        return;
      }
      errorAlertText.textContent =
        err.status === 404
          ? 'Проект с таким кодом не найден. Проверьте код или запросите новый у руководителя.'
          : err.detail;
      errorAlert.hidden = false;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Присоединиться';
    }
  });
});
