# CommuteIQ

## Getting started

### Prerequisites

- Node.js 20 or higher (check with `node -v`)
- npm 10 or higher (ships with Node.js)
- Git
- An ORS API key (free tier is enough), get one at <https://openrouteservice.org/dev/#/signup>

### Clone the repository

```bash
git clone https://github.com/Krost-t/Commute-IQ.git
cd Commute-IQ
```

### Install dependencies

The project is a light monorepo with two folders, each one has its own dependencies.

```bash
cd backend
npm install
cd ../frontend
npm install
cd ..
```

### Configure environment variables

Create a `.env` file inside `backend/` with at least the ORS key:

```bash
ORS_API_KEY=your-openrouteservice-key
PORT=3000
```

The other providers (VBB, Transitous, Open-Meteo, GBFS) do not require any key.

### Run the project locally

In two separate terminals:

```bash
cd backend
npm run dev
```

```bash
cd frontend
npm run dev
```

Backend listens on `http://localhost:3000`, frontend on `http://localhost:5173` by default.

### Run the tests

```bash
cd backend
npx vitest run
```

You should see 5 test files and 32 tests passing.

---

## 1. The need

When I wrote the initial proposal, I started from a simple observation. Most navigation apps just try to find the fastest route between two points, but in real life the "best" route depends on many other things. On a Tuesday at 8:30 AM in the rain, nobody wants to take a bike. Late on a Sunday night, you would rather avoid changing trains at lonely stations. The cheapest is not always the most comfortable, and the fastest is not always the greenest.

The idea behind CommuteIQ (renamed Trace along the way) is therefore a multimodal route planner that compares several modes of transport (transit, car, walking, cycling, shared bike, carpool, flight) and rates each one on 8 contextual dimensions: crowdedness, weather, accessibility, safety, reliability, cost, eco-score, comfort. The example I gave in my proposal was Bernard, who wants to go from the 16th district of Paris to Villeneuve, with a recommendation that needs to adapt to weather and time of day.

## 2. Picking the data sources

The first real task was to map each scoring dimension to a concrete data source.

For transit, I found VBB (transport.rest), a public REST API built on top of HAFAS that covers Berlin and Brandenburg. To extend coverage to the rest of Europe (mainly Paris, to match the Bernard example), I found Transitous, which aggregates several European networks under an OTP-compatible endpoint (OpenTripPlanner).

For active modes and car, OpenRouteService exposes three routing profiles (`foot-walking`, `cycling-regular`, `driving-car`) with a GeoJSON output that Leaflet can consume directly on the frontend.

For weather, Open-Meteo is open, no key required, with a comfortable rate limit and a `current` field that returns in a single call the temperature, precipitation, wind speed and WMO code.

For shared bikes, I chose to go through the GBFS standard rather than each operator's proprietary API. GBFS is maintained by NABSA and implemented by Nextbike, Vélib', Citi Bike and others. As a result, the same parser works for Berlin and Paris, and adding a new city is just adding an entry in the catalog.

For EVs, I had aimed for ChargeTrip via GraphQL. For carpool and flight, there is no free public API, so I assumed from the start that I would have to simulate them.

## 3. Validating the endpoints in Bruno

Before writing any backend code, I wanted to make sure each endpoint actually returned the structure I assumed. I used Bruno as a REST/HTTP client to replay each request by hand, inspect the JSON and write down any gaps between the docs and reality.

### VBB

```bash
GET https://v6.vbb.transport.rest/journeys
  ?from.latitude=52.5219
  &from.longitude=13.4132
  &from.address=origin
  &to.latitude=52.5163
  &to.longitude=13.3777
  &to.address=destination
  &results=4
  &stopovers=false
  &remarks=false
```

No auth needed. Nice surprise: the API accepts raw coordinates in the query string, so I can skip the `GET /locations` step I had planned in the proposal. The response returns a `journeys` array, each journey contains `legs` with `mode`, `departure`, `arrival`, `line`, `walking` and optionally `accessibility`. This is where I get the number of transfers (transfers = number of non-walking legs minus 1) and the geometry, rebuilt from the origin and destination coords of each leg.

### Transitous

```bash
GET https://api.transitous.org/api/v1/plan
  ?fromPlace=48.8566,2.3522
  &toPlace=48.8738,2.295
  &time=2026-06-17T08:30:00Z
  &numItineraries=3
```

Still no key. The response returns `itineraries` containing `legs` with a `legGeometry.points` field encoded as a Google polyline (precision 5). I had to write my own polyline decoder (`backend/src/utils/polyline.ts`) to rebuild the track coordinates.

### OpenRouteService

```bash
POST https://api.openrouteservice.org/v2/directions/cycling-regular/geojson
Headers:
  Authorization: <ORS_API_KEY>
  Content-Type: application/json

Body:
{
  "coordinates": [
    [13.4132, 52.5219],
    [13.3777, 52.5163]
  ]
}
```

I had to generate a personal API key on their portal (the free tier was enough for dev). I replay the same request on all three profiles. ORS returns a GeoJSON FeatureCollection, and `summary.distance` is in meters while `summary.duration` is in seconds, easy to mix up. By the way, ORS responds with a 404 when the distance exceeds a per-profile limit (30 km for walking, 100 km for cycling), so I short-circuit these cases upstream with a haversine check to avoid spamming the API.

### Open-Meteo

```bash
GET https://api.open-meteo.com/v1/forecast
  ?latitude=52.5219
  &longitude=13.4132
  &current=temperature_2m,precipitation,weather_code,wind_speed_10m
  &wind_speed_unit=kmh
```

The response contains `current.weather_code`, which is a WMO integer (61 = light rain, 95 = thunderstorm, and so on). I built a lookup table to expose a readable label on the UI.

### GBFS (Nextbike Berlin, Vélib' Paris)

The GBFS protocol requires three successive requests, which I validated step by step:

```bash
GET https://api.nextbike.net/maps/gbfs/v2/nextbike_bn/gbfs.json
GET <station_information url from the previous feed>
GET <station_status url from the previous feed>
```

`gbfs.json` is the auto-discovery root, it lists the URLs of the versioned feeds. `station_information` is static (lat/lon, capacity, name). `station_status` is real-time (bikes available, docks free, `is_renting`, `is_returning`). I have to merge the two by `station_id` to get a usable state.

### ChargeTrip, BlaBlaCar, flight

For ChargeTrip, I ran the `vehicleList` query in Bruno but quickly realized that the rest of the flow (`newRoute` + WebSocket subscription `routeUpdatedById`) cannot fit inside a synchronous endpoint. Detailed in section 9.

For BlaBlaCar and flight, no free public API was usable. I planned from the start to simulate them with a transparent deterministic computation (tagged `blablacar-mock` and `flight` on the backend side).

## 4. Code architecture

Once the endpoints were validated in Bruno, I moved on to the implementation. The project is structured as a light monorepo with two folders.

The backend is Node.js 20 + TypeScript + Express. TypeScript because I manipulate a lot of heterogeneous external JSON, and static typing saves me from a lot of deserialization bugs. Express for simplicity, with two routes (`POST /api/plan`, `GET /api/coverage`). axios for outgoing requests with a dedicated timeout per provider. Zod to validate and type the incoming body. Vitest for unit and integration tests (providers mocked via `vi.mock`).

The backend tree fits in a few folders:

```bash
backend/src/
  providers/   one file per source (vbb.ts, transitous.ts, ors.ts, openMeteo.ts, sharedBike.ts, ...)
  scoring/     the scoring engine (formulas + weighted aggregation)
  routes/      Express handlers (plan.ts, coverage.ts)
  utils/       shared helpers (TTL cache, polyline, geo/haversine, axios errors)
  types.ts     shared types (RouteOption, ProviderResult, WeatherContext, ...)
```

The frontend is React 18 + Vite + Tailwind + Leaflet. Vite for fast HMR, Tailwind to avoid writing too much custom CSS, Leaflet for the map rendering (the geometries returned by the backend are GeoJSON polylines that I turn into `L.Polyline`).

I have to be transparent here: I am clearly weaker on frontend than on backend, and I used Claude with the `/frontend-designer` skill to scaffold the React components and the layout. I reviewed every component, adapted the props and integration with the API, but the visual structure and Tailwind classes came largely from there. I prefer to say it openly rather than pretend otherwise.

The orchestration on `/api/plan` is a fan-out: a `Promise.all` launches every route provider plus the weather call in parallel, then the result is filtered (modes unrealistic by distance, modes not compatible with wheelchair), passed to the weighted scorer, and sorted.

## 5. The scoring engine

Each dimension produces a score normalized in [0, 1]. The final aggregate is a weighted average:

```bash
finalScore = Σ (w_dim × score_dim) / Σ w_dim
```

Default weights are all 1. The user can override them via a partial `weights` object in the request body, validated by Zod. Example: `{ "eco": 3, "cost": 0 }` favors eco and ignores cost. When `accessibilityMode = "wheelchair"`, the `accessibility` weight is forced to at least 8 and the incompatible modes (cycling, scooter, shared bike) are filtered before scoring.

Here are the actual formulas, dimension by dimension.

| Dimension | Sources | Logic |
|---|---|---|
| Crowdedness | TimeContext (hour, rush, night, weekend) | Per-mode base, minus 0.3 on transit during rush hour, plus 0.1 at night or on weekends for transit/flight |
| Weather | Open-Meteo (rain mm/h, temp, wind km/h, WMO code) | Sheltered modes: 0.95. Exposed modes: start at 1, subtract min(0.6 ; rain × 0.15), subtract 0.2 if temp outside [5, 30], 0.15 if wind > 30 km/h, 0.3 if WMO code ≥ 95 |
| Accessibility | VBB `accessible` flag + per-mode matrix + wheelchair flag from the request | If wheelchair, cycling and scooter are filtered upstream |
| Safety | WeatherContext + TimeContext + transfers | Minus 0.15 at night for active modes, minus 0.1 extra for transit with `transfers ≥ 2` at night, minus 0.1 if rain > 0.5 mm, minus 0.2 in a thunderstorm |
| Reliability | Transfers, duration, mode | Transit: 0.9 minus 0.15 per transfer. Active modes over 60 min: linear penalty up to 0.6 |
| Cost | `costEur` if provided by the provider, otherwise `COST_FLAT[mode] + COST_PER_KM[mode] × distanceKm` | Score = 1 minus (cost / 20), clamped to [0, 1] |
| Eco | `co2Grams` if provided, otherwise `CO2_PER_KM[mode] × distanceKm` (0 for walk/bike, 250 g/km for flight) | Score = 1 minus (grams / 2000), clamped |
| Comfort | Mode, duration, weather | Per-mode base penalized linearly beyond 30 min, extra penalty for active modes in rain or cold |

To answer the question raised in the forum ("how do you go from 4 mm/h of rain to a weather score of 35/100?"), here is the step by step for a `cycling` trip at 22 °C, wind 10 km/h, WMO code 63 (moderate rain):

```bash
score = 1
score -= min(0.6 ; 4 × 0.15) = 0.6   → score = 0.40
temperature inside [5, 30]            → nothing
wind ≤ 30 km/h                        → nothing
WMO code < 95                         → nothing
final score = 0.40, i.e. 40/100
```

The result is consistent: moderate rain on a bike is unpleasant but not a disaster. For a sheltered mode (transit, car, ev, carpool, flight), the weather score stays at 0.95 no matter what.

## 6. Database choice

The project is stateless today: each request hits all external APIs again. That is on purpose for this delivery, but to scale it up, here is the stack I would propose.

**PostgreSQL 16 + PostGIS extension** as the main database. PostgreSQL because the domain entities are relational: a user has custom weights, a user runs plans, a plan produces scored options. Referential integrity and joins are native. More importantly, PostGIS is the open-source reference for spatial data. Concretely it would let me:

* store GBFS stations in a `geom GEOMETRY(Point, 4326)` column indexed with GIST, and answer the "stations within 500 m" query in O(log n) instead of the linear in-memory scan I do today;
* store coverage bounding boxes (VBB, Transitous, GBFS) and test `ST_Contains(coverage, point)` in a single SQL query instead of the manual `pointInBbox`;
* persist route geometries (LINESTRING) returned by ORS / VBB for later analysis (heatmaps, detection of busy corridors).

For raw provider payloads (useful for debugging), I would store them as JSONB on PostgreSQL, which avoids freezing a schema too early. The mature ecosystem around it is a bonus (`pg_cron` extension for periodic jobs, `pg_trgm` for fuzzy station search, TimescaleDB as an option for time series on GBFS statuses).

**Redis** as a complement, for two things: replacing the current in-memory TTL cache with a distributed cache shared across instances (weather and GBFS statuses), and implementing a token bucket rate limiter on external API keys (especially ORS which has a monthly quota).

I dismissed MongoDB as the main database because advanced geospatial queries are more mature on PostGIS, and because the relational constraints of the domain do not map cleanly to documents. MongoDB would only stay relevant to archive large volumes of raw payloads, but JSONB is enough for the current scope.

## 7. Forum feedback

As required, I received two pieces of feedback on Moodle during the peer review phase. The first one from Fahd Belhiba and Rivaldi Ahmad Daffa, the second from Iqra Islamuddina Farhan and Adonis. Their points overlapped on several aspects, which confirmed that there was real work to do.

The points raised, in the order of seriousness I gave them:

* **Latency and fragility**: 4 to 5 API calls in parallel on every request, with no cache. If one is slow or down, the whole request drags on. Explicit suggestion: cache weather for 10 minutes.
* **Opaque scoring**: the final score is out of 100 but no one understands how we get there. Concrete question asked: "how do you go from 4 mm/h to a weather score of 35/100?".
* **Crowdedness and Safety without a real source**: these two dimensions looked like constants per mode, which contradicts the promise of a "dynamic" scoring system.
* **No fallback strategy**: what happens if ChargeTrip times out or if ORS cannot find a cycling route?
* **No proposal for a database architecture** (already covered in section 6, this was Iqra and Adonis's ask).

## 8. Improvements applied

I took the feedback in order, and every fix was committed in the code. The Vitest suite stays green (5 files, 32 tests) after each change.

### 8.1 In-memory TTL cache

I wrote a `TtlCache<T>` utility class in `backend/src/utils/cache.ts`. It is a wrapper around a `Map<string, { value, expiresAt }>` with a `wrap(key, loader)` method that implements the fetch-through pattern (read the cache, otherwise call the loader and memoize). Three uses:

* **Open-Meteo**: TTL 10 min as suggested by Fahd. The key is built with `geoCacheKey(lat, lon, 2)`, which rounds coords to 0.01° (about 1 km), so two nearby users share the same slot.
* **GBFS auto-discovery** (`gbfs.json`): TTL 1 h. Feed URLs almost never change.
* **GBFS station_status**: TTL 60 s. The number of bikes available is volatile, but 60 s is a good trade-off between freshness and call savings when several users query the same city.

### 8.2 Scoring transparency

Rather than abstract the formulas into an external config layer (overkill), I documented each formula explicitly (section 5). The "4 mm/h" example is broken down step by step. I also took the chance to remind that weights are already tunable from the request through the `weights` field, which answers Iqra's question ("are the weights for the 8 dimensions fixed or can the user adjust them?").

### 8.3 A real source for Crowdedness and Safety

This is the most useful feedback from Fahd. Before, `scoreCrowdedness` and `scoreSafety` were constants per mode. Transit was always 0.5, regardless of the hour. It was clearly "hardcoded", to use his own word.

I introduced a `TimeContext` derived from the request timestamp (`backend/src/scoring/index.ts`, `buildTimeContext` function). It exposes `hour`, `dayOfWeek`, `isWeekend`, `isRushHour` (weekday, 7-9 AM or 5-7 PM), `isNight` (before 6 AM or after 9 PM). This context is injected into the scoring and propagated through `meta.time` in the response, so the client can audit it.

Effects on scoring:

* `scoreCrowdedness`: minus 0.3 on transit during rush hour (packed trains on a Tuesday morning, a real signal), plus 0.1 at night or on weekends for transit/flight.
* `scoreSafety`: minus 0.15 at night for active modes (visibility), minus an extra 0.1 for transit with `transfers ≥ 2` at night (lonely stations at night, which matches exactly the Bernard example from the initial proposal).

Honest limit: the real ideal source would be live occupancy data (HAFAS occupancy, Citymapper) and an aggregated crime map. These sources are either paid or not public. At least now the values are not arbitrary anymore: they derive from a signal that is exposed and traceable.

### 8.4 Provider failure fallback

Before, each provider had its own internal try/catch, but the `Promise.all` orchestration meant that if an unexpected exception leaked (typically a synchronous bug in a mock), the whole request failed.

I added a `settleProvider(name, promise)` wrapper in `backend/src/routes/plan.ts` that catches any exception and normalizes it into a degraded `ProviderResult`. The pattern is equivalent to `Promise.allSettled` but keeps a stable `ProviderResult` shape. Consequences:

* A crashing provider no longer invalidates the others.
* The failure is exposed in `meta.providers[]` with a typed `reason` (`no_coverage`, `unavailable`, `rate_limited`, `missing_key`, `network`, `unknown`).
* Weather is explicitly non-critical (`.catch(() => null)`): if Open-Meteo times out, `scoreWeather` falls back to a neutral 0.7 for exposed modes instead of breaking the plan.

## 9. Not delivered

Not every piece of feedback and not every ambition from the initial proposal was followed. Here is an honest status, because it matters for the evaluation.

### ChargeTrip and the EV mode

This is the trickiest point. In the initial proposal, I announced ChargeTrip via GraphQL (`newRoute` mutation, `routeUpdatedById` subscription). I did not plug it in, for five concrete reasons that I own:

* **Async contract incompatible** with a synchronous REST endpoint. ChargeTrip requires `newRoute` → `routeUpdatedById` via WebSocket (typically `graphql-ws`), which pushes the result in chunks over 10 to 30 seconds. My `/api/plan` answers in under 12 seconds via `Promise.all`, and all my other providers are plain REST. Plugging ChargeTrip would have required a dedicated WebSocket lib and a wait logic on the subscription.
* **B2B onboarding is not instant**. No anonymous public key, you have to create a developer account, wait for manual approval, and get `x-app-id` + `x-client-id` for sandbox.
* **Mandatory vehicle selection**. The `newRoute` mutation requires a `vehicleId` from the `vehicleList` query. That implies a UI step for "pick your EV model" and persistence of user preferences, which we do not have yet (the project is stateless).
* **Coverage poorly aligned**. ChargeTrip shines on long trips (above 200 km) where intermediate charging matters. CommuteIQ targets short intra-Berlin or intra-Paris commutes, so the added value would have been marginal.
* **Scope explicitly locked by the assignment**. Pablo asked not to extend the scope significantly. I preferred to invest the time in quality (cache, transparency, fallback) rather than in an integration that would have taken several days.

I could have built a deterministic EV mock, like BlaBlaCar and flight. I chose not to, so I do not hide the gap. The `ev` mode is still declared in `TransportMode`, and the `COST_PER_KM` / `CO2_PER_KM_GRAMS` tables have dedicated entries, so plugging a future EV provider will not require any scoring refactor.

### BlaBlaCar and flight

As planned in section 3, the public BlaBlaCar API is not accessible without a business partnership, and no free flight API returns a credible itinerary. I simulate these two modes with a deterministic computation (distance with a detour factor, average speed, cost per km). The providers are tagged `blablacar-mock` and `flight` on the backend side so the client stays informed.

### Recap

| Proposal / assignment item | Status |
|---|---|
| VBB REST | Delivered |
| Open-Meteo REST | Delivered + 10 min cache |
| OpenRouteService | Delivered, extended to 3 profiles |
| Nextbike | Delivered through generic GBFS |
| ChargeTrip GraphQL | Not delivered, reasons above |
| BlaBlaCar | Simulated (deterministic mock) |
| Flight | Added, simulated (not in the initial proposal) |
| Vélib' Paris | Added (not in the initial proposal) |
| Transitous | Added as a Europe fallback (not in the initial proposal) |
| 8 scoring dimensions | All computed |
| Dynamic Crowdedness and Safety | Hardcoded before, fixed now |
| Map-based frontend | Delivered (React + Leaflet) |
| Database choice | PostgreSQL + PostGIS + Redis (section 6) |

## 10. Conclusion

Trace, in its final version, does what it promised. It queries several data sources (transit, weather, active routing, GBFS), it combines the results through a tunable weighted average, and it ranks them on eight dimensions that finally take the context into account for real (time and weather, via `TimeContext` and `WeatherContext`).

The whole approach feels consistent to me: identifying the needs, mapping them to APIs, validating each request by hand in Bruno, building it in Node/TS, then iterating on the forum feedback. Both reviews were useful, especially the one from Fahd and Rivaldi, which pointed at two real issues (uncontrolled latency and dimensions that were in fact static). The fixes (TTL cache, `TimeContext`, `settleProvider`) clearly improved the consistency of the system.

The items not delivered are owned and documented. ChargeTrip is not plugged in, but the architecture is ready to receive it without refactor. BlaBlaCar and flight are transparent mocks.

The project is delivered on the `main` branch of the repo, tests green, runnable locally with `npm run dev` on both backend and frontend.
