// SoloGo RSS proxy - AWS Lambda (Node.js 22.x), called through API Gateway (HTTP API).
//
// Why it exists: the browser cannot fetch Google Alerts feeds directly (no CORS headers),
// so the page calls GET /rss?feed=<key> and this function fetches the feed server-side.
//
// Security:
//  - Only feeds in the FEEDS allow-list can be fetched (no open proxy).
//    FEEDS is a Lambda environment variable, e.g. {"dublin":"https://www.google.com/alerts/feeds/..."},
//    so the real feed URLs are not stored in the public code.
//  - CORS (which websites may call this) is configured on the API Gateway, not here.

const FEEDS = JSON.parse(process.env.FEEDS || '{}');
const TIMEOUT_MS = 5000;

const json = (statusCode, body) => ({
  statusCode,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

export const handler = async (event) => {
  const key = event.queryStringParameters?.feed;

  // Reject anything that is not an allow-listed key
  if (!key || !Object.hasOwn(FEEDS, key)) {
    return json(400, { error: 'Unknown feed', allowed: Object.keys(FEEDS) });
  }

  try {
    const res = await fetch(FEEDS[key], { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) return json(502, { error: `Feed returned HTTP ${res.status}` });

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/atom+xml; charset=utf-8',
        'Cache-Control': 'public, max-age=300', // browsers may reuse the result for 5 minutes
      },
      body: await res.text(),
    };
  } catch (err) {
    const timedOut = err.name === 'TimeoutError';
    console.error(`Feed "${key}" failed:`, err.message);
    return json(timedOut ? 504 : 502, { error: timedOut ? 'Feed timed out' : 'Could not fetch feed' });
  }
};
