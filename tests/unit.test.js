// Automated unit tests for SoloGo's pure logic (no browser, network or database needed).
// Run from the project folder:   node --test
// Uses Node's built-in test runner (node:test), so there is nothing to install.
//
// The app files are plain browser scripts (no import/export), so each one is loaded
// into a sandbox with Node's vm module and its functions are read from there.
// The app code itself is not changed for testing.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const sandbox = vm.createContext({});
for (const file of ['filter.js', 'location.js', 'weather.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', file), 'utf8'), sandbox, { filename: file });
}
const get = (name) => vm.runInContext(name, sandbox);
const filterActivities = get('filterActivities');
const distanceKm = get('distanceKm');
const sortByDistance = get('sortByDistance');
const isVague = get('isVague');
const forecastRange = get('forecastRange');
const weatherType = get('weatherType');
const weatherText = get('weatherText');

// Same six activities as the demo account (testb) used for the usability tasks.
const demo = [
  { title: 'Walk Phoenix Park', duration_mins: 120, energy: 3, cost_eur: 0 },
  { title: 'Book of Kells', duration_mins: 60, energy: 1, cost_eur: 21 },
  { title: 'Guinness Storehouse tour', duration_mins: 90, energy: 2, cost_eur: 26 },
  { title: 'Chester Beatty Library', duration_mins: 60, energy: 1, cost_eur: 0 },
  { title: 'National Gallery of Ireland', duration_mins: 90, energy: 1, cost_eur: 0 },
  { title: 'Walk the Great South Wall to Poolbeg Lighthouse', duration_mins: 90, energy: 2, cost_eur: 0 },
];
const titles = (list) => list.map((a) => a.title);

// ---------- F1 filter ----------
test('UT-01 no criteria: every activity is kept', () => {
  assert.equal(filterActivities(demo).length, 6);
  assert.equal(filterActivities(demo, {}).length, 6);
});

test('UT-02 free time is inclusive: an activity of exactly the free time fits', () => {
  const list = [{ title: 'A', duration_mins: 60, energy: 1, cost_eur: 0 }, { title: 'B', duration_mins: 61, energy: 1, cost_eur: 0 }];
  assert.deepEqual(titles(filterActivities(list, { maxMinutes: 60 })), ['A']);
});

test('UT-03 energy: keeps activities needing the same or less energy than the traveller has', () => {
  assert.deepEqual(titles(filterActivities(demo, { myEnergy: 1 })),
    ['Book of Kells', 'Chester Beatty Library', 'National Gallery of Ireland']);
  assert.equal(filterActivities(demo, { myEnergy: 3 }).length, 6);
});

test('UT-04 budget is inclusive and works with costs stored as text (e.g. "12.00")', () => {
  const list = [{ title: 'A', duration_mins: 30, energy: 1, cost_eur: '12.00' }, { title: 'B', duration_mins: 30, energy: 1, cost_eur: '12.01' }];
  assert.deepEqual(titles(filterActivities(list, { maxCost: 12 })), ['A']);
});

test('UT-05 usability task 2 (2 hours, low energy, EUR 15) gives 2 of 6, as in the app', () => {
  assert.deepEqual(titles(filterActivities(demo, { maxMinutes: 120, myEnergy: 1, maxCost: 15 })),
    ['Chester Beatty Library', 'National Gallery of Ireland']);
});

test('UT-06 nothing fits: returns an empty list (the page then shows "Nothing fits yet")', () => {
  assert.deepEqual(filterActivities(demo, { maxMinutes: 30, myEnergy: 1, maxCost: 5 }), []);
});

test('UT-07 filtering does not change the original list', () => {
  const before = JSON.stringify(demo);
  filterActivities(demo, { maxMinutes: 60, myEnergy: 1, maxCost: 0 });
  assert.equal(JSON.stringify(demo), before);
});

// ---------- F2 distance ----------
const DKIT = { lat: 53.9848, lng: -6.3934 };
const GPO = { lat: 53.3498, lng: -6.2603 };

test('UT-08 distance from a point to itself is 0 km', () => {
  assert.equal(distanceKm(DKIT, DKIT), 0);
});

test('UT-09 DkIT to the GPO Dublin is within 1% of Google\'s 71.20 km (CA1 target)', () => {
  const km = distanceKm(DKIT, GPO);
  assert.ok(Math.abs(km - 71.20) / 71.20 < 0.01, `got ${km.toFixed(2)} km`);
});

test('UT-10 distance is the same in both directions', () => {
  assert.ok(Math.abs(distanceKm(DKIT, GPO) - distanceKm(GPO, DKIT)) < 1e-9);
});

test('UT-11 sort by distance puts the nearest activity first', () => {
  const places = { Far: { lat: 53.2707, lng: -9.0568 }, Near: GPO, Middle: { lat: 53.7179, lng: -6.3561 } };
  const rows = sortByDistance([{ title: 'Far' }, { title: 'Near' }, { title: 'Middle' }], DKIT, (a) => places[a.title]);
  assert.deepEqual(rows.map((r) => r.activity.title), ['Middle', 'Near', 'Far']);
  assert.ok(rows[0].km < rows[1].km && rows[1].km < rows[2].km);
});

test('UT-12 activities without a usable location go last, in their original order, with the reason', () => {
  const places = { Known: GPO, Vague: { problem: 'vague' } };
  const rows = sortByDistance([{ title: 'Vague' }, { title: 'Unchecked' }, { title: 'Known' }], DKIT, (a) => places[a.title]);
  assert.deepEqual(rows.map((r) => [r.activity.title, r.problem ?? 'ok']),
    [['Known', 'ok'], ['Vague', 'vague'], ['Unchecked', 'not_checked']]);
});

test('UT-13 vague Google results are rejected (country, county, and "Ireland" - bug D-04)', () => {
  assert.equal(isVague({ types: ['country', 'political'], formatted_address: 'Ireland' }), true);
  assert.equal(isVague({ types: ['administrative_area_level_1', 'political'], formatted_address: 'Co. Clare, Ireland' }), true);
  assert.equal(isVague({ types: ['natural_feature'], formatted_address: 'Ireland' }), true); // regression test for D-04
  assert.equal(isVague({ types: ['street_address'], formatted_address: 'Mainguard St, Galway, Ireland' }), false);
});

// ---------- Weather ----------
test('UT-14 forecast window: no date, past, today to 15 days ahead, and too far', () => {
  const today = '2026-11-28';
  assert.equal(forecastRange(null, today), 'none');
  assert.equal(forecastRange('2026-11-22', today), 'past');
  assert.equal(forecastRange('2026-11-28', today), 'ok');
  assert.equal(forecastRange('2026-12-13', today), 'ok');   // +15 days, last forecast day
  assert.equal(forecastRange('2026-12-14', today), 'far');  // +16 days
});

test('UT-15 weather codes map to labels; unknown codes are "Mixed"', () => {
  assert.equal(weatherType(0).label, 'Clear');
  assert.equal(weatherType(63).label, 'Rain');
  assert.equal(weatherType(95).label, 'Thunderstorm');
  assert.equal(weatherType(12345).label, 'Mixed');
});

test('UT-16 weather text is rounded and leaves out missing values', () => {
  assert.equal(weatherText({ code: 61, maxTemp: 13.6, rainChance: 94 }), 'Rain, 14°C, 94% chance of rain');
  assert.equal(weatherText({ code: 0, maxTemp: null, rainChance: null }), 'Clear');
});
