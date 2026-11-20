// My Trip page: create/select trips; add, edit and delete activities.
// All activities for a trip are loaded with ONE query and kept in memory,
// so later filtering (S8) needs no extra requests.

const $ = (id) => document.getElementById(id);
const statusEl = $('status');

const ENERGY_LABELS = { 1: 'Low', 2: 'Medium', 3: 'High' };
const BOOKING_LABELS = { not_booked: 'Not booked', booked: 'Booked' };

let trips = [];          // the user's trips
let activities = [];     // activities of the selected trip
let currentTripId = null;
let editingId = null;    // activity being edited, or null when adding
let distanceMode = null; // F2: null = normal order, otherwise { here: { lat, lng, accuracy } }

// Remember the last trip picked on this device (convenience only).
const LAST_TRIP_KEY = 'sologo-last-trip';
function rememberTrip(id) { try { localStorage.setItem(LAST_TRIP_KEY, id); } catch {} }
function lastTrip() { try { return localStorage.getItem(LAST_TRIP_KEY); } catch { return null; } }

// ---------- Trips ----------

async function loadTrips() {
  showStatus(statusEl, 'Loading your trips…', 'info');
  // Placeholders: a bar where the trip picker goes, and cards in the activity list
  $('trip-loading').hidden = false;
  $('activities-card').hidden = false;
  showActivityPlaceholders();
  const { data, error } = await db.from('trips').select('id, name, notes, trip_date').order('created_at');
  $('trip-loading').hidden = true;
  doneLoading($('activity-list')); // loadActivities shows its own placeholders next
  if (error) {
    $('activities-card').hidden = true;
    return showStatus(statusEl, `Could not load trips: ${error.message}`, 'error');
  }
  showStatus(statusEl, '');
  trips = data;

  if (trips.length === 0) return showNewTripForm(true);

  const saved = lastTrip();
  currentTripId = trips.some((t) => t.id === saved) ? saved : trips[0].id;
  renderTripPicker();
  await loadActivities();
}

// Hero band subtitle: current trip name and how many activities it has
function updateHero() {
  const trip = trips.find((t) => t.id === currentTripId);
  const n = activities.length;
  $('hero-trip').textContent = trip
    ? `${trip.name}, ${n} activit${n === 1 ? 'y' : 'ies'}`
    : 'Create your first trip to start saving activity ideas.';
  // Count beside the Activities heading (the hero band is hidden on this page)
  $('activity-count').textContent = n ? `${n} saved` : '';
}

function renderTripPicker() {
  const select = $('trip-select');
  select.replaceChildren(...trips.map((t) => {
    const opt = document.createElement('option');
    opt.value = t.id;
    opt.textContent = t.name;
    return opt;
  }));
  select.value = currentTripId;
  const trip = trips.find((t) => t.id === currentTripId);
  $('trip-notes').textContent = trip?.notes || '';
  $('trip-date').value = trip?.trip_date || '';
  $('trip-picker').hidden = false;
  $('trip-form').hidden = true;
  $('activities-card').hidden = false;
}

function showNewTripForm(noTrips = false) {
  $('trip-form').hidden = false;
  $('no-trips-msg').hidden = !noTrips;
  $('cancel-new-trip').hidden = noTrips;
  $('trip-picker').hidden = true;
  if (noTrips) {
    $('activities-card').hidden = true;
    currentTripId = null;
    updateHero();
  }
  $('trip-name').focus();
}

$('trip-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = $('trip-name').value.trim();
  if (!name) return showStatus(statusEl, 'Please give the trip a name.', 'error');

  showStatus(statusEl, 'Creating trip…', 'info');
  // owner_id is filled in by the database (default auth.uid())
  const { data, error } = await db.from('trips')
    .insert({ name, notes: $('trip-notes-input').value.trim() || null, trip_date: $('trip-date-input').value || null })
    .select('id, name, notes, trip_date').single();
  if (error) return showStatus(statusEl, `Could not create trip: ${error.message}`, 'error');

  trips.push(data);
  currentTripId = data.id;
  rememberTrip(data.id);
  $('trip-form').reset();
  activities = [];
  renderTripPicker();
  refreshWeather();
  showStatus(statusEl, `Trip "${data.name}" created.`, 'ok');
});

// ---------- Share a trip (Web Share API: a native device feature, LO3) ----------
// Shares plain text, not a link: RLS keeps every trip private, so a link would show
// nothing to anyone else. Phones open their own share menu (WhatsApp, email, ...);
// browsers without Web Share copy the same text to the clipboard instead.
function tripShareText(trip) {
  const lines = [`${trip.name} (SoloGo trip)`];
  if (trip.notes) lines.push(trip.notes);
  lines.push('');
  if (activities.length === 0) lines.push('No activities saved yet.');
  activities.forEach((a, i) => {
    const cost = Number(a.cost_eur) === 0 ? 'Free' : `€${Number(a.cost_eur).toFixed(2)}`;
    lines.push(`${i + 1}. ${a.title} - ${a.duration_mins} min, ${cost}, ${ENERGY_LABELS[a.energy]} energy`);
    if (a.address) lines.push(`   ${a.address}`);
  });
  return lines.join('\n');
}

$('share-trip').addEventListener('click', async () => {
  const trip = trips.find((t) => t.id === currentTripId);
  if (!trip) return;
  const data = { title: trip.name, text: tripShareText(trip) };

  if (navigator.share && (!navigator.canShare || navigator.canShare(data))) {
    try {
      // No "shared" message: some phones (tested: Android) finish this call as soon as
      // the share menu opens, before the user picks an app. The menu is the feedback.
      await navigator.share(data);
      return showStatus(statusEl, '');
    } catch (err) {
      if (err.name === 'AbortError') return showStatus(statusEl, ''); // user closed the share menu
      // any other share error: fall back to the clipboard below
    }
  }
  try {
    await navigator.clipboard.writeText(data.text);
    showStatus(statusEl, 'Trip copied. Paste it into a message or email to share it.', 'ok');
  } catch {
    showStatus(statusEl, 'Sharing is not available in this browser. Please try another browser.', 'error');
  }
});

// Options menus (<details class="menu">: the trip header and each activity).
// Close after a choice, on Escape, or on a click elsewhere; only one open at a time.
document.addEventListener('click', (e) => {
  document.querySelectorAll('details.menu[open]').forEach((m) => {
    if (!m.contains(e.target) || e.target.closest('.menu-list button')) m.open = false;
  });
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  const m = e.target.closest && e.target.closest('details.menu[open]');
  if (m) { m.open = false; m.querySelector('summary').focus(); }
});

$('show-new-trip').addEventListener('click', () => showNewTripForm(false));
$('cancel-new-trip').addEventListener('click', () => { $('trip-form').reset(); renderTripPicker(); });

$('trip-select').addEventListener('change', async (e) => {
  finishToast(); // complete any pending delete before the list changes
  currentTripId = e.target.value;
  rememberTrip(currentTripId);
  resetActivityForm();
  renderTripPicker();
  await loadActivities();
});

$('delete-trip').addEventListener('click', async () => {
  const trip = trips.find((t) => t.id === currentTripId);
  if (!trip || !confirm(`Delete "${trip.name}" and all its activities? This cannot be undone.`)) return;
  finishToast();

  showStatus(statusEl, 'Deleting trip…', 'info');
  const { error } = await db.from('trips').delete().eq('id', trip.id);
  if (error) return showStatus(statusEl, `Could not delete trip: ${error.message}`, 'error');

  trips = trips.filter((t) => t.id !== trip.id);
  showStatus(statusEl, `Trip "${trip.name}" deleted.`, 'ok');
  if (trips.length === 0) { activities = []; return showNewTripForm(true); }
  currentTripId = trips[0].id;
  rememberTrip(currentTripId);
  renderTripPicker();
  await loadActivities();
});

// ---------- Activities ----------

// Placeholder cards; hide the "empty" messages and the filter until real data arrives
function showActivityPlaceholders() {
  showLoading($('activity-list'));
  ['activities-empty', 'filter-empty', 'filter-form', 'normal-order'].forEach((id) => { $(id).hidden = true; });
  $('filter-count').textContent = '';
  $('distance-note').textContent = '';
}

async function loadActivities() {
  showStatus(statusEl, 'Loading activities…', 'info');
  showActivityPlaceholders();
  const { data, error } = await db.from('activities')
    .select('*').eq('trip_id', currentTripId).order('created_at');
  doneLoading($('activity-list'));
  if (error) {
    $('activity-list').replaceChildren();
    return showStatus(statusEl, `Could not load activities: ${error.message}`, 'error');
  }
  showStatus(statusEl, '');
  activities = data;
  distanceMode = null; // a different trip starts in normal order
  refreshWeather();    // draws the list now, then again when the forecast arrives
}

// ---------- Trip date + weather (enhancement) ----------
// The date saves as soon as it changes (RLS: only the owner can update the trip).
$('trip-date').addEventListener('change', async (e) => {
  const trip = trips.find((t) => t.id === currentTripId);
  if (!trip) return;
  const tripDate = e.target.value || null;
  showStatus(statusEl, 'Saving trip date…', 'info');
  const { error } = await db.from('trips').update({ trip_date: tripDate }).eq('id', trip.id);
  if (error) {
    e.target.value = trip.trip_date || ''; // put the saved value back
    return showStatus(statusEl, `Could not save the trip date: ${error.message}`, 'error');
  }
  trip.trip_date = tripDate;
  showStatus(statusEl, tripDate ? 'Trip date saved.' : 'Trip date removed.', 'ok');
  refreshWeather();
});

let weatherByActivity = new Map(); // activity id -> { code, maxTemp, rainChance }
let weatherRun = 0;                // ignores a slow forecast if the trip or date changed

const WEATHER_NOTES = {
  past: 'This trip date has passed, so there is no forecast.',
  far: 'Weather forecast available closer to the date (up to 16 days ahead).',
};

// Forecast for the trip date, one badge per activity with a usable address.
// Addresses use the same cached Google lookup as Sort by distance; all places
// go to Open-Meteo in ONE request. Nothing runs unless the date is within range.
async function refreshWeather() {
  const thisRun = ++weatherRun;
  weatherByActivity = new Map();
  const trip = trips.find((t) => t.id === currentTripId);
  const range = forecastRange(trip?.trip_date);
  $('weather-note').textContent = WEATHER_NOTES[range] || '';
  renderActivities();

  const withAddress = activities.filter((a) => a.address);
  if (range !== 'ok' || withAddress.length === 0) return;

  try {
    $('weather-note').textContent = 'Getting the weather forecast…';
    const lookups = await Promise.allSettled([...new Set(withAddress.map((a) => a.address))].map(geocodeAddress));
    const lookupFailed = lookups.some((r) => r.status === 'rejected'); // e.g. Google's daily quota reached
    const located = withAddress
      .map((a) => ({ a, place: cachedPlace(a.address) }))
      .filter((x) => x.place && 'lat' in x.place);
    if (thisRun !== weatherRun) return;
    if (located.length === 0) {
      // Only blame the addresses when Google actually answered for them
      $('weather-note').textContent = lookupFailed
        ? 'The weather forecast is not available right now. Please try again later.'
        : 'No activity address could be found, so there is no forecast.';
      return;
    }
    const days = await fetchForecast(located.map((x) => x.place), trip.trip_date);
    if (thisRun !== weatherRun) return;
    located.forEach((x, i) => weatherByActivity.set(x.a.id, days[i]));
    // Midday, so a time-zone offset can never move the date to the day before
    const when = new Date(`${trip.trip_date}T12:00`)
      .toLocaleDateString('en-IE', { weekday: 'long', day: 'numeric', month: 'long' });
    $('weather-note').textContent = `Weather forecast for ${when} (Open-Meteo).`;
    renderActivities();
  } catch {
    if (thisRun === weatherRun) $('weather-note').textContent = 'The weather forecast is not available right now.';
  }
}

// Build each card with createElement + textContent so user text can't run as script.
// The current filter is re-applied every time the list is drawn, so it stays
// in place after an activity is added, edited or deleted.
function renderActivities() {
  const hasAny = activities.length > 0;
  const criteria = readFilters();
  const list = filterActivities(activities, criteria);
  const filtering = Object.values(criteria).some((v) => v !== null);

  // F2: when sorting by distance, reorder the filtered list and remember each card's distance
  let rows = list.map((activity) => ({ activity }));
  if (distanceMode) rows = sortByDistance(list, distanceMode.here, placeFor);

  $('activity-list').replaceChildren(...rows.map((row) => activityCard(row.activity, row)));
  $('distance-note').textContent = distanceMode ? distanceNote(distanceMode.here.accuracy) : '';
  $('normal-order').hidden = !distanceMode;
  $('sort-distance-label').textContent = distanceMode ? 'Update distances' : 'Nearest first';
  updateHero();
  $('activities-empty').hidden = hasAny;
  $('filter-form').hidden = !hasAny;
  $('filter-empty').hidden = !hasAny || list.length > 0;
  $('filter-count').textContent = hasAny && filtering
    ? `Showing ${list.length} of ${activities.length} activities` : '';

  // Map view (map.js): same filtered list, drawn as pins instead of cards
  const onMap = mapShown && hasAny;
  $('view-toggle').hidden = !hasAny;
  $('activity-list').hidden = onMap;
  $('activity-map').hidden = !onMap || list.length === 0; // no empty map under "No activities match"
  $('map-note').hidden = !onMap;
  if (onMap) renderMap(list, distanceMode && distanceMode.here);
}

// ---------- F1 Filter form ----------
// Empty or invalid boxes count as "any".
function numberOrNull(id) {
  const value = $(id).value.trim();
  const n = Number(value);
  return value === '' || !Number.isFinite(n) || n < 0 ? null : n;
}

function readFilters() {
  return { maxMinutes: numberOrNull('f-time'), myEnergy: numberOrNull('f-energy'), maxCost: numberOrNull('f-cost') };
}

$('filter-form').addEventListener('input', renderActivities);              // update as the user types
$('filter-form').addEventListener('submit', (e) => e.preventDefault());    // Enter key must not reload the page
$('filter-form').addEventListener('reset', () => setTimeout(renderActivities)); // wait until the boxes are cleared

// ---------- F2 Sort by distance (functions in js/location.js) ----------
function placeFor(a) {
  if (!a.address) return { problem: 'no_address' };
  return cachedPlace(a.address) || { problem: 'not_checked' };
}

const formatMetres = (m) => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`);

function distanceNote(accuracy) {
  let note = `Sorted by distance from your location (accurate to about ${formatMetres(accuracy)}).`;
  if (accuracy > 1000) note += ' Your location is approximate, so distances may be off.';
  return note;
}

const DISTANCE_PROBLEMS = {
  no_address: 'Distance unknown: no address saved',
  vague: 'Distance unknown: address too vague, add a street or place name',
  not_found: 'Distance unknown: address not found in Ireland',
  not_checked: 'Distance not checked yet: press "Update distances"',
};

$('sort-distance').addEventListener('click', async () => {
  const btn = $('sort-distance');
  const btnIcon = btn.querySelector('.ti');
  btn.disabled = true;
  btn.setAttribute('aria-busy', 'true');
  btnIcon.className = 'ti ti-loader-2 spin'; // spinning icon while busy
  $('sort-distance-label').textContent = 'Finding you…';
  try {
    showStatus(statusEl, 'Finding your location… this can take up to 15 seconds.', 'info');
    const here = await getPosition();

    // Look up every address once (cached), so distances survive filter changes
    const addresses = [...new Set(activities.filter((a) => a.address).map((a) => a.address))];
    $('sort-distance-label').textContent = 'Checking addresses…';
    showStatus(statusEl, `Found you. Checking ${addresses.length} activity address${addresses.length === 1 ? '' : 'es'}…`, 'info');
    const results = await Promise.allSettled(addresses.map(geocodeAddress));
    const failed = results.filter((r) => r.status === 'rejected').length;

    distanceMode = { here };
    showStatus(statusEl, failed ? `${failed} address${failed === 1 ? '' : 'es'} could not be checked right now. Please try again later.` : '',
      failed ? 'error' : 'info');
  } catch (err) {
    showStatus(statusEl, err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.removeAttribute('aria-busy');
    btnIcon.className = 'ti ti-map-pin';
    renderActivities(); // also resets the button label
  }
});

$('normal-order').addEventListener('click', () => { distanceMode = null; renderActivities(); });

// Google Maps URL: no API key or cost. With no origin given, Maps starts from
// the user's current location. ", Ireland" keeps short addresses in scope.
function directionsUrl(address) {
  const dest = /ireland/i.test(address) ? address : `${address}, Ireland`;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`;
}

function directionsLink(a, asButton = true) { // a quiet link on cards, a button in the map pop-up
  const link = document.createElement('a');
  link.className = asButton ? 'button' : 'action-link';
  link.href = directionsUrl(a.address);
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.append(icon('route'), 'Directions');
  link.setAttribute('aria-label', `Directions to ${a.title} in Google Maps (opens in a new tab)`);
  return link;
}

function activityCard(a, row = {}) {
  const li = document.createElement('li');
  li.className = 'activity';
  li.dataset.id = a.id;
  const body = document.createElement('div');
  body.className = 'activity-body';

  // Title. When sorted by distance and the distance is known, the title becomes an
  // Irish fingerpost sign: place name and distance, pointing the way (design refine).
  const title = document.createElement('h3');
  if (distanceMode && row.km != null) {
    title.className = 'fingerpost';
    const name = document.createElement('span');
    name.className = 'fp-name';
    name.textContent = a.title;
    const dist = document.createElement('span');
    dist.className = 'fp-dist';
    const away = document.createElement('span');
    away.className = 'visually-hidden';
    away.textContent = ' away';
    dist.append(formatMetres(row.km * 1000), away);
    title.append(name, dist);
  } else {
    title.textContent = a.title;
  }

  // Decision row: the three facts SoloGo filters by, first and largest
  const decision = document.createElement('p');
  decision.className = 'decision';
  const fact = (text) => {
    const span = document.createElement('span');
    span.textContent = text;
    return span;
  };
  const energy = document.createElement('span');
  energy.className = 'energy';
  const bars = document.createElement('span');
  bars.className = 'energy-bars';
  bars.setAttribute('aria-hidden', 'true'); // the words say the same thing
  for (let level = 1; level <= 3; level++) {
    const bar = document.createElement('i');
    if (level <= a.energy) bar.className = 'on';
    bars.append(bar);
  }
  energy.append(bars, `${ENERGY_LABELS[a.energy]} energy`);
  decision.append(
    fact(`${a.duration_mins} min`),
    energy,
    fact(Number(a.cost_eur) === 0 ? 'Free' : `€${Number(a.cost_eur).toFixed(2)}`),
  );

  // Quieter details: booking and address (separate items, no joining punctuation)
  const details = document.createElement('p');
  details.className = 'details';
  if (a.booking_status === 'booked') { // booked stands out; "Not booked" stays quiet
    const badge = document.createElement('span');
    badge.className = 'badge-booked';
    badge.append(icon('check'), BOOKING_LABELS.booked);
    details.append(badge);
  } else {
    details.append(fact(BOOKING_LABELS[a.booking_status]));
  }
  if (a.address) details.append(fact(a.address));

  body.append(title, decision, details);

  // Weather badge for the trip date (only when a forecast was found for this activity)
  const day = weatherByActivity.get(a.id);
  if (day) {
    const badge = document.createElement('p');
    badge.className = 'weather';
    badge.append(icon(weatherType(day.code).icon), weatherText(day));
    body.append(badge);
  }

  // F2: when the distance is unknown, say why (a known distance is on the fingerpost)
  if (distanceMode && row.km == null) {
    const dist = document.createElement('p');
    dist.className = 'distance unknown';
    dist.append(icon('help-circle'), DISTANCE_PROBLEMS[row.problem]);
    body.append(dist);
  }

  // Actions: Directions and Source as quiet links; Edit and Delete in a small menu,
  // so a list of activities is not a wall of buttons (design refine)
  const actions = document.createElement('div');
  actions.className = 'card-actions';
  const links = document.createElement('div');
  links.className = 'card-links';
  // Hand off to Google Maps for directions (SoloGo itself does not plan routes)
  if (a.address) links.append(directionsLink(a, false));
  // Only link to http(s) addresses (the database also enforces this)
  if (a.source_url && /^https?:\/\//i.test(a.source_url)) {
    const link = document.createElement('a');
    link.className = 'action-link';
    link.href = a.source_url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.append(icon('external-link'), 'Source');
    link.setAttribute('aria-label', `Source for ${a.title} (opens in a new tab)`);
    links.append(link);
  }

  const edit = document.createElement('button');
  edit.type = 'button';
  edit.append(icon('edit'), 'Edit');
  edit.setAttribute('aria-label', `Edit ${a.title}`);
  edit.addEventListener('click', () => startEdit(a));
  const del = document.createElement('button');
  del.type = 'button';
  del.append(icon('trash'), 'Delete');
  del.setAttribute('aria-label', `Delete ${a.title}`);
  del.addEventListener('click', (e) => deleteActivity(a, e));
  const menu = document.createElement('details');
  menu.className = 'menu';
  const summary = document.createElement('summary');
  summary.setAttribute('aria-label', `Options for ${a.title}`);
  summary.append(icon('dots'));
  const menuList = document.createElement('div');
  menuList.className = 'menu-list';
  menuList.append(edit, del);
  menu.append(summary, menuList);
  actions.append(links, menu);
  body.append(actions);

  li.append(body);
  return li;
}

function readActivityForm() {
  return {
    title: $('act-title').value.trim(),
    duration_mins: Number($('act-duration').value),
    cost_eur: Number($('act-cost').value),
    energy: Number($('act-energy').value),
    booking_status: $('act-booking').value,
    address: $('act-address').value.trim() || null,
    source_url: $('act-source').value || null,
  };
}

$('activity-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  // Browser checks are for usability; the database CHECK constraints are the real guard.
  if (!e.target.reportValidity()) return;
  const row = readActivityForm();
  // Messages go inside the dialog while it is open (the page status is behind it)
  const formStatus = $('act-status');
  if (!row.title) { // "required" accepts a title of only spaces; trimmed, it is empty
    $('act-title').focus();
    return showStatus(formStatus, 'Please give the activity a name.', 'error');
  }

  let message;
  if (editingId) {
    showStatus(formStatus, 'Saving changes…', 'info');
    const { data, error } = await db.from('activities').update(row).eq('id', editingId).select().single();
    if (error) return showStatus(formStatus, `Could not save changes: ${error.message}`, 'error');
    activities = activities.map((a) => (a.id === data.id ? data : a)); // use the returned row, no reload
    message = `"${data.title}" updated.`;
  } else {
    showStatus(formStatus, 'Adding activity…', 'info');
    const { data, error } = await db.from('activities')
      .insert({ ...row, trip_id: currentTripId }).select().single();
    if (error) return showStatus(formStatus, `Could not add activity: ${error.message}`, 'error');
    activities.push(data);
    message = `"${data.title}" added.`;
  }
  closeActivityDialog(); // also resets the form
  showStatus(statusEl, message, 'ok');
  refreshWeather(); // the address may be new or changed
});

// ---------- Add / edit dialog ----------
const activityDialog = $('activity-dialog');
function openActivityDialog(focusId = 'act-title') {
  if (!activityDialog.open) activityDialog.showModal();
  $(focusId).focus();
}
function closeActivityDialog() {
  if (activityDialog.open) activityDialog.close();
}
// Any way of closing (Cancel, X, Escape) returns the form to "Add" mode
activityDialog.addEventListener('close', resetActivityForm);
$('add-activity').addEventListener('click', () => { resetActivityForm(); openActivityDialog(); });
$('first-activity').addEventListener('click', () => { resetActivityForm(); openActivityDialog(); });
$('act-close').addEventListener('click', closeActivityDialog);

function startEdit(a) {
  editingId = a.id;
  $('act-title').value = a.title;
  $('act-duration').value = a.duration_mins;
  $('act-cost').value = a.cost_eur;
  $('act-energy').value = a.energy;
  $('act-booking').value = a.booking_status;
  $('act-address').value = a.address || '';
  $('act-source').value = a.source_url || '';
  $('activity-form-heading').textContent = 'Edit activity';
  $('act-submit').textContent = 'Save changes';
  openActivityDialog();
}

function resetActivityForm() {
  editingId = null;
  $('activity-form').reset();
  $('act-source').value = '';
  $('act-source-note').hidden = true;
  $('activity-form-heading').textContent = 'Add an activity';
  $('act-submit').textContent = 'Add activity';
  showStatus($('act-status'), '');
}

$('act-cancel').addEventListener('click', closeActivityDialog);

// Delete with Undo: the card goes at once, but the database delete only runs
// when the toast ends (6 s, a new toast, switching trip or leaving the page).
// Undo simply puts the card back, so nothing is sent to the database.
function deleteActivity(a, event) {
  const index = activities.findIndex((x) => x.id === a.id);
  if (index === -1) return;
  activities.splice(index, 1);
  if (editingId === a.id) resetActivityForm();
  renderActivities();
  showStatus(statusEl, '');

  const { button } = showToast(`"${a.title}" deleted.`, {
    actionLabel: 'Undo',
    onAction: () => {
      putBack(a, index);
      showStatus(statusEl, `"${a.title}" restored.`, 'ok');
      // Keyboard users: continue from the restored card
      const card = document.querySelector(`li.activity[data-id="${a.id}"] .card-actions a, li.activity[data-id="${a.id}"] .card-actions summary`);
      if (card) card.focus();
    },
    onExpire: () => removeActivity(a, index),
    returnFocus: $('activities-heading'),
  });
  // Keyboard press (click event with detail 0): the Delete button has gone, so
  // move focus to Undo. This also pauses the timer until focus moves on.
  if (event && event.detail === 0) button.focus();
}

function putBack(a, index) {
  if (a.trip_id !== currentTripId || activities.some((x) => x.id === a.id)) return;
  activities.splice(Math.min(index, activities.length), 0, a);
  renderActivities();
}

async function removeActivity(a, index) {
  const { error } = await db.from('activities').delete().eq('id', a.id);
  if (!error) return;
  putBack(a, index); // keep the list in step with the database
  showStatus(statusEl, `Could not delete "${a.title}": ${error.message}`, 'error');
}

// ---------- Idea saved from Discover (F3) ----------
// Discover leaves { tripId, title, url, source } in sessionStorage, selects the trip
// (via the last-trip setting) and opens this page. Pre-fill the form; the user adds
// duration, cost and energy and saves it as a normal activity.
function applyPendingIdea() {
  let idea = null;
  try {
    idea = JSON.parse(sessionStorage.getItem('sologo-pending-idea'));
    sessionStorage.removeItem('sologo-pending-idea'); // use it once only
  } catch { return; }
  if (!idea || idea.tripId !== currentTripId) return;

  resetActivityForm();
  $('act-title').value = String(idea.title || '').slice(0, 120);
  if (/^https?:\/\//i.test(idea.url)) $('act-source').value = idea.url;
  const note = $('act-source-note');
  note.textContent = `Idea from ${idea.source || 'Discover'}: add duration, cost and energy, then save.`;
  note.hidden = false;
  openActivityDialog('act-duration'); // straight to the first empty field
}

// ---------- Start ----------
(async () => {
  const user = await requireUser();
  if (!user) return;
  setupNav(user);
  await loadTrips();
  applyPendingIdea();
})();
