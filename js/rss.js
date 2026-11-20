// Discover page (F3): live ideas from Google Alerts RSS (Atom) feeds.
// The browser can't read Google's feeds directly (no CORS), so it calls SoloGo's
// AWS proxy (API Gateway -> Lambda, see aws/rss-proxy) at RSS_API_URL from config.js.

const $ = (id) => document.getElementById(id);
const statusEl = $('status');

// Keys must match the Lambda's FEEDS allow-list; labels describe each Google Alert
// (lower case: they are read inside the sentence "Show me [events in Galway]").
const FEEDS = [
  { key: 'dublin', label: 'things to do in Dublin' },
  { key: 'galway', label: 'events in Galway' },
  { key: 'solo', label: 'solo travel in Ireland' },
  { key: 'free', label: 'free events in Ireland' },
];

const CACHE_PREFIX = 'sologo-rss-';           // sessionStorage: one copy of each feed per browser session
const FEED_CHOICE_KEY = 'sologo-feed';        // sessionStorage: last feed picked
const PENDING_IDEA_KEY = 'sologo-pending-idea'; // sessionStorage: idea handed to My Trip
const LAST_TRIP_KEY = 'sologo-last-trip';     // localStorage: shared with My Trip

let ideas = [];        // parsed items of the current feed
let feedFailed = false;
let hasTrips = false;
let loadCount = 0;     // ignores a slow response if the user has already picked another feed
let savedLinks = new Set(); // source links of ideas already saved in the chosen trip
let savedCount = 0;         // ignores a slow response if the user has already picked another trip

// Browser storage can be blocked (e.g. private mode), so every access is wrapped.
const storage = {
  get(store, key) { try { return store.getItem(key); } catch { return null; } },
  set(store, key, value) { try { store.setItem(key, value); return true; } catch { return false; } },
};

// ---------- Fetch (through the proxy) ----------
async function fetchFeedXml(key) {
  let res;
  try {
    res = await fetch(`${RSS_API_URL}?feed=${encodeURIComponent(key)}`, { signal: AbortSignal.timeout(10000) });
  } catch (err) {
    throw new Error(err.name === 'TimeoutError'
      ? 'The feed took too long to load. Please press Refresh.'
      : 'Could not reach the feed service. Check your connection and press Refresh.');
  }
  if (!res.ok) throw new Error(`The feed service returned an error (HTTP ${res.status}). Please try again later.`);
  return res.text();
}

// ---------- Parse (Atom XML -> plain objects) ----------
// Google puts HTML inside the text (e.g. "<b>Dublin</b>", "&#39;"). Parsing it as HTML in an
// inert document and keeping only the text removes the tags and decodes the entities.
// Scripts in a DOMParser document never run.
function htmlToText(html) {
  return new DOMParser().parseFromString(html, 'text/html').body.textContent.replace(/\s+/g, ' ').trim();
}

// Google wraps every link as https://www.google.com/url?...&url=<real link>; return the real link.
// Only http(s) links are allowed (blocks javascript: and other schemes).
function realLink(href) {
  try {
    let url = new URL(href);
    if (url.hostname.endsWith('google.com') && url.pathname === '/url' && url.searchParams.get('url')) {
      url = new URL(url.searchParams.get('url'));
    }
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

function parseFeed(xml) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.querySelector('parsererror') || doc.documentElement.localName !== 'feed') {
    throw new Error('This feed could not be read. Please try another feed or try again later.');
  }
  return [...doc.getElementsByTagName('entry')].map((entry) => {
    const text = (tag) => entry.getElementsByTagName(tag)[0]?.textContent || '';
    const link = realLink(entry.getElementsByTagName('link')[0]?.getAttribute('href') || '');
    return {
      title: htmlToText(text('title')),
      snippet: htmlToText(text('content')),
      link,
      source: link ? new URL(link).hostname.replace(/^www\./, '') : '',
      published: text('published'),
    };
  }).filter((idea) => idea.title && idea.link);
}

// ---------- Load a feed (from the session cache, or the network) ----------
async function loadFeed(key, { refresh = false } = {}) {
  const thisLoad = ++loadCount;
  const cached = refresh ? null : JSON.parse(storage.get(sessionStorage, CACHE_PREFIX + key) || 'null');

  if (cached) {
    try { return showIdeas(parseFeed(cached.xml), cached.fetchedAt, true); }
    catch { /* damaged copy: fetch a fresh one below */ }
  }

  showStatus(statusEl, 'Loading ideas…', 'info');
  $('refresh').disabled = true;
  showLoading($('idea-list'));
  $('ideas-empty').hidden = true;
  $('feed-info').textContent = '';
  try {
    const xml = await fetchFeedXml(key);
    const items = parseFeed(xml); // parse before saving, so a broken feed is never cached
    if (thisLoad !== loadCount) return;
    doneLoading($('idea-list'));
    const fetchedAt = Date.now();
    storage.set(sessionStorage, CACHE_PREFIX + key, JSON.stringify({ xml, fetchedAt }));
    showStatus(statusEl, '');
    showIdeas(items, fetchedAt, false);
  } catch (err) {
    if (thisLoad !== loadCount) return;
    doneLoading($('idea-list'));
    ideas = [];
    feedFailed = true;
    $('feed-info').textContent = '';
    renderIdeas();
    showStatus(statusEl, err.message, 'error');
  } finally {
    if (thisLoad === loadCount) $('refresh').disabled = false;
  }
}

let updatedText = '';
function showIdeas(items, fetchedAt, fromCache) {
  ideas = items;
  feedFailed = false;
  const time = new Date(fetchedAt).toLocaleTimeString('en-IE', { hour: '2-digit', minute: '2-digit' });
  updatedText = `updated at ${time}${fromCache ? ' (kept for this session, press Refresh for the latest)' : ''}`;
  renderIdeas();
}

// ---------- Show (with keyword search over the loaded ideas, no network) ----------
function renderIdeas() {
  const query = $('keyword').value.trim();
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const list = ideas.filter((idea) => {
    const text = `${idea.title} ${idea.snippet} ${idea.source}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });

  $('idea-list').replaceChildren(...list.map(ideaCard));

  const empty = $('ideas-empty');
  empty.hidden = feedFailed || list.length > 0;
  empty.textContent = ideas.length === 0
    ? 'No ideas in this feed yet. Google adds items as news is published, so try another feed or check back later.'
    : `No ideas match "${query}". Try a different word.`;

  if (!feedFailed) {
    const count = words.length && ideas.length ? `Showing ${list.length} of ${ideas.length} ideas` : `${ideas.length} idea${ideas.length === 1 ? '' : 's'}`;
    $('feed-info').textContent = `${count}, ${updatedText}`;
  }
}

function formatDate(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('en-IE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

// createElement + textContent only, so a headline containing HTML or <script> is shown as text.
function ideaCard(idea) {
  const li = document.createElement('li');
  li.className = 'activity idea';
  const body = document.createElement('div');
  body.className = 'activity-body';

  const title = document.createElement('h3');
  title.textContent = idea.title;

  const meta = document.createElement('p');
  meta.className = 'activity-meta';
  const source = document.createElement('span');
  source.append(icon('world'), idea.source);
  meta.append(source);
  const when = formatDate(idea.published);
  if (when) {
    const date = document.createElement('span');
    date.append(icon('clock'), when);
    meta.append(date);
  }

  body.append(title, meta);

  if (idea.snippet) {
    const snippet = document.createElement('p');
    snippet.textContent = idea.snippet;
    body.append(snippet);
  }

  // Quiet actions: an outlined Save button and a plain Read article link (design refine)
  const actions = document.createElement('div');
  actions.className = 'card-actions idea-actions';

  // Already in the chosen trip: show a label instead of a second Save button (no duplicates)
  let save;
  if (savedLinks.has(idea.link)) {
    save = document.createElement('span');
    save.className = 'saved-label';
    save.append(icon('check'), 'Saved in this trip');
  } else {
    save = document.createElement('button');
    save.type = 'button';
    save.append(icon('bookmark-plus'), 'Save to trip');
    save.setAttribute('aria-label', `Save to trip: ${idea.title}`);
    save.disabled = !hasTrips;
    save.addEventListener('click', () => saveIdea(idea));
  }

  const read = document.createElement('a');
  read.className = 'action-link';
  read.href = idea.link;
  read.target = '_blank';
  read.rel = 'noopener noreferrer';
  read.append(icon('external-link'), 'Read article');
  read.setAttribute('aria-label', `Read article: ${idea.title} (opens in a new tab)`);

  actions.append(save, read);
  body.append(actions);

  li.append(body);
  return li;
}

// ---------- Save to trip ----------
// Hand the idea to My Trip, which pre-fills its activity form. The user adds duration,
// cost and energy and saves it as a normal activity (so filtering and distance work on it).
function saveIdea(idea) {
  const tripId = $('save-trip').value;
  if (!hasTrips || !tripId) return;
  const ok = storage.set(sessionStorage, PENDING_IDEA_KEY,
    JSON.stringify({ tripId, title: idea.title.slice(0, 120), url: idea.link, source: idea.source }));
  if (!ok) return showStatus(statusEl, 'Your browser blocked saving this idea. Please allow site data and try again.', 'error');
  storage.set(localStorage, LAST_TRIP_KEY, tripId); // My Trip opens on this trip
  location.href = 'trip.html';
}

// Which ideas are already in the chosen trip? One small query (links only), protected by RLS.
// If it fails, every idea simply keeps its Save button.
async function loadSavedLinks(tripId) {
  const thisLoad = ++savedCount;
  const { data, error } = await db.from('activities')
    .select('source_url').eq('trip_id', tripId).not('source_url', 'is', null);
  if (thisLoad !== savedCount) return;
  savedLinks = new Set(error ? [] : data.map((row) => row.source_url));
  renderIdeas();
}

async function loadTrips() {
  const select = $('save-trip');
  const { data, error } = await db.from('trips').select('id, name').order('created_at');
  if (error) {
    select.replaceChildren(new Option('Could not load your trips'));
    return showStatus(statusEl, `Could not load your trips: ${error.message}`, 'error');
  }
  if (data.length === 0) {
    select.replaceChildren(new Option('No trips yet'));
    $('no-trips-hint').hidden = false;
    return;
  }
  select.replaceChildren(...data.map((t) => new Option(t.name, t.id))); // Option() sets text safely
  const last = storage.get(localStorage, LAST_TRIP_KEY);
  if (data.some((t) => t.id === last)) select.value = last;
  select.disabled = false;
  hasTrips = true;
  renderIdeas(); // enable the Save buttons
  await loadSavedLinks(select.value);
}

// ---------- Start ----------
(async () => {
  const user = await requireUser();
  if (!user) return;
  setupNav(user);

  const feedSelect = $('feed-select');
  feedSelect.replaceChildren(...FEEDS.map((f) => new Option(f.label, f.key)));
  const lastFeed = storage.get(sessionStorage, FEED_CHOICE_KEY);
  if (FEEDS.some((f) => f.key === lastFeed)) feedSelect.value = lastFeed;

  feedSelect.addEventListener('change', () => {
    storage.set(sessionStorage, FEED_CHOICE_KEY, feedSelect.value);
    loadFeed(feedSelect.value);
  });
  $('keyword').addEventListener('input', renderIdeas);
  $('refresh').addEventListener('click', () => loadFeed(feedSelect.value, { refresh: true }));
  $('save-trip').addEventListener('change', (e) => {
    storage.set(localStorage, LAST_TRIP_KEY, e.target.value);
    savedLinks = new Set(); // until the new trip's links arrive
    renderIdeas();
    loadSavedLinks(e.target.value);
  });
  $('feed-form').addEventListener('submit', (e) => e.preventDefault()); // Enter must not reload the page

  await Promise.all([loadTrips(), loadFeed(feedSelect.value)]);
})();
