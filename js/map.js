// Map view (enhancement, 20 Nov): the activities currently shown on My Trip
// (filters apply) as pins on a Google Map, plus a blue "you are here" dot after
// Sort by distance. Reuses F2's Google Maps script and cached address lookups,
// and nothing loads until the user chooses Map. The list stays the accessible view.

let mapShown = false;
let gmap = null;        // the Google Map, created once
let mapInfo = null;     // one shared pop-up (InfoWindow)
let MarkerClass = null;
let mapMarkers = [];
let mapRun = 0;         // ignores an older draw if the list changed meanwhile

async function ensureMap() {
  await loadGeocoder(); // loads the Maps script once (location.js)
  if (gmap) return;
  const [{ Map, InfoWindow }, { Marker }] = await Promise.all([
    google.maps.importLibrary('maps'),
    google.maps.importLibrary('marker'),
  ]);
  gmap = new Map(document.getElementById('activity-map'), {
    center: { lat: 53.4, lng: -7.9 }, zoom: 6, // Ireland
    mapTypeControl: false, streetViewControl: false, fullscreenControl: false, clickableIcons: false,
  });
  mapInfo = new InfoWindow();
  MarkerClass = Marker;
}

// Pop-up content built with createElement + textContent (user text can't run as script)
function mapPopup(a) {
  const box = document.createElement('div');
  box.className = 'map-popup';
  const title = document.createElement('strong');
  title.textContent = a.title;
  const address = document.createElement('p');
  address.textContent = a.address;
  box.append(title, address, directionsLink(a));
  return box;
}

function clearMarkers() {
  mapMarkers.forEach((m) => m.setMap(null));
  mapMarkers = [];
}

async function renderMap(list, here) {
  const thisRun = ++mapRun;
  const note = document.getElementById('map-note');
  try {
    if (!gmap) note.textContent = 'Loading the map…';
    await ensureMap();
    const withAddress = list.filter((a) => a.address);
    const lookups = await Promise.allSettled([...new Set(withAddress.map((a) => a.address))].map(geocodeAddress));
    const lookupFailed = lookups.some((r) => r.status === 'rejected'); // e.g. Google's daily quota reached
    if (thisRun !== mapRun) return;

    clearMarkers();
    mapInfo.close();
    const points = [];
    list.forEach((a) => {
      const place = a.address && cachedPlace(a.address);
      if (!place || !('lat' in place)) return;
      const marker = new MarkerClass({ map: gmap, position: place, title: a.title });
      marker.addListener('click', () => {
        mapInfo.setContent(mapPopup(a));
        mapInfo.open({ map: gmap, anchor: marker });
      });
      mapMarkers.push(marker);
      points.push(place);
    });
    if (here) {
      mapMarkers.push(new MarkerClass({
        map: gmap, position: { lat: here.lat, lng: here.lng }, title: 'You are here', zIndex: 999,
        icon: { path: google.maps.SymbolPath.CIRCLE, scale: 8, fillColor: '#1a73e8', fillOpacity: 1, strokeColor: '#ffffff', strokeWeight: 2 },
      }));
      points.push({ lat: here.lat, lng: here.lng });
    }

    // Fit every point on screen; a single point gets a sensible street-level zoom
    if (points.length === 1) { gmap.setCenter(points[0]); gmap.setZoom(13); }
    else if (points.length > 1) {
      const bounds = new google.maps.LatLngBounds();
      points.forEach((p) => bounds.extend(p));
      gmap.fitBounds(bounds, 40);
    }

    const pinned = mapMarkers.length - (here ? 1 : 0);
    const missing = list.length - pinned;
    note.textContent = list.length === 0 ? ''
      : `${pinned} of ${list.length} activit${list.length === 1 ? 'y' : 'ies'} on the map`
        + (missing ? (lookupFailed ? ` (${missing} could not be checked right now; try again later)` : ` (${missing} without a usable address)`) : '')
        + (here ? '. Blue dot: you.' : '.') + (pinned ? ' Select a pin for details and directions.' : '');
  } catch {
    if (thisRun === mapRun) note.textContent = 'The map could not be loaded right now. The list still works.';
  }
}

function setMapView(on) {
  mapShown = on;
  document.getElementById('view-list').setAttribute('aria-pressed', String(!on));
  document.getElementById('view-map').setAttribute('aria-pressed', String(on));
  renderActivities(); // shows the list or the map, and draws the pins
}

document.getElementById('view-list').addEventListener('click', () => setMapView(false));
document.getElementById('view-map').addEventListener('click', () => setMapView(true));
