// Weather for the trip day (enhancement, 20 Nov): Open-Meteo forecast API.
// Free and needs no API key. Only coordinates and the date are sent - never
// activity names, trip names or anything about the user.
// Open-Meteo forecasts up to 16 days ahead (today + 15).

const FORECAST_DAYS = 16;
const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast';

// WMO weather codes -> Tabler icon + short label (the text carries the meaning)
const WEATHER_TYPES = [
  [[0], 'sun', 'Clear'],
  [[1, 2], 'cloud', 'Partly cloudy'],
  [[3], 'cloud', 'Cloudy'],
  [[45, 48], 'mist', 'Fog'],
  [[51, 53, 55, 56, 57], 'cloud-rain', 'Drizzle'],
  [[61, 63, 65, 66, 67], 'cloud-rain', 'Rain'],
  [[80, 81, 82], 'cloud-rain', 'Showers'],
  [[71, 73, 75, 77, 85, 86], 'snowflake', 'Snow'],
  [[95, 96, 99], 'cloud-storm', 'Thunderstorm'],
];

function weatherType(code) {
  const match = WEATHER_TYPES.find(([codes]) => codes.includes(code));
  return match ? { icon: match[1], label: match[2] } : { icon: 'cloud', label: 'Mixed' };
}

// Today's date in Ireland as YYYY-MM-DD ('en-CA' formats dates that way)
function irishToday() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Dublin' });
}

// 'none' (no date), 'past', 'far' (too far ahead to forecast) or 'ok'
function forecastRange(tripDate, today = irishToday()) {
  if (!tripDate) return 'none';
  const days = Math.round((Date.parse(tripDate) - Date.parse(today)) / 86400000);
  if (days < 0) return 'past';
  return days < FORECAST_DAYS ? 'ok' : 'far';
}

// One request for every place. places = [{ lat, lng }]; returns
// [{ code, maxTemp, rainChance }] in the same order.
async function fetchForecast(places, date) {
  const params = new URLSearchParams({
    latitude: places.map((p) => p.lat.toFixed(4)).join(','),
    longitude: places.map((p) => p.lng.toFixed(4)).join(','),
    daily: 'weather_code,temperature_2m_max,precipitation_probability_max',
    timezone: 'Europe/Dublin',
    start_date: date,
    end_date: date,
  });
  const res = await fetch(`${OPEN_METEO_URL}?${params}`, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`Weather service error ${res.status}`);
  const json = await res.json();
  const list = Array.isArray(json) ? json : [json]; // one place comes back as a single object
  return list.map((place) => ({
    code: place.daily.weather_code[0],
    maxTemp: place.daily.temperature_2m_max[0],
    rainChance: place.daily.precipitation_probability_max[0],
  }));
}

// e.g. "Drizzle, 10°C, 57% chance of rain"
function weatherText(day) {
  const parts = [weatherType(day.code).label];
  if (day.maxTemp != null) parts.push(`${Math.round(day.maxTemp)}°C`);
  if (day.rainChance != null) parts.push(`${day.rainChance}% chance of rain`);
  return parts.join(', ');
}
