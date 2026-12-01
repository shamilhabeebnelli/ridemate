# RideMate

Touring trip planner for riders: real road routes, fuel cost, budget and day-wise itineraries. Live at https://ridemate.denelli.in

![RideMate logo](logo.svg)

## Features
- Dashboard with trip totals, recent trips, saved vehicle and a quick fuel calculator
- Plan a trip: start, destination, multiple sightseeing stops, dates, riders, vehicle (brand and model), accommodation, trip type
- Leaflet + OpenStreetMap map with markers and the routed path
- Real road distance and geometry from OSRM. If routing is down, a clear error is shown and no distance is invented
- Place search through Nominatim (OpenStreetMap). No API keys, no paid services
- Modes: motorcycle and bus (road route), flight (great-circle distance), train (rail distance you enter)
- Fuel calculator: fuel = distance / mileage, cost = fuel x petrol price
- Trip budget: fuel, accommodation, food, tolls, parking, other, with an automatic total
- Day-wise itinerary with start time, stops, breaks, distance, estimated arrival and night stay
- My Trips: create, edit, delete, duplicate. Sample trips use real OSRM distances
- PDF export of the itinerary (browser print to PDF)
- Backup and restore as JSON

## Data
Everything is stored in the browser (localStorage, key `ridemate.v1`). All storage goes through the `Store` and `Repo` objects at the top of `app.js`, so Supabase can replace them later without touching the UI.

## Run locally
Static files only. Serve the folder with any static server, for example `python3 -m http.server`, and open it.

## Credits
Map data (c) OpenStreetMap contributors. Routing by the OSRM public demo server. Maps by Leaflet.

## License
MIT
