// F2 Distance: where the user is (browser Geolocation API), where each activity is
// (Google Geocoding), and how far apart they are (Haversine formula).
// Nothing here runs until the user clicks "Sort by distance".

// Straight-line ("as the crow flies") distance in km - same formula tested in Week 1
// (geo-test.html, removed after the build; see git history commit b5f2c5e).
function distanceKm(a, b) {
  const R = 6371; // Earth's radius in km
  const toRad = (d) => d * Math.PI / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 +
            Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// ---------- 1. The user's location ----------
const LOCATION_ERRORS = {
  1: 'Location is blocked, so the list stays in its normal order. You can allow location for this site in your browser settings.',
  2: 'Your location could not be found right now, so the list stays in its normal order.',
  3: 'Finding your location took too long, so the list stays in its normal order. Please try again.',
};

// Resolves with { lat, lng, accuracy } or rejects with a message the user can read.
function getPosition() {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      return reject(new Error('This browser cannot share your location, so the list stays in its normal order.'));
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }),
      (err) => reject(new Error(LOCATION_ERRORS[err.code] || 'Your location could not be found.')),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 } // reuse a fix up to 1 minute old
    );
  });
}

// ---------- 2. Activity addresses -> coordinates ----------
// Google's script is loaded once, the first time it is needed (not on every page load).
let geocoderPromise = null;
function loadGeocoder() {
  if (!geocoderPromise) {
    geocoderPromise = new Promise((resolve, reject) => {
      window.onSoloGoMapsReady = async () => {
        try {
          const { Geocoder } = await google.maps.importLibrary('geocoding');
          resolve(new Geocoder());
        } catch (err) { reject(err); }
      };
      const s = document.createElement('script');
      s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(GOOGLE_MAPS_KEY)}&loading=async&callback=onSoloGoMapsReady`;
      s.async = true;
      s.onerror = () => reject(new Error('Google Maps could not be loaded.'));
      document.head.append(s);
    }).catch((err) => { geocoderPromise = null; throw err; }); // allow a retry later
  }
  return geocoderPromise;
}

// Results that only name the country or a county are too vague to measure a distance
// (Week 1 finding: a nonsense address returned "Ireland"). "Ireland" can also come back as
// the island (type natural_feature), so a result whose whole address is "Ireland" is vague too.
const VAGUE_TYPES = ['country', 'administrative_area_level_1', 'administrative_area_level_2'];
const isVague = (r) => r.types.some((t) => VAGUE_TYPES.includes(t)) || r.formatted_address.trim() === 'Ireland';

// address (lower case) -> { lat, lng } or { problem: 'vague' | 'not_found' }.
// Kept in memory so the same address is never looked up twice (protects the daily quota).
const placeCache = new Map();
const cacheKey = (address) => address.trim().toLowerCase();

function cachedPlace(address) {
  return placeCache.get(cacheKey(address));
}

async function geocodeAddress(address) {
  const key = cacheKey(address);
  if (placeCache.has(key)) return placeCache.get(key);

  const geocoder = await loadGeocoder();
  let place;
  try {
    const { results } = await geocoder.geocode({ address, componentRestrictions: { country: 'IE' } });
    const r = results[0];
    if (!r) place = { problem: 'not_found' };
    else if (isVague(r)) place = { problem: 'vague' };
    else place = { lat: r.geometry.location.lat(), lng: r.geometry.location.lng() };
  } catch (err) {
    if (err.code !== 'ZERO_RESULTS') throw err; // network, quota or key problem: don't cache, try again later
    place = { problem: 'not_found' };
  }
  placeCache.set(key, place);
  return place;
}

// ---------- 3. Sort ----------
// Pure function: returns [{ activity, km, problem }] nearest first.
// Activities without a usable location go last, in their original order.
// placeFor(activity) returns { lat, lng } or { problem }.
function sortByDistance(list, here, placeFor) {
  const rows = list.map((activity) => {
    const place = placeFor(activity);
    return place && 'lat' in place
      ? { activity, km: distanceKm(here, place) }
      : { activity, km: null, problem: (place && place.problem) || 'not_checked' };
  });
  return rows.sort((x, y) => (x.km ?? Infinity) - (y.km ?? Infinity));
}
