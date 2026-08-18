import { watchAuthState, login, friendlyAuthError } from './services/auth.js';

const form = document.getElementById('loginForm');
const errorEl = document.getElementById('loginError');
const signInBtn = document.getElementById('signInBtn');

// If already signed in, skip straight to the dashboard.
watchAuthState((user) => {
  if (user) window.location.replace('/index.html');
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  errorEl.classList.remove('show');

  const email = form.email.value.trim();
  const password = form.password.value;

  if (!email || !password) {
    errorEl.textContent = 'Please enter both email and password.';
    errorEl.classList.add('show');
    return;
  }

  signInBtn.disabled = true;
  signInBtn.textContent = 'Signing in...';

  try {
    await login(email, password);
    window.location.replace('/index.html');
  } catch (err) {
    console.error('login failed:', err);
    errorEl.textContent = friendlyAuthError(err);
    errorEl.classList.add('show');
  } finally {
    signInBtn.disabled = false;
    signInBtn.textContent = 'Sign In';
  }
});
