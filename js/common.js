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
    await finishToast(); // complete a pending delete while still signed in
    await db.auth.signOut();
    location.href = 'index.html';
  });
}

// ---------- Toast with an optional action button (used for Undo) ----------
// One live region exists from page load, so screen readers announce each toast.
// Only one toast at a time: a new toast (or finishToast) ends the old one first,
// which runs its onExpire. The timer pauses while the mouse is over the toast or
// keyboard focus is inside it (WCAG 2.2.1 timing adjustable); Escape ends it early.
// If focus was inside when it closes, focus moves to returnFocus (not lost).
const toastRegion = document.createElement('div');
toastRegion.className = 'toast-region';
toastRegion.setAttribute('role', 'status');
toastRegion.setAttribute('aria-live', 'polite');
document.body.append(toastRegion);
let activeToast = null;

// Returns the onExpire promise (if any), so callers can wait for it to finish.
function finishToast() { return activeToast ? activeToast.finish() : undefined; }

function showToast(message, { actionLabel, onAction, onExpire, returnFocus, duration = 6000 } = {}) {
  finishToast();
  const el = document.createElement('div');
  el.className = 'toast';
  const text = document.createElement('span');
  text.textContent = message;
  el.append(text);

  let done = false, timer = null, remaining = duration, startedAt = 0;
  let hovered = false, focused = false;
  const close = () => {
    done = true;
    clearTimeout(timer);
    const hadFocus = el.contains(document.activeElement);
    el.remove();
    activeToast = null;
    if (hadFocus && returnFocus) returnFocus.focus();
  };
  const toast = {
    finish() { if (done) return; close(); return onExpire ? onExpire() : undefined; }, // time ran out, or replaced
    act()    { if (done) return; close(); if (onAction) onAction(); }, // action button pressed
  };
  const run = () => { startedAt = Date.now(); timer = setTimeout(toast.finish, remaining); };
  const update = () => { // pause while hovered or focused, otherwise count down
    if (done) return;
    if (timer) { clearTimeout(timer); timer = null; remaining -= Date.now() - startedAt; }
    if (!hovered && !focused) run();
  };
  el.addEventListener('mouseenter', () => { hovered = true; update(); });
  el.addEventListener('mouseleave', () => { hovered = false; update(); });
  el.addEventListener('focusin', () => { focused = true; update(); });
  el.addEventListener('focusout', (e) => { if (!el.contains(e.relatedTarget)) { focused = false; update(); } });
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape') toast.finish(); });

  let button = null;
  if (actionLabel) {
    button = document.createElement('button');
    button.type = 'button';
    button.textContent = actionLabel;
    button.addEventListener('click', toast.act);
    el.append(button);
  }
  toastRegion.append(el);
  activeToast = toast;
  run();
  return { toast, button };
}

// Leaving or hiding the page ends the toast, so a pending action is not lost.
document.addEventListener('visibilitychange', () => { if (document.hidden) finishToast(); });

// Clicking a link to another SoloGo page while a toast shows: finish its action
// first (e.g. the pending delete), then go. Otherwise the browser cancels the
// request as the page closes. New-tab links and modified clicks are left alone.
document.addEventListener('click', async (e) => {
  const link = e.target.closest('a[href]');
  if (!activeToast || !link || link.target === '_blank' || link.origin !== location.origin
      || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  await finishToast();
  location.href = link.href;
});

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

// ---------- Loading placeholders ----------
// Grey shimmering cards shown in a list while its data loads. They are hidden
// from screen readers (aria-hidden); the list is marked aria-busy and the status
// area still says "Loading…" in words.
function skeletonCards(count = 3) {
  return Array.from({ length: count }, () => {
    const li = document.createElement('li');
    li.className = 'activity skeleton';
    li.setAttribute('aria-hidden', 'true');
    const tile = document.createElement('span');
    tile.className = 'icon-tile';
    const body = document.createElement('div');
    body.className = 'activity-body';
    body.append(...['title', '', 'short'].map((size) => {
      const bar = document.createElement('span');
      bar.className = `skeleton-bar ${size}`.trim();
      return bar;
    }));
    li.append(tile, body);
    return li;
  });
}

function showLoading(listEl, count) {
  listEl.setAttribute('aria-busy', 'true');
  listEl.replaceChildren(...skeletonCards(count));
}

function doneLoading(listEl) { listEl.removeAttribute('aria-busy'); }

// Square icon tile shown on the left of activity and idea cards.
function iconTile(name) {
  const tile = document.createElement('span');
  tile.className = 'icon-tile';
  tile.append(icon(name));
  return tile;
}
