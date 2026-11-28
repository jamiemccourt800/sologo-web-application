# SoloGo – Test log (CA2)

One log for all testing, grouped by the test areas in CA1 Table 1 (plus the Discover/RSS feature added after CA1 feedback).
Format follows CA1 §4: input, expected result, actual result, pass/fail. The Evidence column names screenshots and records kept with the technical report (they are not in the code repository).

- **Test period:** 11–28 Nov 2026 · **Build:** `main` branch of the repository (final layout merged 28 Nov) · **Live site:** https://sologo.netlify.app
- **Environments:** localhost:5500 (Chromium test browser), Microsoft Edge and Mozilla Firefox (laptop), Android Chrome (phone), Node.js v24 (unit tests), Supabase eu-west-1, AWS eu-west-1
- **Test users:** A = testa, B = testb (made-up `.test` accounts, no real personal data)
- Browser processing time is measured separately from network time (Supabase, Google, AWS), as planned in CA1.

## Summary

| CA1 area | Tests | Pass | Notes |
|---|---|---|---|
| Input validation | 23 | 23 | 1 bug found and fixed (V-02) |
| Persistence | 3 | 3 | |
| Access control | 13 | 13 | Tester error during the first run, see AC note |
| Filtering | 11 | 11 | |
| Distance | 12 | 12 | Within 0.112% of Google's calculation (target 1%) |
| No location | 3 | 3 | 1 bug found and fixed (D-04) |
| Accessibility | 10 | 10 | 1 contrast bug found and fixed (A-01); Lighthouse accessibility 100 on all pages |
| Responsive | 6 | 6 | 320–1280 px, Edge, Android phone |
| Performance | 4 | 4 | Filter 50 activities: 0.004 ms (target < 50 ms) |
| Resource use | 3 | 3 | No repeat requests for filtering, geocoding or feeds |
| Discover / RSS (added after CA1) | 12 | 12 | 1 bug found and fixed (R-13) |
| Security of RSS proxy and output | 10 | 10 | |
| Usability (SUS) | – | – | Questionnaire and consent form ready on SurveyMonkey; sessions not run (lecturer agreed, time); future work. Instrument checks in section 13 (not counted here) |
| Enhancement: Directions (added 20 Nov) | 13 | 13 | See section 14 |
| Enhancement: Undo on delete (added 20 Nov) | 15 | 15 | 2 bugs found and fixed (UN-03, UN-11); see section 15 |
| Enhancement: Loading states (added 20 Nov) | 13 | 13 | See section 16 |
| Enhancement: "Already saved" on Discover (added 20 Nov) | 11 | 11 | See section 17 |
| Enhancement: Share a trip (added 20 Nov) | 10 | 10 | 1 bug found and fixed (SH-10); see section 18 (incl. real phone) |
| Enhancement: Trip date + weather (added 20 Nov) | 16 | 16 | See section 19 |
| Enhancement: Map view (added 20 Nov) | 14 | 14 | 1 bug found and fixed (MAP-04); see section 20 |
| Design polish "Fingerpost" (added 20 Nov) | 10 | 10 | 1 layout bug found and fixed (DS-08); see section 21 |
| Layout "Crossroads" and refinements (added 20 Nov) | 29 | 29 | 1 bug found and fixed (LY-25); incl. 3 Google checks GQ-01..03 (28 Nov); see section 22 |
| Automated unit tests (added 28 Nov) | 16 | 16 | `node --test`; a deliberately broken filter makes UT-02 fail; see section 23 |
| Lighthouse re-run on the new design (28 Nov) | 3 | 3 | Performance 81 / 96 / 73, all other scores 100; see section 24 |
| Firefox cross-browser check (28 Nov) | 10 | 10 | All features work in Firefox; see section 25 |
| **Total** | **270** | **270** | 11 bugs found by testing and fixed; all re-tested |

### Bugs found by testing (all fixed and re-tested)
| Test | Problem | Fix |
|---|---|---|
| D-04 | "Ireland" came back from Google as the island (`natural_feature`), so it was not rejected as a vague address | A result whose whole address is "Ireland" is also treated as vague |
| R-13 | After "Save to trip" the pre-filled form was not scrolled into view (smooth scroll interrupted) | Instant `scrollIntoView()` (also better for reduced-motion users) |
| V-02 | A title of only spaces passed the browser's `required` check; the database rejected it but the user saw a raw database error | Trimmed title checked before saving: "Please give the activity a name." |
| A-01 | Current-page nav pill: white text on a lighter pill failed WCAG AA contrast | Pills are darker than the teal band |
| L-01..03 | Lighthouse SEO 90: pages had no meta description | Meta description added to every page |
| UN-03 | Undo toast: a keyboard user had only 6 s to press Undo (mouse users could pause by hovering), and focus was lost when the toast closed | Timer pauses while focus is inside the toast (WCAG 2.2.1); focus goes to Undo only after a keyboard delete; on close, focus moves to "Saved activities" |
| UN-11 | Clicking another SoloGo page within 6 s of a delete cancelled the delete (browser aborts the request as the page closes); `keepalive` did not help because supabase-js checks the session before sending | Clicking a SoloGo link or Sign out while a toast shows completes the delete first, then navigates |
| SH-10 | On a real Android phone, "Trip shared." appeared as soon as the share menu opened (the browser finishes `navigator.share()` early), so it claimed a share that might not happen | No success message after sharing; the phone's share menu is the feedback. Cancel and the clipboard fallback unchanged |
| MAP-04 | In dark mode the map pop-up's close (✕) button was white on white: Google draws it with `light-dark()`, which followed SoloGo's dark colour scheme while the pop-up stayed white | `color-scheme: light` on the map box, so Google's controls always use their light colours |
| DS-08 | At 320 px a long activity name was squeezed into a tall, narrow fingerpost beside the distance | The sign wraps: the name keeps its width and the distance drops to its own line at the pointed end |
| LY-25 | When Google refused address lookups (daily quota of 100 reached), the weather said "No activity address could be found" and the map "without a usable address", blaming correct addresses | A refused lookup now says "The weather forecast is not available right now. Please try again later." / "could not be checked right now; try again later" |

Smaller polish found while testing: filter boxes not lining up when a label wrapped; nav on three rows on phones; long "distance unknown" text wrapping oddly; "Showing 0 of 0 ideas" wording for an empty feed. All fixed.

---

## 1. Input validation
*CA1 method: valid and invalid, boundary values and direct database inserts. Expected: invalid data rejected by the form and the database.*

| ID | Input | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|
| V-01 | Activity title empty | Blocked | "Please fill out this field." | PASS | S12-01 |
| V-02 | Title of only spaces | Blocked with a clear message | First run: reached the database (rejected, raw error shown). After fix: "Please give the activity a name." | PASS (after fix) | S12-01 |
| V-03 | Duration 0 | Blocked | "Value must be greater than or equal to 1." | PASS | S12-01 |
| V-04 | Duration 1441 | Blocked | "Value must be less than or equal to 1440." | PASS | S12-01 |
| V-05 | Duration 2.5 | Blocked | "Nearest valid values are 2 and 3." | PASS | S12-01 |
| V-06 | Duration empty | Blocked | "Please fill out this field." | PASS | S12-01 |
| V-07 | Cost −1 | Blocked | "Value must be greater than or equal to 0." | PASS | S12-01 |
| V-08 | Cost 1.005 | Blocked | "Nearest valid values are 1 and 1.01." | PASS | S12-01 |
| V-09 | Duration 1 (lowest valid) | Accepted | Accepted | PASS | S12-01 |
| V-10 | Duration 1440 (highest valid) | Accepted | Accepted | PASS | S12-01 |
| V-11 | Cost €0 (lowest valid) | Accepted | Accepted | PASS | S12-01 |
| DB-00 | Direct insert, negative cost (SQL editor) | Rejected | `activities_cost_not_negative` | PASS | S2-04 |
| DB-01 | Direct insert (supabase-js, no form), energy 4 | Rejected | `activities_energy_range` | PASS | S12-01 |
| DB-02 | Duration 0 | Rejected | `activities_duration_range` | PASS | S12-01 |
| DB-03 | Duration 1441 | Rejected | `activities_duration_range` | PASS | S12-01 |
| DB-04 | Cost −0.01 | Rejected | `activities_cost_not_negative` | PASS | S12-01 |
| DB-05 | Empty title | Rejected | `activities_title_length` | PASS | S12-01 |
| DB-06 | Title 121 characters | Rejected | `activities_title_length` | PASS | S12-01 |
| DB-07 | Booking "maybe" | Rejected | `activities_booking_status_valid` | PASS | S12-01 |
| DB-08 | Source link `javascript:alert(1)` | Rejected | `activities_source_url_http` | PASS | S12-01 |
| DB-09 | Address 201 characters | Rejected | `activities_address_length` | PASS | S12-01 |
| DB-10 | Duration missing | Rejected | not-null constraint | PASS | S12-01 |
| DB-11 | Trip name 81 characters | Rejected | `trips_name_length` | PASS | S12-01 |

Rows in the test trip before and after all invalid inputs: 4 → 4.

## 2. Persistence
*CA1: editing records, signing out and signing back in. Expected: changes retained.*

| ID | Input | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|
| P-01 | Sign out, sign in again as A, open My Trip | Same trip and activities | Trip, notes and all 4 activities with every detail unchanged | PASS | S12-03 |
| P-02 | A's data after B's change/delete attempts (AC-04/05/07/08) | Unchanged | Unchanged | PASS | S12-01 |
| P-03 | Earlier edits (booking → Booked, idea saved from Discover) | Kept | Kept after reload and new session | PASS | S4-05, S10-04, S12-03 |

## 3. Access control
*CA1: one account accessing another's ID. Expected: no rows returned or changed.* Signed in as B, using A's real IDs, sent straight to Supabase (bypassing the app).

| ID | Input | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|
| AC-01 | B reads A's trip by ID | 0 rows | 0 rows | PASS | S12-01 |
| AC-02 | B reads A's activities by trip ID | 0 rows | 0 rows | PASS | S12-01 |
| AC-03 | B reads A's activity by ID | 0 rows | 0 rows | PASS | S12-01 |
| AC-04 | B renames A's activity | 0 changed | 0 changed | PASS | S12-01 |
| AC-05 | B deletes A's activity | 0 deleted | 0 deleted | PASS | S12-01 |
| AC-06 | B adds an activity to A's trip | Rejected | RLS violation (activities) | PASS | S12-01 |
| AC-07 | B renames A's trip | 0 changed | 0 changed | PASS | S12-01 |
| AC-08 | B deletes A's trip | 0 deleted | 0 deleted | PASS | S12-01 |
| AC-09 | B lists all trips | Only B's | 1 trip, B's own | PASS | S12-01 |
| AC-10 | B creates a trip owned by someone else | Rejected | RLS violation (trips) | PASS | S12-01 |
| AC-11 | B moves its own activity into A's trip | Rejected | RLS violation (activities) | PASS | S12-01 |
| AC-12 | Signed out: read trips and activities | 0 rows | 0 / 0 rows | PASS | S12-01 |
| AC-13 | Signed out: create a trip | Rejected | RLS violation (trips) | PASS | S12-01 |

Note: the first run happened while the test browser was still signed in as A (localhost and the live site keep separate sign-ins), so A was correctly allowed to change and delete its own test trip. The data was recreated with identical content and the script now checks the account first. RLS protects users from each other, not from their own actions.

## 4. Filtering (F1)
*CA1: filtered criteria with limits or no matches. Expected: the expected IDs, or an empty-results message.*

| ID | Input | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|
| F1-01 | No criteria (4 sample activities) | All 4 | All 4 | PASS | S8-03 |
| F1-02 | Time ≤ 60 | Walk, Tour | Walk, Tour | PASS | S8-03 |
| F1-03 | Energy Low | Walk | Walk | PASS | S8-03 |
| F1-04 | Energy Medium | Walk, Museum, Tour | Walk, Museum, Tour | PASS | S8-03 |
| F1-05 | Budget €10 | Walk, Hike | Walk, Hike | PASS | S8-03 |
| F1-06 | Budget €12.50 (boundary, cost stored as text "12.50") | Includes Museum | Walk, Museum, Hike | PASS | S8-03 |
| F1-07 | 90 min + Medium + €15 | Walk, Museum | Walk, Museum | PASS | S8-03 |
| F1-08 | Time ≤ 10 | None | None | PASS | S8-03 |
| F1-09 | Real page: 120 min + Medium | Cliffs walk hidden | "Showing 3 of 4" (old data: 2 of 3) | PASS | S8-01, S12-07 |
| F1-10 | Real page: 30 min | Empty-results message | "Showing 0 of 4" + "No activities match…" | PASS | S8-02, S12-08 |
| F1-11 | Clear filters | All shown, message hidden | All shown | PASS | S8-03 |

## 5. Distance (F2)
*CA1: known co-ordinates. Expected: within 1% of expected distance, in order of closest.*

| ID | Input | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|
| D-02 | Location Eyre Square (simulated), sort | Nearest first, distance on each card | 408 m, 564 m, 42.2 km (+139.8 km Belturbet) | PASS | S9-01, S12-10 |
| D-05 | Real places geocoded | Coordinates | Galway, Cliffs of Moher, Spanish Parade OK | PASS | S9-04 |
| D-07 | Filter while sorted | Still sorted, filtered | Correct | PASS | S9-04 |
| D-08 | Normal order | Original order, no distances | Correct | PASS | S9-04 |
| D-10 | Real laptop location (Edge) | Prompt on click, sorted list | Prompt only after click; ±131 m; 178.3 / 178.4 / 215.4 km | PASS | S9-05, S9-06 |
| D-11 | Real phone location (Android, live site) | Prompt, accurate sort | Precise/Approximate choice; ±12 m; same order | PASS | S9-07, S9-08 |
| DA-01 | DkIT → Dublin GPO | Within 1% of Google | 71.120 vs 71.199 km (0.112%) | PASS | S12-01 |
| DA-02 | Eyre Square → Cliffs of Moher | Within 1% | 42.226 vs 42.274 km (0.112%) | PASS | S12-01 |
| DA-03 | DkIT → Eyre Square | Within 1% | 192.064 vs 192.279 km (0.112%) | PASS | S12-01 |
| DA-04 | Cork → Belfast | Within 1% | 344.532 vs 344.918 km (0.112%) | PASS | S12-01 |
| DA-05 | Eyre Square → Spanish Parade | Within 1% | 0.564 vs 0.565 km (0.112%) | PASS | S12-01 |
| DA-06 | Same point | 0 km | 0 km | PASS | S12-01 |

The constant 0.112% comes from the Earth radius each uses (6371 km vs 6378.137 km).

## 6. No location
*CA1: denied permission or vague address. Expected: error message shown and filtered results kept.*

| ID | Input | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|
| D-01 | Location permission denied | Message, order kept | "Location is blocked, so the list stays in its normal order…", Google not even loaded | PASS | S9-03, S12-09 |
| D-03 | Vague address "Co. Clare" | Listed last with a reason | "Distance unknown: address too vague, add a street or place name" | PASS | S9-02, S12-11 |
| D-04 | "Ireland", "Co. Clare", nonsense text | Rejected as vague | First run let "Ireland" through. After fix: all vague | PASS (after fix) | S9-04 |

## 7. Accessibility
*CA1: keyboard walkthrough with heuristic viewing. Expected: visible focus and labels, not only colour.*

| ID | Input | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|
| A-01 | axe-core WCAG 2.1 AA, My Trip (first run) | 0 violations | 1: nav pill contrast. Fixed | PASS (after fix) | S12-01 |
| A-02 | axe, My Trip light: normal / sorted / empty + error | 0 violations | 0 | PASS | S12-01 |
| A-03 | axe, My Trip dark: normal / sorted + error | 0 violations | 0 | PASS | S12-01 |
| A-04 | axe, Discover light and dark | 0 violations | 0 | PASS | S12-01 |
| A-05 | axe, Home light and dark | 0 violations | 0 | PASS | S12-01 |
| K-01 | Tab through My Trip | Logical order, all reachable | 29 controls in reading order | PASS | S12-01 |
| K-02 | Visible focus | Ring on every control | 3 px yellow ring on all 29 | PASS | S12-02 |
| K-03 | Labels / names | Every control named | Visible labels; buttons named per activity | PASS | S12-01 |
| K-04 | Use filter and sort by keyboard only | Works | Typed 120, arrow keys for energy, Enter to sort | PASS | S12-02 |
| K-05 | Not colour alone | Meaning in text/icons too | ✓ ⚠ ℹ + words; distance icon + "away" | PASS | S12-01 |

Lighthouse accessibility: 100 on Home, My Trip and Discover (L-01..03).

## 8. Responsive
*CA1: different browsers and phones. Expected: no horizontal scrolling.*

| ID | Input | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|
| R-W1 | 320 px, all 3 pages | No sideways scroll | OK | PASS | S12-01 |
| R-W2 | 375 px, all 3 pages | No sideways scroll | OK | PASS | S12-01, S12-07..14 |
| R-W3 | 768 px, all 3 pages | No sideways scroll | OK | PASS | S12-01 |
| R-W4 | 1280 px, all 3 pages | No sideways scroll | OK | PASS | S12-01 |
| R-W5 | Android Chrome phone, live site | No sideways scroll | OK | PASS | S9-08 |
| R-W6 | Microsoft Edge, live site | Works, no sideways scroll | OK | PASS | S12-04..06 |

## 9. Performance
*CA1: filter 50 sample activities. Expected: under 50 ms (locally).*

| ID | Input | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|
| F1-13 | Filter 50 activities (3 criteria), average of 1000 runs | < 50 ms | 0.004 ms | PASS | S8-03 |
| L-01 | Lighthouse mobile, Home | Recorded | Perf 79, Acc 100, BP 100, SEO 90 (meta description then added) | PASS | S12-04 |
| L-02 | Lighthouse mobile, My Trip | Recorded | Perf 72, Acc 100, BP 100, SEO 90 | PASS | S12-05 |
| L-03 | Lighthouse mobile, Discover | Recorded | Perf 74, Acc 100, BP 100, SEO 90 | PASS | S12-06 |

Lighthouse mobile simulates a slow 4G phone and warned that browser extensions lowered the runs; network-dependent load time (CDN libraries, fonts) is reported separately from in-browser processing, as planned.

## 10. Resource use
*CA1: network-panel request repeat count. Expected: no new requests per filter or geocoding.*

| ID | Input | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|
| F1-12 | Filter changes on the real page | 0 requests | 0 | PASS | S8-03 |
| D-06 | Same address geocoded again (other case/spaces) | 0 new Google requests | 0 | PASS | S9-04 |
| R-05 | Switch feeds and back | 1 request per feed per session | 4 for 4 feeds; returning made 0 | PASS | S10-05 |

## 11. Discover / RSS recommendations (F3, added after CA1 feedback)

| ID | Input | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|
| R-01 | Open Discover | Ideas as cards, trip picker filled | 2 ideas, trip shown, Save enabled | PASS | S10-01 |
| R-02 | Text cleaning | No `<b>` or `&#39;` | Clean text | PASS | S10-05 |
| R-03 | Google redirect links | Real article link | Unwrapped | PASS | S10-05 |
| R-04 | All 4 feeds | Items or clear empty message | Items / "No ideas in this feed yet…" | PASS | S10-05 |
| R-06 | Keyword search | Matching ideas + count | "Showing 2 of 4" (film), "Showing 1 of 2" (bike) | PASS | S10-02, S12-12 |
| R-07 | Keyword with no match | No-match message | "No ideas match…" | PASS | S10-05 |
| R-10 | Broken XML | Clear error, not cached | "This feed could not be read…" | PASS | S10-05 |
| R-11 | Feed service unreachable | Error, page still usable | Clear message; picker and Refresh work | PASS | S10-05 |
| R-12 | Refresh after failure | Recovers | 1 new request, ideas back | PASS | S10-05 |
| R-13 | Save to trip | My Trip opens, form pre-filled | Correct after fix (form scrolled into view) | PASS (after fix) | S10-03, S12-13 |
| R-14 | Complete and save the idea | Normal activity with Source link | Saved with link | PASS | S10-04 |
| R-15 | Saved idea in the filter | Appears in matching results | Appears | PASS | S10-05 |

## 12. Security of the RSS proxy and page output

| ID | Input | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|
| RSS-01 | Lambda test, `feed=dublin` | 200, Atom XML | 200, `application/atom+xml`, cache 5 min | PASS | S7-03 |
| RSS-02 | Lambda test, `feed=paris` | 400 (allow-list) | 400 "Unknown feed" | PASS | S7-04 |
| RSS-03 | Browser address bar | Feed shown | Feed shown | PASS | S7-06 |
| RSS-04 | From localhost:5500 (allowed origin) | Readable | 200, readable | PASS | S7-08 |
| RSS-05 | From localhost, unknown feed | 400 readable | 400 readable | PASS | S7-08 |
| RSS-06 | From example.com (not allowed) | Blocked by CORS | Blocked | PASS | S7-08 |
| RSS-07 | From live site sologo.netlify.app | Readable | 200, readable | PASS | S7-08 |
| R-08 | Hostile feed: `<script>`, `<img onerror>` | Shown as text, nothing runs | Nothing ran | PASS | S10-05 |
| R-09 | Feed links `javascript:` | Dropped | Dropped | PASS | S10-05 |
| X-01 | Activity title `<img src=x onerror=…>` | Shown as text | Shown as text | PASS | S4-03 |

## 13. Usability (SUS)
*CA1: set tasks, then the SUS questionnaire. Target: SUS 68 or above.*
**Status:** the study is designed and ready, but sessions with participants were not run because of time (agreed with the lecturer). Until then, usability evidence comes from the accessibility checks (section 7), Lighthouse (sections 9 and 24) and the empty/error-state tests (sections 4, 6 and 11). Running the sessions is the first item of future work.

**Instrument (28 Nov 2026):** a SurveyMonkey survey, "SoloGo Usability Evaluation", in three pages:
1. *Participant Information and Consent*: study title, institution, module, supervisor, purpose, what participation involves, right to withdraw, confidentiality and GDPR (data deleted by 31 Jan 2027), risks and benefits, eligibility (18+), contact. Five consent statements; all five must be ticked to continue.
2. *Usability Tasks*: three tasks on the live site with the shared demo account (testb, trip "Dublin city break", 6 activities); task completion and device questions.
3. *Usability Questionnaire*: five statements adapted from SUS items 3, 2, 7, 4 and 9 (Brooke, 1996), rated 1–5, plus an optional comment box. Score = (S1−1)+(5−S2)+(S3−1)+(5−S4)+(S5−1), times 5, giving 0–100.

- Live link: https://www.surveymonkey.com/r/BJKGFR6 (web link collector, anonymous responses ON, no IP addresses stored)
- View-only link (records no answers): https://www.surveymonkey.com/share/00dde90e-105d-4117-b03a-e7f79b4e919a

**Instrument checks (not counted in the application test totals):**

| ID | Input | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|
| QS-01 | Open page 1 at 375 px (phone) | Information readable, consent question and Next button reachable | As expected; progress bar "1 / 3" | PASS | S27-01 |
| QS-02 | Tick 4 of 5 consent statements, press Next | Blocked with a message | "Please tick all five statements to take part…" | PASS | S27-02 |
| QS-03 | Tick all 5, press Next (preview) | Usability Tasks page with Task 1–3 | As expected | PASS | S27-03 |
| QS-04 | Usability Questionnaire page | Five statements with Strongly disagree … Strongly agree; optional comment | As expected | PASS | S27-04 |
| QS-05 | Response count after preview runs | Preview records nothing | 0 responses | PASS | – |
| QS-06 | Collector settings | Anonymous responses ON | ON (checked after reload) | PASS | – |

*Note: one partial response (28 Nov, 14:20) was created by the developer clicking through the live link while checking it. It locked the survey against edits, so it was deleted before the final wording was applied. Checks since then use the view-only link only.*

## 14. Enhancement: Directions (added 20 Nov)
*Each activity with an address gets a Directions button that hands off to Google Maps (SoloGo itself does not plan routes, as stated in CA1). Tested 20 Nov 2026 on localhost:5500 as user A; no data changed.*

| ID | Input | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|
| DIR-01 | My Trip with 4 activities that have addresses | Directions button on each, before Edit and Delete | 4 of 4 cards show Directions, Edit, Delete | PASS | S15-01 |
| DIR-02 | Activity with no address (null) | No Directions button | Only Edit, Delete | PASS | – |
| DIR-03 | Activity with an empty address | No Directions button | Only Edit, Delete | PASS | – |
| DIR-04 | "Cliffs of Moher, Co. Clare" | Maps directions URL, ", Ireland" added | `…/maps/dir/?api=1&destination=Cliffs%20of%20Moher%2C%20Co.%20Clare%2C%20Ireland` | PASS | – |
| DIR-05 | "Trinity College, Dublin, Ireland" | "Ireland" not added twice | Not added twice | PASS | – |
| DIR-06 | "Dingle, co kerry, ireland" (lower case) | "Ireland" not added twice | Not added twice | PASS | – |
| DIR-07 | "O'Connell St & Henry St #2, Dublin" | `&` and `#` encoded so the link is not cut short | `%26` and `%23` in URL | PASS | – |
| DIR-08 | Link attributes | Opens in a new tab with `rel="noopener noreferrer"` | `target=_blank`, `rel=noopener noreferrer` | PASS | – |
| DIR-09 | Open the link for "Spanish Parade, Galway" | Google Maps directions from the user's location | Page title "Your location to Spanish Parade, Galway - Google Maps" (cookies: Reject all) | PASS | S15-03 |
| DIR-10 | Activity title `T <b>x</b>` | Screen-reader label shows it as text | Label "Directions to T <b>x</b> in Google Maps (opens in a new tab)", no markup | PASS | – |
| DIR-11 | Keyboard: Tab to Directions | Visible focus outline | 3 px amber outline | PASS | S15-01 |
| DIR-12 | Width 320 px and 375 px | No sideways scrolling; buttons wrap | No overflow; Delete wraps to a second line | PASS | S15-02 |
| DIR-13 | Browser console | No errors | No errors | PASS | – |

## 15. Enhancement: Undo on delete (added 20 Nov)
*Deleting an activity removes the card at once and shows a toast "“Title” deleted. Undo". The database delete runs only when the toast ends (6 s, a new toast, switching trip, hiding the page, Escape, or clicking another SoloGo page). Deleting a whole trip keeps its confirm pop-up because it removes every activity. Tested 20 Nov 2026 on localhost:5500 as user A (signed-in email checked before every write) with temporary "ZZ" activities, all removed afterwards.*

| ID | Input | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|
| UN-01 | Click Delete (mouse) | No pop-up; card gone at once; toast with Undo; row still in database | As expected | PASS | S16-01 |
| UN-02 | Press Delete with the keyboard | Focus moves to Undo (Delete button has gone) | Focus on Undo | PASS | S16-02 |
| UN-03 | Keyboard delete, wait 8 s with focus on Undo | Timer paused; toast still showing; row kept | First run: toast expired after 6 s and focus was lost (bug). After fix: toast still showing, row kept | PASS (after fix) | S16-02 |
| UN-04 | Press Undo | Card back in the same position; "restored" message; focus on the card's Edit; database untouched | As expected | PASS | – |
| UN-05 | Mouse delete, do nothing | Focus not moved; after 6 s toast closes and row is deleted | Row deleted, toast gone | PASS | – |
| UN-06 | Keyboard delete, then Escape | Row deleted at once; focus on "Saved activities" heading | As expected | PASS | – |
| UN-07 | Delete A, then B straight away | A deleted for real; one toast (for B); Undo restores B only | As expected | PASS | – |
| UN-08 | Delete fails (simulated network error) | Card comes back; error message shown; row kept | "Could not delete "ZZ C": simulated network error"; card back | PASS | – |
| UN-09 | Page hidden (tab switched) while toast shows | Pending delete completed | Row deleted, toast gone | PASS | – |
| UN-10 | Hover the toast 8 s, then move away | Paused while hovered; deleted 6 s after leaving | As expected | PASS | – |
| UN-11 | Delete, then click Discover in the nav within 6 s | Delete completes before the page changes | First run: row was still there (bug). After fix: row deleted, Discover opened | PASS (after fix) | – |
| UN-12 | Delete the activity being edited, then Undo | Edit form resets to "Add an activity"; Undo restores the card | As expected | PASS | – |
| UN-13 | Long title at 375 px | Toast text wraps (3 lines), no sideways scroll | As expected | PASS | S16-03 |
| UN-14 | Delete trip | Still asks for confirmation (removes all its activities) | `confirm()` unchanged; pending activity delete completed first | PASS | – |
| UN-15 | Home, My Trip, Discover after the change | Pages load; toast area present; no console errors | No errors | PASS | – |

## 16. Enhancement: Better loading states (added 20 Nov)
*Shimmering placeholder cards replace the plain "Loading…" text while trips, activities and RSS ideas load; "Sort by distance" shows a spinner and "Finding you…" while the location is found. Placeholders are hidden from screen readers (`aria-hidden`), the list is marked `aria-busy`, and the status area still says what is loading in words. Animation stops when the device asks for reduced motion. Localhost loads in under a second, so requests were slowed in the page (Supabase query step or the feed request delayed by 3–10 s) to see each state. Location was simulated (Eyre Square) because the test browser blocks real location.*

| ID | Input | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|
| LD-01 | My Trip, trips slow to load | Placeholder bar for the trip picker, 3 placeholder cards; filter and "empty" messages hidden; "Loading your trips…" | As expected | PASS | S17-01 |
| LD-02 | Screen-reader view while loading | List `aria-busy="true"`, placeholders `aria-hidden`, status text in words | As expected | PASS | – |
| LD-03 | Loading finishes | Placeholders replaced by the 4 activities; `aria-busy` removed; trip picker and filter shown | As expected | PASS | – |
| LD-04 | Activities fail to load (simulated) | Placeholders removed; "Could not load activities: …" error; next load works | As expected | PASS | – |
| LD-05 | Press Sort by distance (location takes 6 s) | Button disabled with spinner and "Finding you…"; `aria-busy`; status "…can take up to 15 seconds" | As expected | PASS | S17-02 |
| LD-06 | Location found | Button back to map-pin icon, "Update distances", enabled; list sorted (408 m, 564 m, 42.2 km, 139.8 km, same as D tests) | As expected | PASS | – |
| LD-07 | Location blocked | Button resets to "Sort by distance"; existing blocked-location message | As expected | PASS | – |
| LD-08 | Discover, Refresh feed (3 s slower) | 3 placeholder cards, `aria-busy`, Refresh disabled; then 10 ideas and "10 ideas, updated at …" | Placeholders for 3.6 s, then 10 ideas | PASS | S17-03 |
| LD-09 | Discover, feed request fails (simulated) | Placeholders removed; "Could not reach the feed service…"; Refresh enabled | As expected | PASS | – |
| LD-10 | Discover, feed slower than the 10 s limit | Placeholders removed; "The feed took too long to load…" | As expected | PASS | – |
| LD-11 | Choose a feed already loaded this session | Shown at once from the session copy; no placeholders | As expected | PASS | – |
| LD-12 | Reduced motion | Shimmer and spinner stop | `@media (prefers-reduced-motion: reduce)` rule present and loaded; the setting itself could not be switched on in the test browser | PASS (rule checked) | – |
| LD-13 | Console on My Trip and Discover | No errors | No errors | PASS | – |

*Tester error (not an app bug): during LD-08 a 10 s test delay from LD-10 was left in place, so two runs timed out. Calling the feed service directly showed it was fine (200 in 3.2 s cold, 0.3 s warm); after a page reload the test passed.*

## 17. Enhancement: "Already saved" on Discover (added 20 Nov)
*Discover loads the source links of ideas already saved in the chosen trip (one small query, protected by RLS) and shows "✓ Saved in this trip" instead of a second Save button, so the same idea is not added twice. No database change: `activities.source_url` already holds the idea's link. Tested 20 Nov 2026 on localhost:5500 as user A (signed-in email checked before every write); the test activity and a temporary second trip were deleted afterwards.*

| ID | Input | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|
| AS-01 | Open Discover with the Belturbet idea saved on 16 Nov | Its link is recognised as saved | Link loaded; the article has since dropped out of every feed (Google Alerts keeps recent items only), so no label to show | PASS | – |
| AS-02 | Save to trip on a Dublin idea, add 60 min on My Trip, go back to Discover | That idea shows "✓ Saved in this trip" and keeps "Read article"; the other 9 keep Save to trip | As expected | PASS | S18-01 |
| AS-03 | The label | Plain text, not a button, so it cannot be saved again; read out as "Saved in this trip" | `<span>` with icon + text | PASS | S18-01 |
| AS-04 | Keyword "Donaghmede" | 1 idea shown, still labelled | As expected | PASS | – |
| AS-05 | Choose a different trip | Every idea shows Save to trip | 0 labels, 10 Save buttons | PASS | – |
| AS-06 | Choose the first trip again | Label comes back | 1 label | PASS | – |
| AS-07 | Switch trips while the first trip's answer is slow (3 s) | Late answer ignored; labels match the trip now chosen | 0 labels for the second trip | PASS | – |
| AS-08 | Saved-links query fails (simulated) | Every idea keeps its Save button; no error shown (the check is optional) | As expected; next change recovered | PASS | – |
| AS-09 | Delete the saved activity, reload Discover | Save to trip comes back | 0 labels, 10 Save buttons | PASS | – |
| AS-10 | Width 320 px; colours | Label fits, no sideways scroll; readable contrast | Fits; dark mode #c0dd97 on #173404 (same colours as the "ok" status, which passed axe) | PASS | – |
| AS-11 | Browser console | No errors | No errors | PASS | – |

## 18. Enhancement: Share a trip (added 20 Nov)
*A "Share trip" button on My Trip shares the trip as plain text through the Web Share API (the phone's own share menu: WhatsApp, email, ...), a second native device API alongside geolocation (LO3). It shares text, not a link, because RLS keeps every trip private, so a link would show nothing to anyone else. Browsers without Web Share copy the same text to the clipboard. Tested 20 Nov 2026 on localhost:5500 as user A; no data written. The test browser has no Web Share, so the share call was replaced in the page to record what SoloGo sends (SH-03..05); the clipboard path used a real click.*

| ID | Input | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|
| SH-01 | My Trip | "Share trip" button in the trip card, before New trip and Delete trip | As expected | PASS | S19-01 |
| SH-02 | Share text for the test trip | Trip name, notes, then each activity: number, title, minutes, cost, energy, and address on the next line | As expected (€ sign and "Cóilí" accents kept) | PASS | – |
| SH-03 | Web Share available, user shares | `navigator.share` gets title = trip name and the text; no message claimed (the share menu is the feedback) | First version said "Trip shared." (see SH-10 bug). After fix: no message, old message cleared | PASS (after fix) | – |
| SH-04 | User closes the share menu (AbortError) | No message, nothing copied | As expected | PASS | – |
| SH-05 | Web Share fails for another reason | Falls back to the clipboard; "Trip copied…" | As expected | PASS | – |
| SH-06 | No Web Share (this browser), real click | Text copied; "Trip copied. Paste it into a message or email to share it." | Windows clipboard (checked with Get-Clipboard) held the full trip text | PASS | S19-01 |
| SH-07 | Neither Web Share nor clipboard allowed | Error: "Sharing is not available in this browser…" | As expected | PASS | – |
| SH-08 | Trip with no activities and no notes; name containing `<b>` | "No activities saved yet."; name shared as plain text | As expected | PASS | – |
| SH-09 | Width 320 px; console | Buttons wrap, no sideways scroll; no errors | One button per line, no overflow, no errors | PASS | – |
| SH-10 | Real phone (Android, Chrome), live site sologo.netlify.app, user A | Phone share menu opens with the trip text | Android share menu opened with title "West of Ireland weekend" and text "West of Ireland weekend (SoloGo trip) Galway a…"; WhatsApp, Messages, Quick Share, Bluetooth, Drive offered. Bug: "Trip shared." showed as soon as the menu opened, before an app was picked (Jamie confirmed), so it could be wrong if the menu is closed. Fixed: no success message (contacts blurred in the screenshot) | PASS (after fix) | S19-02 |

## 19. Enhancement: Trip date + weather (added 20 Nov)
*Trips get an optional date (new `trips.trip_date` column, covered by the existing owner-only RLS rules). When the date is within Open-Meteo's 16-day forecast range, each activity with a usable address gets a weather badge (icon + words, e.g. "Drizzle · 10°C · 57% rain"). Addresses use the same cached Google lookup as Sort by distance, and all places go to Open-Meteo in one request containing only coordinates and the date. Open-Meteo is free and needs no key. Tested 20 Nov 2026 on localhost:5500 as user A (signed-in email checked before every write); a temporary trip was deleted afterwards and the test trip left dated 22 Nov.*

| ID | Input | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|
| WX-01 | `alter table public.trips add column trip_date date;` in the Supabase SQL Editor | Success; existing trips keep working with no date | "Success. No rows returned"; app unchanged | PASS | S20-01 |
| WX-02 | Trip with no date | No badges, no note; Google script not loaded; Open-Meteo not called | As expected | PASS | – |
| WX-03 | Set Trip date to Sun 22 Nov in the field | Saved to the database; "Trip date saved."; a badge on all 4 activities; "Weather forecast for Sunday, 22 November (Open-Meteo)." | As expected | PASS | S20-02 |
| WX-04 | Compare with a direct Open-Meteo call (Galway, 22 Nov) | Same values | Code 53 Drizzle, 9.9°C → "10°C", 57% rain in both | PASS | S20-02 |
| WX-05 | What is sent | One request for all 4 places; only coordinates and the date | `latitude=52.9715,53.2699,53.2722,54.1019&longitude=…&start_date=2026-11-22&end_date=2026-11-22` | PASS | – |
| WX-06 | Reload the page | Date and badges come back | As expected | PASS | – |
| WX-07 | Date 30 days ahead (20 Dec) | "Weather forecast available closer to the date (up to 16 days ahead)."; no forecast request | 0 requests | PASS | – |
| WX-08 | Past date (1 Nov) | "This trip date has passed, so there is no forecast."; no request | 0 requests | PASS | – |
| WX-09 | Clear the date | Database value NULL; "Trip date removed."; no badges or note | As expected | PASS | – |
| WX-10 | Forecast request fails (simulated) | "The weather forecast is not available right now."; no badges; rest of the page works | As expected | PASS | – |
| WX-11 | Change the date while the previous forecast is slow (3 s) | Late answer ignored; badges and note for the new date | Note "Monday, 23 November", 4 badges | PASS | – |
| WX-12 | Only one place | Open-Meteo returns one object, not a list; still read correctly | `[{ code: 53, maxTemp: 9.8, rainChance: 57 }]` | PASS | – |
| WX-13 | Saving the date fails (simulated) | Error message; field goes back to the saved date | "Could not save the trip date: simulated"; field reset | PASS | – |
| WX-14 | Only address is "Ireland" (too vague) | "No activity address could be found, so there is no forecast." | As expected (in memory, nothing saved) | PASS | – |
| WX-15 | New trip form with a date (24 Nov) | Trip saved with the date; picker shows it; form cleared | As expected (temporary trip deleted after) | PASS | – |
| WX-16 | 320 px width; console in a fresh tab | Field and badges fit, no sideways scroll; no errors | Badge text wraps inside the pill; no errors | PASS | S20-03 |

*Development note: while building, a comment placed inside a line stopped `trip.js` from loading in the test browser ("missing ) after argument list"). It was caught before commit, fixed, and the syntax check is now always run after every edit.*

## 20. Enhancement: Map view (added 20 Nov)
*A List / Map switch on My Trip. Map shows the activities that pass the current filters as pins on a Google Map (same Maps script and cached address lookups as Sort by distance; nothing loads until Map is chosen). Selecting a pin opens a pop-up with the title, address and a Directions button; after Sort by distance a blue dot shows the user. The list stays the accessible view. Standard Google markers are used (the newer Advanced Markers need a Map ID set up in Google Cloud). Tested 20 Nov 2026 on localhost:5500 as user A; no data written (test activities only in memory). Location simulated (Eyre Square) because the test browser blocks real location.*

| ID | Input | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|
| MAP-01 | Open My Trip | List / Map switch shown, List selected (`aria-pressed`); no map created yet | As expected | PASS | – |
| MAP-02 | Press Map | List hidden; map 360 px high; 4 pins; "4 of 4 activities on the map. Select a pin for details and directions." | As expected (zoom fits all 4) | PASS | S21-01 |
| MAP-03 | Select the Galway City Museum pin | Pop-up: title, address, Directions button to the right Google Maps link; dark text on the white pop-up | As expected | PASS | S21-01 |
| MAP-04 | Pop-up in dark mode | Close (✕) button visible | First run: ✕ white on white (bug). After fix: black ✕ | PASS (after fix) | S21-01 |
| MAP-05 | Filter free time 60 min | Only Galway City Museum pinned; "1 of 1 activity…"; street-level zoom | 1 pin, zoom 13 | PASS | – |
| MAP-06 | Filter with no matches (10 min) | "No activities match…"; no pins and no empty map | First run showed an empty map under the message; changed to hide the map. After change: map hidden | PASS (after change) | – |
| MAP-07 | Open Map while nothing matches, then clear the filter | Map appears fully drawn with 4 pins | Tiles drawn, 4 pins | PASS | – |
| MAP-08 | Sort by distance, then Normal order | Blue "You are here" dot added; note "Blue dot: you."; removed after Normal order | As expected | PASS | S21-02 |
| MAP-09 | Extra activity without an address | "5 of 6 activities on the map (1 without a usable address)" | As expected | PASS | – |
| MAP-10 | Activity title `<img src=x onerror=…>` | Pop-up shows it as text, nothing runs | Shown as text, no image element | PASS | – |
| MAP-11 | Keyboard | Pins are focusable buttons named after the activity; Enter opens the pop-up | 4 pins with role button; Enter on "Walk the Cliffs of Moher" opened its pop-up | PASS | – |
| MAP-12 | Google Maps fails to load (simulated) | "The map could not be loaded right now. The list still works."; List works; next try succeeds | As expected | PASS | – |
| MAP-13 | Press List | List back, map and note hidden, `aria-pressed` swapped | As expected | PASS | – |
| MAP-14 | 320 px width; console | Map fits (251 × 360 px), no sideways scroll; no errors | As expected; only Google's notice that `google.maps.Marker` is deprecated (still supported, 12 months' notice before removal) | PASS | S21-03 |

## 21. Design polish: "Fingerpost" (added 20 Nov)
*Design review with Anthropic's frontend-design guidance. Kept: teal brand, coral for distance, dark mode, contrast and focus. Changed: Atkinson Hyperlegible Next font (designed for reading at a glance; type scale 15/17/21/28/36 px); activities as a ruled list instead of identical rounded cards (icon tiles removed); each activity leads with a decision row (time, energy shown as 1-3 bars plus words, cost) with booking and address on a quieter line; weather as a quiet line ("Drizzle, 10°C, 57% chance of rain"); copy without dot-joined strings; Home headline "Two hours free, tired legs, €15 left." One bold element: when sorted by distance, each title becomes an Irish fingerpost sign (white board, black edge, pointed end) with the distance. Tested 20 Nov 2026 on localhost:5500 as user A in a separate browser tab; no data written; location simulated (Eyre Square).*

| ID | Input | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|
| DS-01 | Open Home, My Trip, Discover | Atkinson Hyperlegible Next loads on every page | Font loaded (`document.fonts.check`) | PASS | S22-04 |
| DS-02 | My Trip activity | Title, then "150 min · energy · €12.00" row, then "Booked" and the address, then weather, then buttons | As expected | PASS | S22-01 |
| DS-03 | Energy bars | Bars filled to the energy level (1-3); bars hidden from screen readers; "High energy" etc. in words | As expected | PASS | S22-01 |
| DS-04 | Sort by distance | Known distances shown as fingerposts: name + distance (408 m, 564 m, 42.2 km, 139.8 km); read out as "… 408 m away" | As expected | PASS | S22-01, S22-02 |
| DS-05 | Activity with no address while sorted | Plain title (no sign), "Distance unknown: no address saved", placed last | As expected (in memory) | PASS | – |
| DS-06 | Hero and weather text | "West of Ireland weekend, 4 activities"; "Drizzle, 10°C, 57% chance of rain"; no middle-dot strings left | As expected | PASS | – |
| DS-07 | axe-core 4.10.2 (WCAG 2.1 A/AA) | 0 violations | My Trip sorted, dark and light: 0; Discover: 0; Home: 0 | PASS | – |
| DS-08 | 320 px width, sorted by distance | Signs fit, readable, no sideways scroll | First run: long name squeezed into a tall thin sign (bug). After fix: name wraps, distance on its own line; no overflow | PASS (after fix) | S22-03 |
| DS-09 | Light mode | Sign keeps its black edge round the point; page background #eef1f0 | As expected | PASS | S22-02 |
| DS-10 | Regression: filter 60 min, Map, loading placeholders, console | 1 activity; 4 pins; 3 placeholders (no tile); no errors | As expected | PASS | – |

*Note: the weather wording changed from "57% rain" (WX tests) to "57% chance of rain".*

## 22. Layout "Crossroads" and refinements (added 20 Nov, branch `layout-crossroads`)
*New layout across all pages, built on a branch so the live site kept the Fingerpost design until it was finished. My Trip: trip header (name, notes, date, options menu), a sentence filter ("I have [2 hours] free, [medium] energy, and €[any] to spend."), Add / Edit activity in a dialog (bottom sheet on phones), activities with a Directions link and an options menu. Phones: bottom tab bar. Desktop: My Trip and Discover in two columns. Home: signpost links when signed in, sign-in beside "How SoloGo helps" when signed out. Discover: "Show me [feed] and save ideas to [trip]." Also: credits footer (Open-Meteo CC BY 4.0 attribution), fingerpost logo and favicon, success messages as bottom toasts. Every element ID used by the code was kept. Tested 20 Nov 2026 on localhost:5500 as user A in separate browser tabs (signed-in email checked before any write); no test data left behind; the signed-out Home was shown by switching sections in the page, not by signing out.*

| ID | Input | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|
| LY-01 | My Trip at 1280 px and 1100 px | Two columns: trip and filter on the left (sticky), activities on the right; header lines up with the wider page | 400 px + 732 px columns, side column sticky | PASS | – |
| LY-02 | My Trip at 375 px | Single column, bottom tab bar (Home / My Trip / Discover) with the current page highlighted; no sideways scroll | As expected; tab bar 65 px at the bottom | PASS | S23-01 |
| LY-03 | Trip header | Trip name shown in full; date and options menu on one line ("Date", read out as "Trip date") | First build: name cut off and menu wrapped; fixed (smaller name, menu moved, label shortened) | PASS (after fix) | S23-01 |
| LY-04 | Sentence filter: 2 hours | Same results as the old number box | Galway City Museum, Trad session, Belturbet (3 of 4) | PASS | S23-04 |
| LY-05 | 2 hours + medium energy + €5 | Same rule as F1; "Showing 2 of 4 activities" | As expected; Clear resets all three | PASS | – |
| LY-06 | Add activity | Dialog opens (bottom sheet on phones, full width), title field focused | As expected | PASS | S23-03 |
| LY-07 | Save with a title of spaces | Message shown inside the dialog, dialog stays open | "Please give the activity a name." inside the dialog | PASS | – |
| LY-08 | Cancel / ✕ / Escape | Dialog closes and the form returns to "Add" mode | As expected | PASS | – |
| LY-09 | Edit from an activity's options menu | Dialog opens as "Edit activity" with the values filled in | As expected | PASS | S23-02 |
| LY-10 | Save to trip on Discover (pending idea) | My Trip opens the dialog pre-filled, cursor in Duration | As expected | PASS | – |
| LY-11 | Options menus (trip and activity) | Open on click; close after a choice, on Escape (focus back to the button) or a click elsewhere; one open at a time | As expected | PASS | S23-02 |
| LY-12 | Delete from the menu, then Undo | Activity removed, Undo toast, Undo restores it; nothing deleted in the database | As expected | PASS | – |
| LY-13 | Share trip from the menu | Text copied; menu closes | As expected | PASS | – |
| LY-14 | List / Map switch | One joined control; `aria-pressed` swaps | As expected | PASS | S23-01 |
| LY-15 | Trip with no activities | Blank fingerpost "Your first activity" that opens the Add dialog | As expected (in memory) | PASS | – |
| LY-16 | Activity count and booking | "4 saved" beside Activities; green Booked badge only on the booked activity | As expected | PASS | S23-01 |
| LY-17 | Success messages | "Trip copied", "Trip date saved", "… restored" appear as bottom toasts; errors stay at the top in red | As expected | PASS | S23-01 |
| LY-18 | Success message while an Undo toast is showing | Message goes to the top so the Undo is not cut short | As expected | PASS | – |
| LY-19 | Home signed in, desktop and phone | Signpost: "My Trip" (points right) and "Discover ideas" (points left) link to the right pages; keyboard focus ring visible inside the sign | As expected | PASS | S23-06 |
| LY-20 | Home signed out | Sign-in beside "How SoloGo helps" (desktop); Sign in as the main button; "New here? Create an account" | As expected; first build: right column overlapped the teal band, fixed | PASS (after fix) | S23-05 |
| LY-21 | Password eye | Shows / hides the password; label "Show password" / "Hide password"; focus back to the field | As expected | PASS | S23-05 |
| LY-22 | Discover sentence on a phone | "Show me [feed] and save ideas to [trip]."; first idea starts on the first screen | First idea at 542 px of 812 (was below the fold) | PASS | S23-07 |
| LY-23 | Discover search, feed switch, Refresh | "council": 2 of 10; Galway: 18 ideas; Refresh reloads | As expected | PASS | S23-08 |
| LY-24 | Discover desktop | Two columns, sentence on the left, ideas on the right | As expected | PASS | S23-09 |
| LY-25 | Weather and map when Google refuses lookups (daily quota reached) | Honest message, not "address not found" | Bug: blamed the addresses. After fix: "not available right now" / "could not be checked right now" | PASS (after fix) | – |
| LY-26 | axe-core 4.10.2 (WCAG 2.1 A/AA) on all pages | 0 violations | 0 on My Trip (normal, dialog open, menu open, empty trip), Discover, Home signed in and out, light and dark | PASS | – |

**Google checks (postponed from 20 Nov because testing used up the daily Google lookup quota; the quota worked as designed, refusing instead of charging). Run 28 Nov 2026 on localhost:5500 as user A (email checked before the one write); location simulated in Galway city because the test browser blocks real location:**

| ID | Input | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|
| GQ-01 | Sort by distance on the new layout | Fingerposts with distances as in DS-04, nearest first | Trad session 248 m, Galway City Museum 262 m, Cliffs of Moher 41.6 km, Belturbet 140.5 km; "accurate to about 20 m"; button changes to "Update distances" | PASS | S24-01 |
| GQ-02 | Map view on the new layout | 4 pins, pop-ups, blue dot after sorting | "4 of 4 activities on the map", blue dot in Galway; Cliffs of Moher pin opens a pop-up with title, address and Directions | PASS | S24-02 |
| GQ-03 | Trip date changed to 1 Dec (within 16 days), page reloaded | Date saved; forecast line under the date; weather line on each activity with an address | "Weather forecast for Tuesday, 1 December (Open-Meteo)."; 4 weather lines (e.g. "Rain, 14°C, 94% chance of rain"); date kept after reload. Date set back to 22 Nov afterwards: "date has passed" message, no weather lines | PASS | S24-03 |

*Note (28 Nov): before these checks, sign-in failed with "Failed to fetch" because Supabase had paused the free-tier project after about a week without use (its address no longer existed). Restoring it in the dashboard brought everything back with no data lost. The live site is affected in the same way, so the project must be kept active until marking.*

*Notes: other layout problems found and fixed while building (sentence breaking mid-phrase, a toast that a paused page could leave invisible, the footer position on phones) are design iterations rather than bugs in released code, so they are not counted. Background browser tabs delay events and freeze animations, which caused three false alarms during testing; each was confirmed by re-testing.*


## 23. Automated unit tests (added 28 Nov)
*`tests/unit.test.js` tests the pure logic directly, with no browser, network or database, using Node.js's built-in test runner (`node --test`, Node v24.11.0, nothing installed). The app's browser scripts are loaded into a sandbox (Node `vm`), so the app code was not changed for testing. To check that the tests can catch a bug, they were also run against a copy of filter.js with `<=` changed to `<` for free time: UT-02 failed as it should (the real file was not changed).*

| ID | Input | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|
| UT-01 | Filter with no criteria | All 6 demo activities kept | 6 | PASS | S25-01 |
| UT-02 | 60 and 61 min activities, 60 min free | Only the 60 min one (limit is inclusive) | As expected | PASS | S25-01 |
| UT-03 | Energy low; energy high | Low: 3 low-energy activities; high: all 6 | As expected | PASS | S25-01 |
| UT-04 | Costs "12.00" and "12.01" as text, budget €12 | Only "12.00" kept | As expected | PASS | S25-01 |
| UT-05 | Usability task 2: 2 hours, low, €15 | Chester Beatty Library, National Gallery (2 of 6, same as the app) | As expected | PASS | S25-01 |
| UT-06 | 30 min, low, €5 | Empty list | [] | PASS | S25-01 |
| UT-07 | Filter, then compare the original list | Original list unchanged | Unchanged | PASS | S25-01 |
| UT-08 | Distance from DkIT to DkIT | 0 km | 0 | PASS | S25-01 |
| UT-09 | DkIT to GPO Dublin | Within 1% of Google's 71.20 km (CA1 target) | Within 1% | PASS | S25-01 |
| UT-10 | DkIT→GPO and GPO→DkIT | Same distance | Same | PASS | S25-01 |
| UT-11 | Three places at different distances | Nearest first, distances increasing | Middle, Near, Far | PASS | S25-01 |
| UT-12 | Known, vague and unchecked activities | Known first; vague and unchecked last in original order, with the reason | As expected | PASS | S25-01 |
| UT-13 | Google results: country, county, "Ireland" as natural_feature, a street | First three vague (regression test for bug D-04), street not vague | As expected | PASS | S25-01 |
| UT-14 | Trip date none / past / today / +15 / +16 days | none / past / ok / ok / far | As expected | PASS | S25-01 |
| UT-15 | Weather codes 0, 63, 95, 12345 | Clear, Rain, Thunderstorm, Mixed | As expected | PASS | S25-01 |
| UT-16 | Weather text with values and with nulls | "Rain, 14°C, 94% chance of rain"; "Clear" | As expected | PASS | S25-01 |

## 24. Lighthouse re-run on the new design (28 Nov)
*Microsoft Edge DevTools Lighthouse, mode Navigation, device Mobile, InPrivate window (so extensions did not affect the scores), live site sologo.netlify.app, signed in as the demo user. Run by Jamie.*

| ID | Page | Before (16 Nov, old design) | Now (P / A / BP / SEO) | Result | Evidence |
|---|---|---|---|---|---|
| L2-01 | Home | 79 / 100 / 100 / 90 | 81 / 100 / 100 / 100 | PASS | S26-01 |
| L2-02 | My Trip | 72 / 100 / 100 / 90 | 96 / 100 / 100 / 100 | PASS | S26-02 |
| L2-03 | Discover | 74 / 100 / 100 / 90 | 73 / 100 / 100 / 100 | PASS | S26-03 |

*Notes: SEO rose from 90 to 100 because of the meta descriptions added after the first run (bug L-01..03). Accessibility and best practices stay at 100. Performance is a simulated slow 4G phone and varies between runs; Discover is lowest because it waits for the live feed through AWS and loads web fonts. Pass rule: accessibility 100 and no category below 50.*

## 25. Firefox cross-browser check (28 Nov)
*Mozilla Firefox (desktop, Windows), live site, demo user testb. Earlier testing used only Chromium browsers (Edge, the Claude browser pane, Chrome on Android). Run by Jamie; real location allowed in Firefox (accuracy about 120 m). The blue "you" dot is blurred in S26-04 for privacy.*

| ID | Input | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|
| FF-01 | Sign in | Home "Welcome back, signed in as testb"; My Trip shows "Dublin city break", 6 saved | As expected | PASS | S26-06 |
| FF-02 | 2 hours, low, €15 | "Showing 2 of 6": Chester Beatty Library, National Gallery | As expected | PASS | S26-07 |
| FF-03 | Nearest first, allow location | Fingerposts with distances, nearest first | 57.6 km to 60.7 km, "accurate to about 120 m" | PASS | S26-08 |
| FF-04 | Map | 6 pins and a blue dot | "6 of 6 activities on the map" | PASS | S26-04 |
| FF-05 | ⋯ → Edit → Cancel | Dialog filled in, closes cleanly | As expected; focus in the title field | PASS | S26-09 |
| FF-06 | Date field | Firefox's own date picker opens; field left empty afterwards | As expected | PASS | S26-10 |
| FF-07 | Discover | Dublin feed ideas load | "8 ideas" | PASS | S26-11 |
| FF-08 | Save to trip → Cancel | My Trip dialog filled with the idea; cursor in Duration; nothing saved | As expected; still 6 saved | PASS | S26-12 |
| FF-09 | Responsive mode 325 × 700 | Phone layout with bottom tab bar, no sideways scrolling | As expected (narrower than the 375 px target) | PASS | S26-05 |
| FF-10 | Tab through My Trip | Visible focus ring on each control | Focus ring visible | PASS | S26-13 |
