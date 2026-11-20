// Home page: sign in, create account, show signed-in state.

const form = document.getElementById('auth-form');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const signinBtn = document.getElementById('signin-btn');
const signupBtn = document.getElementById('signup-btn');
const statusEl = document.getElementById('auth-status');

// Browser checks are for usability only - Supabase validates again on the server.
function validate() {
  if (!emailInput.checkValidity()) {
    showStatus(statusEl, 'Please enter a valid email address.', 'error');
    emailInput.focus();
    return false;
  }
  if (passwordInput.value.length < 8) {
    showStatus(statusEl, 'Password must be at least 8 characters.', 'error');
    passwordInput.focus();
    return false;
  }
  return true;
}

function setBusy(busy) {
  signinBtn.disabled = busy;
  signupBtn.disabled = busy;
}

// Sign in, then go to My Trip
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!validate()) return;
  setBusy(true);
  showStatus(statusEl, 'Signing in…', 'info');

  const { error } = await db.auth.signInWithPassword({
    email: emailInput.value.trim(),
    password: passwordInput.value,
  });
  passwordInput.value = '';
  if (passwordInput.type === 'text') togglePassword.click();
  setBusy(false);

  if (error) return showStatus(statusEl, `Sign in failed: ${error.message}`, 'error');
  location.href = 'trip.html';
});

// Create account. If email confirmation is on, Supabase returns no session yet.
signupBtn.addEventListener('click', async () => {
  if (!validate()) return;
  setBusy(true);
  showStatus(statusEl, 'Creating account…', 'info');

  const { data, error } = await db.auth.signUp({
    email: emailInput.value.trim(),
    password: passwordInput.value,
    options: { emailRedirectTo: `${location.origin}/trip.html` },
  });
  passwordInput.value = '';
  setBusy(false);

  if (error) return showStatus(statusEl, `Could not create account: ${error.message}`, 'error');
  if (data.session) return (location.href = 'trip.html');
  showStatus(statusEl, 'Account created. Check your email for a confirmation link, then sign in.', 'ok');
});

// Show / hide the password (easier to check on a phone keyboard)
const togglePassword = document.getElementById('toggle-password');
togglePassword.addEventListener('click', () => {
  const show = passwordInput.type === 'password';
  passwordInput.type = show ? 'text' : 'password';
  togglePassword.setAttribute('aria-pressed', String(show));
  togglePassword.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  togglePassword.querySelector('.ti').className = `ti ti-${show ? 'eye-off' : 'eye'}`;
  passwordInput.focus();
});

// On load: show the right section
(async () => {
  const user = await getUser();
  setupNav(user);
  if (user) {
    document.getElementById('user-email').textContent = user.email;
    document.getElementById('signed-in').hidden = false;
  } else {
    document.getElementById('signed-out').hidden = false;
  }
})();
