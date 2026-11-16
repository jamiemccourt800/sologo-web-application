// Supabase connection settings.
// Only the PUBLISHABLE key goes here - it is safe in browser code because RLS protects the data.
// NEVER put the secret / service_role key in this file.
const SUPABASE_URL = 'https://ekgrjexyihyndffbnotf.supabase.co';
const SUPABASE_KEY = 'sb_publishable_JQKJzDhytg2ayZY9oTzwzQ_cdneRX6N';

// Google Maps browser key - must be restricted to SoloGo's web addresses
// and to the Maps JavaScript + Geocoding APIs in Google Cloud Console.
const GOOGLE_MAPS_KEY = 'AIzaSyBlqCRO1xKbJ5fwCMKZ4xIt4R5DjJXH9aI';

// RSS proxy (AWS API Gateway -> Lambda). Public address; CORS only allows SoloGo's own sites,
// and the Lambda only fetches its allow-listed feeds (keys listed in js/rss.js).
const RSS_API_URL = 'https://gri5ubvn3l.execute-api.eu-west-1.amazonaws.com/rss';
