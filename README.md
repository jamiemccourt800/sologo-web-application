# SoloGo

A web browser application that helps solo travellers in Ireland choose from their own saved activities, filtered by free time, energy, cost and distance.

Built for the Web Browser Application Development module (CA2), Dundalk Institute of Technology, 2026.

## Tech stack

- **Front end:** HTML, CSS, JavaScript
- **Backend:** [Supabase](https://supabase.com) (authentication, PostgreSQL, Row Level Security)
- **Location:** Browser Geolocation API, Google Maps JavaScript API (Geocoding)
- **Hosting:** Netlify (HTTPS)

## Running locally

Geolocation needs a secure context, so serve the files over `localhost` rather than opening them directly:

```bash
python -m http.server 5500
```

Then open <http://localhost:5500>.

## Week 1 feasibility tests

| File | Purpose |
|---|---|
| `index.html` | Local server check |
| `rls-test.html` | Supabase sign-in and Row Level Security check |
| `geo-test.html` | Browser geolocation and straight-line distance check |
| `geocode-test.html` | Google geocoding check |

## Keys

`config.js` holds browser-safe keys only: the Supabase **publishable** key (data protected by RLS) and a Google Maps key restricted by website and API. No secret keys are stored in this repository.
