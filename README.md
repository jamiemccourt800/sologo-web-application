# SoloGo

A web browser application that helps solo travellers in Ireland choose their next activity from their own saved ideas, filtered by free time, energy, budget and distance, with live event ideas from RSS feeds.

Built for the Web Browser Application Development module (CA2), Dundalk Institute of Technology, 2026.

**Live site:** <https://sologo.netlify.app>

## Pages and features

| Page | What it does |
|---|---|
| Home (`index.html`) | Sign up, sign in and sign out (Supabase Auth) |
| My Trip (`trip.html`) | Create and pick trips; add, edit and delete activities |
| Discover (`discover.html`) | Browse live ideas for Ireland and save them to a trip |

Result-returning features:

- **F1 Filter** (`js/filter.js`): shows only the activities that fit your free time, energy and budget. Runs in the browser on data already loaded, so it sends no network requests.
- **F2 Sort by distance** (`js/location.js`): asks for your location only when you click, looks up activity addresses with Google Geocoding (cached, Ireland only, vague addresses rejected) and sorts nearest first using the Haversine formula.
- **F3 Discover** (`js/rss.js`): live Google Alerts feeds (Atom) fetched through an AWS proxy, parsed with `DOMParser`, searchable by keyword. "Save to trip" pre-fills the My Trip form.

## Architecture

- **Front end:** HTML, CSS and vanilla JavaScript, mobile-first, automatic dark mode
- **Backend:** [Supabase](https://supabase.com): authentication, PostgreSQL and Row Level Security (`sql/schema.sql`)
- **Device API:** browser Geolocation API
- **Location data:** Google Maps JavaScript API (Geocoding)
- **RSS proxy:** AWS Lambda (Node.js) behind API Gateway (HTTP API), region eu-west-1 (`aws/rss-proxy/index.mjs`). Needed because browsers can't read Google's feeds directly (no CORS). It only fetches allow-listed feeds, and CORS only allows SoloGo's own sites.
- **Hosting:** Netlify (HTTPS), deployed from this repository's `main` branch
- **Libraries (CDN):** supabase-js 2.57.4, Tabler icons webfont 3.19.0, Plus Jakarta Sans (Google Fonts)

## Running locally

Geolocation needs a secure context, so serve the files over `localhost` rather than opening them directly:

```bash
python -m http.server 5500
```

Then open <http://localhost:5500>. `http://localhost:5500` must be allowed in the Supabase Auth redirect URLs, the Google key's website restrictions and the API Gateway CORS settings.

## Automated tests

Unit tests for the filter, distance, sorting and weather logic are in `tests/unit.test.js`. They use Node.js's built-in test runner, so nothing needs installing (Node 18 or later):

```bash
node --test
```

## Security notes

- `config.js` holds browser-safe values only: the Supabase **publishable** key (data protected by RLS), a Google Maps key restricted by website and API, and the public RSS proxy address. No secret keys are stored in this repository.
- Every table has owner-only RLS policies; user text is always shown with `textContent`, never `innerHTML`.
- The real Google Alerts feed URLs are kept out of the repository (`*.local.json` is git-ignored) and set as the Lambda's `FEEDS` environment variable.

## Week 1 feasibility tests

The early test pages (`rls-test.html`, `geo-test.html`, `geocode-test.html`) were removed after the build. They are in the git history (commit `b5f2c5e`).
