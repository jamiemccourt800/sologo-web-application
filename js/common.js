// Shared code used by every SoloGo page.
// Needs supabase-js (CDN) and config.js to be loaded first.

const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// Show a message in a status area. type = 'info' | 'ok' | 'error'.
// textContent (never innerHTML) so messages can't run as script.
function showStatus(el, message, type = 'info') {
  el.textContent = message;
  el.dataset.type = type;
}

// Current signed-in user, or null. Only used to decide what to show -
// the database (RLS) is what actually protects the data.
async function getUser() {
  const { data } = await db.auth.getSession();
  return data.session ? data.session.user : null;
}

// For pages that need a signed-in user: send signed-out visitors to Home.
async function requireUser() {
  const user = await getUser();
  if (!user) location.replace('index.html');
  return user;
}

// Show the Sign out button in the nav only when signed in.
function setupNav(user) {
  const btn = document.getElementById('nav-signout');
  if (!btn) return;
  btn.hidden = !user;
  btn.addEventListener('click', async () => {
    await db.auth.signOut();
    location.href = 'index.html';
  });
}
