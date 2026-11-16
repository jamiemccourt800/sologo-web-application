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

// ---------- Icons (Tabler icon font) ----------
// Decorative icon element; hidden from screen readers because the text next to it says the same thing.
function icon(name) {
  const i = document.createElement('i');
  i.className = `ti ti-${name}`;
  i.setAttribute('aria-hidden', 'true');
  return i;
}

// Pick an activity's icon from words in its title (there is no category field).
const ACTIVITY_ICONS = [
  [/music|trad|session|gig|concert|festival/i, 'music'],
  [/museum|gallery|exhibit|castle|abbey|history|science/i, 'building-bank'],
  [/walk|hike|cliff|trail|mountain|climb|burren/i, 'trekking'],
  [/beach|swim|surf|sea|coast|kayak/i, 'swimming'],
  [/food|eat|restaurant|cafe|coffee|pub|lunch|dinner|market/i, 'tools-kitchen-2'],
  [/film|cinema|theatre|theater|show|comedy/i, 'movie'],
  [/tour|bus|boat|ferry|train|drive/i, 'map-2'],
];
function activityIcon(title) {
  const match = ACTIVITY_ICONS.find(([pattern]) => pattern.test(title));
  return match ? match[1] : 'map-pin';
}

// Square icon tile shown on the left of activity and idea cards.
function iconTile(name) {
  const tile = document.createElement('span');
  tile.className = 'icon-tile';
  tile.append(icon(name));
  return tile;
}
