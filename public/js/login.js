const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
let savedTheme = '';
try {
  savedTheme = localStorage.getItem('sweacher_last_theme') || '';
} catch {
  savedTheme = '';
}
document.documentElement.dataset.theme = ['light', 'dark', 'black'].includes(savedTheme)
  ? savedTheme
  : prefersDark
    ? 'dark'
    : 'light';

const form = document.getElementById('login-form');
const userInput = document.getElementById('login-username');
const passInput = document.getElementById('login-password');
const errBox = document.getElementById('login-error');
const submitBtn = document.getElementById('login-submit');

function showError(msg) {
  errBox.textContent = msg;
  errBox.hidden = false;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  errBox.hidden = true;
  const username = userInput.value.trim();
  const password = passInput.value;

  if (!username || !password) {
    showError('Please enter both username and password.');
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'Signing in…';

  try {
    const res = await fetch('./api/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'fetch',
      },
      credentials: 'same-origin',
      body: JSON.stringify({ username, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showError(data.error || 'Could not sign in. Please try again.');
      passInput.focus();
      passInput.select();
      return;
    }
    window.location.replace('./');
  } catch {
    showError('Network error. Please check your connection and try again.');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Sign in';
  }
});
