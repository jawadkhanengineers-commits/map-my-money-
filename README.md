# Map My Money

A production-ready Node.js & Express backend that matches a user's budget and location against real-world venue and pricing data from Google Places or Foursquare Places APIs.

## Features

- **Geospatial Venue Discovery (`geoService.js`)**: Supports both coordinate pairs (`latitude`, `longitude`) and free-text locations (`location`) via Google Geocoding + Google Places Nearby Search or Foursquare Places v3.
- **Budget Analysis & Tiering (`budgetAnalyzerService.js`)**: Maps external `price_level` indicators (with category-based fallback when omitted) to currency-aware cost estimates, filters out venues above budget, and groups matches into:
  - **Budget Friendly** (`<= 40%` of budget)
  - **Fully Covered** (`40% - 75%` of budget)
  - **Splurge** (`75% - 100%` of budget)
- **Security & Validation**: Zod request/env validation, Helmet headers, CORS, IP rate limiting, Axios timeouts, and centralized error handling that never leaks API keys or production stack traces.

## Project Structure

```text
map-my-money/
├── .env.example
├── package.json
├── server.js
├── README.md
├── src/
│   ├── app.js
│   ├── config/
│   │   └── env.js
│   ├── controllers/
│   │   └── recommendationController.js
│   ├── middlewares/
│   │   ├── errorHandler.js
│   │   └── validateRequest.js
│   ├── routes/
│   │   └── recommendationRoutes.js
│   └── services/
│       ├── budgetAnalyzerService.js
│       └── geoService.js
└── tests/
    ├── budgetAnalyzerService.test.js
    ├── geoService.test.js
    └── recommendations.api.test.js
```

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure environment variables:
   ```bash
   cp .env.example .env
   ```
   Set `PLACES_PROVIDER` (`google` or `foursquare`) and `PLACES_API_KEY` in `.env`.

3. Run the server:
   ```bash
   npm start
   # or with watch mode:
   npm run dev
   ```

4. Run tests:
   ```bash
   npm test
   ```

## API Usage

### `GET /health`
Returns service health and active provider metadata.

### `POST /api/v1/recommendations`

**Request Body:**
```json
{
  "budget": 1500,
  "currency": "INR",
  "location": "Koramangala, Bengaluru",
  "radius": 5000,
  "category": "food",
  "limit": 20
}
```
Alternatively, supply `latitude` and `longitude` instead of `location`:
```json
{
  "budget": 60,
  "currency": "USD",
  "latitude": 37.7749,
  "longitude": -122.4194,
  "category": "all"
}
```

**Supported `category` values:** `all`, `food`, `entertainment`, `adventure`, `culture`, `shopping`, `nightlife`.
