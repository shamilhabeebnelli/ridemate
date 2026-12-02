/* RideMate v1 - static app. Data lives in localStorage behind the Repo layer (swap Repo for Supabase later). */
(function () {
'use strict';
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
var uid = function () { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); };
var num = function (v) { var n = parseFloat(v); return isFinite(n) ? n : 0; };
var r2 = function (n) { return Math.round((n + Number.EPSILON) * 100) / 100; };
var fmtN = function (n, d) { return new Intl.NumberFormat('en-IN', { maximumFractionDigits: d == null ? 2 : d }).format(n); };
var money = function (n) { return '\u20B9' + fmtN(r2(n), 2); };
var clone = function (o) { return JSON.parse(JSON.stringify(o)); };
var pad = function (n) { return (n < 10 ? '0' : '') + n; };

/* ---------- dates ---------- */
function pd(iso) { return new Date(iso + 'T00:00:00Z'); }
function addDays(iso, n) { var d = pd(iso); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function daysBetween(a, b) { return Math.round((pd(b) - pd(a)) / 86400000); }
function fmtDate(iso) { return iso ? pd(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '-'; }
function fmtDay(iso) { return iso ? pd(iso).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }) : ''; }
function todayISO() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function fmtDur(min) { min = Math.round(min); var h = Math.floor(min / 60), m = min % 60; return (h ? h + ' h ' : '') + m + ' min'; }

/* ---------- reference data ---------- */
var BRANDS = {
  'Royal Enfield': ['Meteor 350', 'Classic 350', 'Hunter 350', 'Bullet 350', 'Himalayan 450', 'Interceptor 650', 'Continental GT 650'],
  'KTM': ['Duke 200', 'Duke 390', 'Adventure 390'],
  'Honda': ['CB350', 'Hornet 2.0', 'Unicorn', 'Shine'],
  'Bajaj': ['Pulsar NS200', 'Pulsar 150', 'Dominar 400', 'Avenger Cruise 220'],
  'TVS': ['Apache RTR 160', 'Apache RTR 310', 'Ronin'],
  'Yamaha': ['MT-15', 'R15', 'FZ-S'],
  'Hero': ['Xpulse 200 4V', 'Splendor+', 'Xtreme 160R'],
  'Triumph': ['Speed 400', 'Scrambler 400 X'],
  'Suzuki': ['Gixxer SF', 'V-Strom SX'],
  'Other': []
};
var MODES = { motorcycle: 'Motorcycle', car: 'Car', bus: 'Bus', train: 'Train', flight: 'Flight' };
function fuelMode(m) { return m === 'motorcycle' || m === 'car'; }
var VTYPES = { motorcycle: 'Motorcycle', car: 'Car' };
var CAR_BRANDS = {
  'Maruti Suzuki': ['Alto K10', 'Swift', 'Baleno', 'Dzire', 'Brezza', 'Ertiga', 'Fronx', 'Grand Vitara', 'Wagon R'],
  'Hyundai': ['i10 Nios', 'i20', 'Venue', 'Creta', 'Verna', 'Exter', 'Aura'],
  'Tata': ['Tiago', 'Altroz', 'Punch', 'Nexon', 'Harrier', 'Safari'],
  'Mahindra': ['Thar', 'Scorpio-N', 'XUV700', 'XUV 3XO', 'Bolero'],
  'Toyota': ['Innova Crysta', 'Innova Hycross', 'Fortuner', 'Urban Cruiser Hyryder', 'Glanza'],
  'Honda': ['Amaze', 'City', 'Elevate'],
  'Kia': ['Sonet', 'Seltos', 'Carens'],
  'Renault': ['Kwid', 'Kiger', 'Triber'],
  'Volkswagen': ['Virtus', 'Taigun'],
  'Skoda': ['Slavia', 'Kushaq'],
  'Other': []
};
function brandsFor(type) { return type === 'car' ? CAR_BRANDS : BRANDS; }
var ACCOM = ['Hotel', 'Homestay', 'Hostel', 'Resort', 'Camping / tent', 'Staying with friends or family', 'Not needed'];
var TYPES = { oneday: 'One day', weekend: 'Weekend', multi: 'Multi-day' };

/* ---------- storage layer (Supabase-ready: replace Store + Repo bodies, keep signatures) ---------- */
var Store = {
  KEY: 'ridemate.v1',
  load: function () { try { return JSON.parse(localStorage.getItem(this.KEY)); } catch (e) { return null; } },
  save: function (db) { localStorage.setItem(this.KEY, JSON.stringify(db)); }
};
var db;
function persist() { try { Store.save(db); } catch (e) { toast('Could not save: browser storage is full or blocked.', 1); } }
var Repo = {
  trips: function () { return db.trips; },
  trip: function (id) { return db.trips.filter(function (t) { return t.id === id; })[0]; },
  saveTrip: function (t) {
    t.updatedAt = new Date().toISOString();
    var i = db.trips.findIndex(function (x) { return x.id === t.id; });
    if (i < 0) db.trips.push(t); else db.trips[i] = t;
    persist(); return t;
  },
  removeTrip: function (id) { db.trips = db.trips.filter(function (t) { return t.id !== id; }); if (db.activeTripId === id) db.activeTripId = null; persist(); },
  duplicateTrip: function (id) {
    var s = Repo.trip(id); if (!s) return null;
    var c = clone(s); c.id = uid(); c.name = s.name + ' (copy)'; c.sample = false; c.createdAt = new Date().toISOString();
    Repo.saveTrip(c); return c;
  },
  vehicles: function () { return db.vehicles; },
  vehicle: function (id) { return db.vehicles.filter(function (v) { return v.id === id; })[0]; },
  saveVehicle: function (v) {
    var i = db.vehicles.findIndex(function (x) { return x.id === v.id; });
    if (i < 0) db.vehicles.push(v); else db.vehicles[i] = v;
    persist();
  },
  removeVehicle: function (id) {
    db.vehicles = db.vehicles.filter(function (v) { return v.id !== id; });
    persist();
  }
};

function blankTrip() {
  var d = todayISO();
  return { id: uid(), name: '', mode: 'motorcycle', start: { name: '' }, dest: { name: '' }, stops: [], depart: d, ret: addDays(d, 2), riders: 1,
    vehicleId: '', accom: 'Hotel', type: 'weekend', roundTrip: false, manualKm: '', petrol: null, route: null,
    budget: { accPerNight: 0, foodPerPersonDay: 0, tolls: 0, parking: 0, other: 0 }, itinerary: [], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
}

function seedDb() {
  return { v: 2, rider: 'Rider', petrol: 100, activeTripId: null, vehicles: [], trips: [] };
}
function migrateDb(d) {
  d.vehicles = (d.vehicles || []).filter(function (v) { return v.id !== 'veh-meteor'; }).map(function (v) { if (!v.type) v.type = 'motorcycle'; return v; });
  d.trips = (d.trips || []).filter(function (t) { return !t.sample; });
  d.trips.forEach(function (t) { if (t.vehicleId === 'veh-meteor') t.vehicleId = ''; });
  delete d.defaultVehicleId; d.v = 2; return d;
}

/* ---------- calculations ---------- */
function tripKm(t) { return t.route ? r2(t.route.distanceKm * (t.roundTrip ? 2 : 1)) : 0; }
function tripVeh(t) { return Repo.vehicle(t.vehicleId) || null; }
function tripMileage(t) { var v = tripVeh(t); return v ? v.mileage : 0; }
function tripPetrol(t) { return t.petrol != null && t.petrol !== '' ? num(t.petrol) : db.petrol; }
function fuel(km, mileage, price) { if (!(mileage > 0) || !(km >= 0)) return { l: 0, cost: 0, ok: false }; var l = km / mileage; return { l: l, cost: l * price, ok: true }; }
function tripDays(t) { return t.depart && t.ret && t.ret >= t.depart ? daysBetween(t.depart, t.ret) + 1 : 1; }
function budgetOf(t) {
  var b = t.budget, days = tripDays(t), nights = Math.max(0, days - 1);
  var f = fuelMode(t.mode) ? fuel(tripKm(t), tripMileage(t), tripPetrol(t)) : { l: 0, cost: 0, ok: false };
  var rows = { fuel: f.cost, acc: num(b.accPerNight) * nights, food: num(b.foodPerPersonDay) * Math.max(1, num(t.riders)) * days, tolls: num(b.tolls), parking: num(b.parking), other: num(b.other) };
  var total = rows.fuel + rows.acc + rows.food + rows.tolls + rows.parking + rows.other;
  return { rows: rows, total: total, perRider: total / Math.max(1, num(t.riders)), days: days, nights: nights, fuelInfo: f };
}
function hav(a, b) {
  var R = 6371.0088, rad = Math.PI / 180, dLa = (b.lat - a.lat) * rad, dLo = (b.lon - a.lon) * rad;
  var x = Math.sin(dLa / 2) ^ 0; x = Math.pow(Math.sin(dLa / 2), 2) + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.pow(Math.sin(dLo / 2), 2);
  return 2 * R * Math.asin(Math.sqrt(x));
}
function arrival(day, t) {
  var tm = /^(\d\d):(\d\d)$/.exec(day.startTime || ''); if (!tm) return { text: '-', note: 'Set a start time' };
  var brk = (day.breaks || []).reduce(function (s, b) { return s + num(b.min); }, 0), travel;
  if (day.travelMin !== '' && day.travelMin != null) travel = num(day.travelMin);
  else if (t.route && t.route.durationMin && t.route.distanceKm) travel = num(day.distanceKm) * (t.route.durationMin / t.route.distanceKm);
  else return { text: '-', note: 'Enter travel time (no routed duration for this trip type)' };
  var tot = Math.round(num(tm[1]) * 60 + num(tm[2]) + travel + brk), dayOff = Math.floor(tot / 1440), m = ((tot % 1440) + 1440) % 1440;
  return { text: pad(Math.floor(m / 60)) + ':' + pad(m % 60), note: 'Riding ' + fmtDur(travel) + (brk ? ' + breaks ' + fmtDur(brk) : '') + (dayOff ? ' (arrives +' + dayOff + ' day)' : '') };
}

/* ---------- ui helpers ---------- */
function toast(msg, bad) {
  var el = document.createElement('div'); el.className = 'zq-toast' + (bad ? ' bad' : ''); el.textContent = msg; $('#zqToasts').appendChild(el);
  setTimeout(function () { el.remove(); }, 3800);
}
function modal(html) { var h = $('#zqModal'); h.innerHTML = '<div class="zq-modal" role="dialog" aria-modal="true">' + html + '</div>'; var f = $('input,select,button', h); if (f) f.focus(); }
function closeModal() { $('#zqModal').innerHTML = ''; }
function confirmBox(title, text, label, fn) {
  modal('<h2>' + esc(title) + '</h2><p class="zq-sub">' + esc(text) + '</p><div class="zq-row" style="justify-content:flex-end;margin-top:16px"><button class="zq-btn" data-act="close-modal">Cancel</button><button class="zq-btn zq-btn-pri" id="zqYes">' + esc(label) + '</button></div>');
  $('#zqYes').onclick = function () { closeModal(); fn(); };
}
var ICON = {
  dashboard: '<path d="M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 3v6h8V3z"/>',
  plan: '<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  trips: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  fuel: '<path d="M5 21V4a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v17M3 21h13M14 9h2.500a1.500 1.500 0 0 1 1.500 1.500V16a1.500 1.500 0 0 0 3 0V8l-3-3"/><path d="M7 8h5"/>',
  budget: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h3"/>',
  itinerary: '<rect x="4" y="4" width="16" height="17" rx="2"/><path d="M8 2v4M16 2v4M4 10h16M8 14h4"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>'
};
function ic(n) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICON[n] + '</svg>'; }
var BIKE = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="32" r="7"/><circle cx="37" cy="32" r="7"/><path d="M11 32l7-12h10l9 12M18 20l-3-4h-4M26 20l4 12M22 20l-4 12h12"/></svg>';
var CAR = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><path d="M6 30v-5l4-9h28l4 9v5"/><path d="M4 30h40v6H4z"/><circle cx="13" cy="36" r="4"/><circle cx="35" cy="36" r="4"/><path d="M10 25h28"/></svg>';
function vehCard(v, acts) {
  return '<div class="zq-vcard"><div class="zq-veh">' + ((v.type === 'car') ? CAR : BIKE) + '<div><b>' + esc(v.name) + '</b><div class="zq-sub">' + esc(v.brand) + ' ' + esc(v.model) + '</div><div class="zq-row" style="margin-top:6px;gap:6px"><span class="zq-chip g">' + fmtN(v.mileage, 2) + ' km/l</span><span class="zq-chip m">' + esc(VTYPES[v.type || 'motorcycle']) + '</span></div></div></div>' + (acts ? '<div class="zq-row" style="margin-top:14px">' + acts + '</div>' : '') + '</div>';
}
var PAGES = [
  ['dashboard', 'Dashboard', 'dashboard'], ['plan', 'Plan a Trip', 'plan'], ['trips', 'My Trips', 'trips'], ['fuel', 'Fuel Calculator', 'fuel'],
  ['budget', 'Trip Budget', 'budget'], ['itinerary', 'Itinerary', 'itinerary'], ['settings', 'Settings', 'settings']
];
function field(label, inner, extra) { return '<div class="zq-field"' + (extra || '') + '><label>' + label + '</label>' + inner + '</div>'; }
function empty(title, text, btn) { return '<div class="zq-empty"><b>' + esc(title) + '</b>' + esc(text) + (btn || '') + '</div>'; }
function vehLabel(v) { return v ? v.name + (v.mileage ? ' (' + fmtN(v.mileage, 2) + ' km/l)' : '') : 'No vehicle'; }
function tripLine(t) { return [t.start.name].concat(t.stops.map(function (s) { return s.name; })).concat([t.dest.name]).filter(Boolean).join(' \u2192 '); }
function shortName(n) { return String(n || '').split(',')[0]; }

/* ---------- geocoding + routing (free public services, no keys) ---------- */
var geoCache = {}, geoLast = 0;
async function geocode(q, limit) {
  q = q.trim(); var key = q.toLowerCase() + '|' + (limit || 5);
  if (geoCache[key]) return geoCache[key];
  var wait = geoLast + 1100 - Date.now(); if (wait > 0) await new Promise(function (r) { setTimeout(r, wait); });
  geoLast = Date.now();
  var ctl = new AbortController(), to = setTimeout(function () { ctl.abort(); }, 12000), res;
  try {
    res = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=' + (limit || 5) + '&q=' + encodeURIComponent(q), { signal: ctl.signal, headers: { 'Accept': 'application/json' } });
  } catch (e) { throw new Error('Place search is unreachable right now (nominatim.openstreetmap.org). Check your connection and try again.'); } finally { clearTimeout(to); }
  if (!res.ok) throw new Error('Place search returned HTTP ' + res.status + '. Try again in a moment.');
  var j = await res.json();
  var out = j.map(function (x) { return { name: x.display_name, lat: parseFloat(x.lat), lon: parseFloat(x.lon) }; });
  geoCache[key] = out; return out;
}
async function osrm(pts) {
  var coords = pts.map(function (p) { return p.lon.toFixed(6) + ',' + p.lat.toFixed(6); }).join(';');
  var url = 'https://router.project-osrm.org/route/v1/driving/' + coords + '?overview=full&geometries=geojson&steps=false';
  var ctl = new AbortController(), to = setTimeout(function () { ctl.abort(); }, 25000), res;
  try { res = await fetch(url, { signal: ctl.signal }); }
  catch (e) { throw new Error('Could not reach the routing service (router.project-osrm.org). Check your connection and try again. No distance is shown until a real route is available.'); }
  finally { clearTimeout(to); }
  var j = null; try { j = await res.json(); } catch (e) { /* ignore */ }
  if (!res.ok || !j || j.code !== 'Ok') {
    var code = j && j.code;
    if (code === 'NoRoute') throw new Error('No drivable road route was found between these places. Try a nearer stop or a different point.');
    if (code === 'NoSegment') throw new Error('One of the places is too far from any road. Pick a point closer to a road.');
    throw new Error('The routing service is unavailable' + (res.status ? ' (HTTP ' + res.status + ')' : '') + '. No distance is shown until a real route is available. Try again shortly.');
  }
  var r = j.routes[0], g = r.geometry.coordinates, step = Math.max(1, Math.ceil(g.length / 900)), geo = [];
  for (var i = 0; i < g.length; i += step) geo.push([+g[i][1].toFixed(5), +g[i][0].toFixed(5)]);
  var last = g[g.length - 1]; geo.push([+last[1].toFixed(5), +last[0].toFixed(5)]);
  return { distanceKm: Math.round(r.distance / 100) / 10, durationMin: Math.round(r.duration / 60), legs: r.legs.map(function (l) { return { km: Math.round(l.distance / 100) / 10, min: Math.round(l.duration / 60) }; }), geometry: geo, source: 'OSRM', kind: 'road', at: new Date().toISOString() };
}

/* ---------- state ---------- */
var ui = { draft: null, routeBusy: false, routeErr: '', map: null, layer: null, sugTimer: null, sugSeq: 0 };

/* ---------- router ---------- */
var PAGE_FN = { dashboard: pgDash, plan: pgPlan, trips: pgTrips, fuel: pgFuel, budget: pgBudget, itinerary: pgItin, settings: pgSettings };
function route() {
  var h = location.hash.replace(/^#\/?/, '') || 'dashboard', parts = h.split('/'), name = parts[0];
  if (!PAGE_FN[name]) name = 'dashboard';
  destroyMap();
  var meta = PAGES.filter(function (p) { return p[0] === name; })[0];
  $('#zqTitle').textContent = meta[1]; document.title = meta[1] + ' | RideMate';
  $('#zqNav').innerHTML = PAGES.map(function (p) { return '<a href="#/' + p[0] + '" class="' + (p[0] === name ? 'on' : '') + '" ' + (p[0] === name ? 'aria-current="page"' : '') + '>' + ic(p[2]) + p[1] + '</a>'; }).join('');
  document.body.classList.remove('zq-open'); $('#zqBurger').setAttribute('aria-expanded', 'false');
  var main = $('#zqMain'); main.style.animation = 'none'; void main.offsetWidth; main.style.animation = '';
  PAGE_FN[name](main, parts[1]);
  window.scrollTo(0, 0);
}

/* ---------- dashboard ---------- */
function greet() { var h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; }
function tripCard(t, compact) {
  var b = budgetOf(t), km = tripKm(t);
  return '<article class="zq-card hov zq-trip"><div class="zq-row zq-sp"><h3>' + esc(t.name) + '</h3>' + (t.sample ? '<span class="zq-chip m">Sample</span>' : '') + '</div>' +
    '<div class="zq-trip-route">' + esc(tripLine(t) || 'No route set') + '</div>' +
    '<div class="zq-row"><span class="zq-chip">' + MODES[t.mode] + '</span><span class="zq-chip m">' + TYPES[t.type] + '</span><span class="zq-chip m">' + fmtDate(t.depart) + (t.ret !== t.depart ? ' \u2013 ' + fmtDate(t.ret) : '') + '</span></div>' +
    '<div class="zq-kv"><div><small>Distance</small><b>' + (t.route ? fmtN(km, 1) + ' km' : 'Not routed') + '</b></div><div><small>Riders</small><b>' + t.riders + '</b></div><div><small>Budget</small><b>' + money(b.total) + '</b></div></div>' +
    '<div class="zq-row">' +
    '<button class="zq-btn zq-btn-sm zq-btn-pri" data-act="edit-trip" data-id="' + t.id + '">' + (compact ? 'Open' : 'Edit') + '</button>' +
    (compact ? '' : '<button class="zq-btn zq-btn-sm" data-act="open-itin" data-id="' + t.id + '">Itinerary</button><button class="zq-btn zq-btn-sm" data-act="open-budget" data-id="' + t.id + '">Budget</button><button class="zq-btn zq-btn-sm" data-act="dup-trip" data-id="' + t.id + '">Duplicate</button><button class="zq-btn zq-btn-sm" data-act="pdf" data-id="' + t.id + '">PDF</button><button class="zq-btn zq-btn-sm zq-btn-bad" data-act="del-trip" data-id="' + t.id + '">Delete</button>') +
    '</div></article>';
}
function pgDash(m) {
  var trips = Repo.trips(), km = trips.reduce(function (s, t) { return s + tripKm(t); }, 0);
  var recent = trips.slice().sort(function (a, b) { return (b.updatedAt || '').localeCompare(a.updatedAt || ''); }).slice(0, 3);
  var v = Repo.vehicles()[0] || null;
  m.innerHTML = '<section class="zq-hero"><h2>' + greet() + ', ' + esc(db.rider || 'Rider') + '.</h2><p>Plan the route, count the fuel, split the days. Real road distances from OpenStreetMap routing, nothing invented.</p><button class="zq-btn zq-btn-pri" data-act="new-trip">+ Create New Trip</button></section>' +
    '<div class="zq-grid zq-g2 keep2" style="margin-bottom:16px"><div class="zq-card zq-stat"><b>' + trips.length + '</b><span>Total trips planned</span></div><div class="zq-card zq-stat"><b>' + fmtN(km, 1) + '</b><span>Total kilometres planned (routed trips' + (trips.some(function (t) { return !t.route; }) ? '; unrouted trips not counted' : '') + ')</span></div></div>' +
    '<div class="zq-grid zq-dash"><div><div class="zq-row zq-sp" style="margin-bottom:10px"><h2 style="font-size:18px">Recent trips</h2><a href="#/trips">View all</a></div>' +
    (recent.length ? '<div class="zq-grid zq-g2">' + recent.map(function (t) { return tripCard(t, true); }).join('') + '</div>' : empty('No trips yet', 'Plan your first ride and it will show up here.', '<br><button class="zq-btn zq-btn-pri" data-act="new-trip">Plan a trip</button>')) + '</div>' +
    '<div class="zq-grid" style="align-content:start"><div class="zq-card"><h2>Your vehicle</h2>' + (Repo.vehicles().length ? Repo.vehicles().map(function (x) { return vehCard(x, '<button class="zq-btn zq-btn-sm" data-act="edit-veh" data-id="' + x.id + '">Edit</button>'); }).join('') + '<div style="margin-top:12px"><button class="zq-btn zq-btn-sm" data-act="add-veh">Add vehicle</button></div>' : empty('No vehicle added yet', 'Add your vehicle (type, brand, model and mileage) to calculate fuel.', '<br><button class="zq-btn" data-act="add-veh">Add vehicle</button>')) + '</div>' +
    '<div class="zq-card"><h2>Quick fuel calculator</h2><div class="zq-grid">' +
    field('Distance (km)', '<input class="zq-in" id="qfD" type="number" min="0" step="any" inputmode="decimal" placeholder="e.g. 250">') +
    field('Mileage (km/l)', '<input class="zq-in" id="qfM" type="number" min="0" step="any" inputmode="decimal" value="' + (v ? v.mileage : '') + '">') +
    field('Petrol price (\u20B9/l)', '<input class="zq-in" id="qfP" type="number" min="0" step="any" inputmode="decimal" value="' + db.petrol + '">') +
    '<div id="qfOut" class="zq-sub">Enter a distance to see fuel and cost.</div></div></div></div></div>';
  function upd() { var f = fuel(num($('#qfD').value), num($('#qfM').value), num($('#qfP').value)); $('#qfOut').innerHTML = $('#qfD').value && f.ok ? '<div class="zq-big">' + money(f.cost) + '</div><div class="zq-sub">' + fmtN(r2(f.l), 2) + ' litres of petrol</div>' : (!(num($('#qfM').value) > 0) ? '<span class="zq-err">Mileage must be above 0.</span>' : 'Enter a distance to see fuel and cost.'); }
  ['qfD', 'qfM', 'qfP'].forEach(function (id) { $('#' + id).addEventListener('input', upd); });
}

/* ---------- my trips ---------- */
var tripFilter = { q: '', sort: 'soon' };
function pgTrips(m) {
  m.innerHTML = '<div class="zq-row zq-sp" style="margin-bottom:16px"><div class="zq-row"><input class="zq-in" id="tq" style="width:240px" placeholder="Search trips" value="' + esc(tripFilter.q) + '" aria-label="Search trips"><select class="zq-in" id="ts" style="width:190px" aria-label="Sort trips"><option value="soon">Soonest departure</option><option value="recent">Recently edited</option><option value="name">Name A-Z</option></select></div><button class="zq-btn zq-btn-pri" data-act="new-trip">+ New trip</button></div><div id="tl"></div>';
  $('#ts').value = tripFilter.sort;
  function list() {
    var q = tripFilter.q.toLowerCase(), a = Repo.trips().filter(function (t) { return !q || (t.name + ' ' + tripLine(t)).toLowerCase().indexOf(q) >= 0; });
    a.sort(function (x, y) { return tripFilter.sort === 'name' ? x.name.localeCompare(y.name) : tripFilter.sort === 'recent' ? (y.updatedAt || '').localeCompare(x.updatedAt || '') : (x.depart || '').localeCompare(y.depart || ''); });
    $('#tl').innerHTML = !Repo.trips().length ? empty('No trips saved', 'Create a trip and it is stored on this device.', '<br><button class="zq-btn zq-btn-pri" data-act="new-trip">Plan a trip</button>') : !a.length ? empty('No trips match', 'Try a different search.') : '<div class="zq-grid zq-g2">' + a.map(function (t) { return tripCard(t); }).join('') + '</div>';
  }
  $('#tq').addEventListener('input', function (e) { tripFilter.q = e.target.value; list(); });
  $('#ts').addEventListener('change', function (e) { tripFilter.sort = e.target.value; list(); });
  list();
}

/* ---------- plan a trip ---------- */
function pgPlan(m, id) {
  if (id) { var t = Repo.trip(id); if (t) { if (!ui.draft || ui.draft.id !== id) ui.draft = clone(t); } else { toast('That trip no longer exists.', 1); ui.draft = null; } }
  if (!ui.draft) ui.draft = blankTrip();
  renderPlan(m);
}
function vehOptions(sel, type) {
  var vs = Repo.vehicles().filter(function (v) { return !type || (v.type || 'motorcycle') === type; });
  return vs.map(function (v) { return '<option value="' + v.id + '"' + (v.id === sel ? ' selected' : '') + '>' + esc(vehLabel(v)) + '</option>'; }).join('');
}
function locField(key, label, loc, idx) {
  var a = key === 'stop' ? ' data-loc="stop" data-i="' + idx + '"' : ' data-loc="' + key + '"';
  return '<div class="zq-field" style="flex:1">' + (label ? '<label>' + label + '</label>' : '') + '<input class="zq-in" type="text" autocomplete="off"' + a + ' value="' + esc(loc.name) + '" placeholder="Type a place, pick a suggestion" aria-label="' + esc(label || 'Stop ' + (idx + 1)) + '">' +
    (loc.lat != null ? '<span class="zq-hint zq-ok">\u2713 Located on map</span>' : (loc.name ? '<span class="zq-hint">Pick a suggestion (or press Calculate route to look it up)</span>' : '')) + '<div class="zq-sugg" hidden></div></div>';
}
function renderPlan(m) {
  m = m || $('#zqMain'); var d = ui.draft, exists = !!Repo.trip(d.id), motor = fuelMode(d.mode);
  m.innerHTML = '<div class="zq-grid" style="grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);align-items:start" id="zqPlan"><form class="zq-card" id="zqForm" novalidate autocomplete="off"><h2>' + (exists ? 'Edit trip' : 'Plan a new trip') + '</h2>' +
    '<div class="zq-grid">' +
    field('Trip name (optional)', '<input class="zq-in" data-k="name" value="' + esc(d.name) + '" placeholder="Auto: start to destination">') +
    '<div class="zq-field"><label>Travel mode</label><div class="zq-seg" role="group">' + Object.keys(MODES).map(function (k) { return '<button type="button" data-act="mode" data-v="' + k + '" class="' + (d.mode === k ? 'on' : '') + '">' + MODES[k] + '</button>'; }).join('') + '</div>' +
    (d.mode === 'bus' ? '<span class="zq-hint">Bus uses the real road distance (a car-speed route, so buses may take longer).</span>' : d.mode === 'flight' ? '<span class="zq-hint">Flight distance is the great-circle (straight-line) distance between places, calculated from their map coordinates. No fares or schedules.</span>' : d.mode === 'train' ? '<span class="zq-hint">No free rail routing exists, so enter the rail distance from your ticket or timetable.</span>' : '') + '</div>' +
    locField('start', 'Starting location', d.start) +
    '<div class="zq-field"><label>Sightseeing stops (in order)</label><div id="zqStops">' + d.stops.map(function (s, i) {
      return '<div class="zq-stoprow"><em>' + (i + 1) + '</em>' + locField('stop', '', s, i) + '<div class="zq-row" style="flex-wrap:nowrap;margin-top:4px"><button type="button" class="zq-btn zq-btn-sm" data-act="stop-up" data-i="' + i + '" aria-label="Move stop up"' + (i === 0 ? ' disabled' : '') + '>\u2191</button><button type="button" class="zq-btn zq-btn-sm" data-act="stop-dn" data-i="' + i + '" aria-label="Move stop down"' + (i === d.stops.length - 1 ? ' disabled' : '') + '>\u2193</button><button type="button" class="zq-btn zq-btn-sm zq-btn-bad" data-act="stop-rm" data-i="' + i + '" aria-label="Remove stop">\u2715</button></div></div>';
    }).join('') + '</div><div><button type="button" class="zq-btn zq-btn-sm" data-act="stop-add">+ Add sightseeing stop</button></div></div>' +
    locField('dest', 'Destination', d.dest) +
    (d.mode === 'train' ? field('Rail distance (km, one way)', '<input class="zq-in" type="number" min="0" step="any" inputmode="decimal" data-k="manualKm" value="' + esc(d.manualKm) + '" placeholder="e.g. 412">') : '') +
    '<label class="zq-check"><input type="checkbox" data-k="roundTrip"' + (d.roundTrip ? ' checked' : '') + '> Return by the same route (doubles the distance)</label>' +
    '<div><button type="button" class="zq-btn zq-btn-pri" data-act="calc-route"' + (ui.routeBusy ? ' disabled' : '') + '>' + (d.mode === 'flight' ? 'Calculate distance' : d.mode === 'train' ? 'Use rail distance' : 'Calculate route') + '</button></div><div id="zqRouteInfo"></div>' +
    '<div class="zq-grid zq-g2 keep2">' + field('Departure date', '<input class="zq-in" type="date" data-k="depart" value="' + esc(d.depart) + '">') + field('Return date', '<input class="zq-in" type="date" data-k="ret" value="' + esc(d.ret) + '"' + (d.type === 'oneday' ? ' disabled' : '') + '>') + '</div>' +
    '<div class="zq-field"><label>Trip type</label><div class="zq-seg" role="group">' + Object.keys(TYPES).map(function (k) { return '<button type="button" data-act="type" data-v="' + k + '" class="' + (d.type === k ? 'on' : '') + '">' + TYPES[k] + '</button>'; }).join('') + '</div><span class="zq-hint" id="zqDays"></span></div>' +
    '<div class="zq-grid zq-g2 keep2">' + field('Number of riders', '<input class="zq-in" type="number" min="1" step="1" inputmode="numeric" data-k="riders" value="' + esc(d.riders) + '">') + field('Accommodation', '<select class="zq-in" data-k="accom">' + ACCOM.map(function (a) { return '<option' + (a === d.accom ? ' selected' : '') + '>' + a + '</option>'; }).join('') + '</select>') + '</div>' +
    (motor ? '<div class="zq-field"><label>Vehicle</label><div class="zq-row" style="flex-wrap:nowrap"><select class="zq-in" data-k="vehicleId">' + (Repo.vehicles().filter(function (v) { return (v.type || 'motorcycle') === d.mode; }).length ? '<option value="">Choose a vehicle</option>' + vehOptions(d.vehicleId, d.mode) : '<option value="">No ' + MODES[d.mode].toLowerCase() + ' added yet</option>') + '</select><button type="button" class="zq-btn" data-act="add-veh">+ New</button></div><span class="zq-hint">You add your own vehicle: type, brand, model and mileage. Nothing is saved for you.</span></div>' : '') +
    '<div id="zqFormErr" class="zq-err" role="alert"></div>' +
    '<div class="zq-row"><button type="submit" class="zq-btn zq-btn-pri">' + (exists ? 'Save changes' : 'Save trip') + '</button>' + (exists ? '<button type="button" class="zq-btn" data-act="open-itin" data-id="' + d.id + '">Itinerary</button><button type="button" class="zq-btn" data-act="open-budget" data-id="' + d.id + '">Budget</button>' : '') + '<button type="button" class="zq-btn zq-btn-ghost" data-act="new-trip">Clear form</button></div>' +
    '</div></form><div style="position:sticky;top:84px"><div class="zq-card"><h2>Route map</h2><div class="zq-map" id="zqMap"></div><p class="zq-hint" style="margin-bottom:0">Map data \u00A9 OpenStreetMap contributors. Routing by OSRM (free public demo server).</p></div></div></div>';
  if (window.innerWidth < 960) $('#zqPlan').style.gridTemplateColumns = '1fr';
  updDays(); updRouteInfo(); initMap(); updSights();
}
function updDays() {
  var el = $('#zqDays'); if (!el || !ui.draft) return; var d = ui.draft;
  el.textContent = d.ret >= d.depart ? tripDays(d) + ' day' + (tripDays(d) > 1 ? 's' : '') + ', ' + Math.max(0, tripDays(d) - 1) + ' night' + (tripDays(d) > 2 ? 's' : '') : 'Return date must be on or after departure.';
  if (d.ret < d.depart) el.className = 'zq-hint zq-err';
}

function dial(label, val, max, unit, txt) {
  var f = Math.max(0, Math.min(1, val / max)), a = Math.PI * (0.75 + 1.5 * f), cx = 60, cy = 60, r = 46;
  var x = cx + r * Math.cos(a), y = cy + r * Math.sin(a), nx = cx + 34 * Math.cos(a), ny = cy + 34 * Math.sin(a);
  var arc = function (t) { var an = Math.PI * (0.75 + 1.5 * t); return (cx + r * Math.cos(an)).toFixed(1) + ' ' + (cy + r * Math.sin(an)).toFixed(1); };
  var ticks = ''; for (var i = 0; i <= 10; i++) { var an = Math.PI * (0.75 + 0.15 * i), c = Math.cos(an), sn = Math.sin(an); ticks += '<line x1="' + (cx + 52 * c).toFixed(1) + '" y1="' + (cy + 52 * sn).toFixed(1) + '" x2="' + (cx + 57 * c).toFixed(1) + '" y2="' + (cy + 57 * sn).toFixed(1) + '"/>'; }
  return '<div class="zq-dial"><svg viewBox="0 0 120 120" role="img" aria-label="' + esc(label) + ' ' + esc(txt) + ' ' + unit + '"><circle cx="60" cy="60" r="58" class="bz"/><g class="tk">' + ticks + '</g><path d="M' + arc(0) + ' A46 46 0 ' + (f > 0.667 ? 1 : 0) + ' 1 ' + x.toFixed(1) + ' ' + y.toFixed(1) + '" class="ar"/><line x1="60" y1="60" x2="' + nx.toFixed(1) + '" y2="' + ny.toFixed(1) + '" class="nd"/><circle cx="60" cy="60" r="5" class="hb"/><text x="60" y="88" class="tv">' + esc(txt) + '</text><text x="60" y="100" class="tu">' + unit + '</text></svg><span>' + esc(label) + '</span></div>';
}
function cockpit(d) {
  var v = Repo.vehicle(d.vehicleId); if (!d.route || !fuelMode(d.mode) || !v || !(v.mileage > 0)) return '';
  var km = tripKm(d), f = fuel(km, v.mileage, db.petrol || 0), car = d.mode === 'car';
  var max = function (x) { var p = Math.pow(10, Math.floor(Math.log10(Math.max(x, 1)))); return Math.ceil(x * 1.15 / p) * p || 10; };
  var wheel = car ? '<svg class="zq-wheel" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" fill="none" stroke="currentColor" stroke-width="9"/><circle cx="60" cy="60" r="12" fill="currentColor"/><path d="M10 62h38M72 62h38M60 72v40" stroke="currentColor" stroke-width="8" stroke-linecap="round"/></svg>' :
    '<svg class="zq-bars" viewBox="0 0 240 40" aria-hidden="true"><path d="M6 24h54l14-10h92l14 10h54" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="14" cy="24" r="9" fill="currentColor"/><circle cx="226" cy="24" r="9" fill="currentColor"/></svg>';
  return '<div class="zq-cockpit ' + (car ? 'car' : 'bike') + '"><div class="zq-cp-h"><b>' + (car ? 'Driver\u2019s seat' : 'Rider\u2019s view') + '</b><span>' + esc(v.name) + '</span></div><div class="zq-dials">' +
    dial('Distance', km, max(km), 'km', fmtN(km, 0)) + (car ? wheel : '') + dial('Fuel needed', f.l, max(f.l), 'litres', fmtN(f.l, 1)) + (car ? '' : '') + dial('Mileage', v.mileage, car ? 40 : 80, 'km/l', fmtN(v.mileage, 1)) + '</div>' + (car ? '' : wheel) + '<div class="zq-hint">Dials show this trip\u2019s calculated distance, fuel and your vehicle\u2019s mileage. The needle is only a visual scale.</div></div>';
}
function updRouteInfo() {
  var el = $('#zqRouteInfo'); if (!el) return; var d = ui.draft, r = d.route, h = '';
  if (ui.routeBusy) h = '<div class="zq-banner info"><span class="zq-row"><span class="zq-spin" style="width:18px;height:18px;border-width:2px"></span> Looking up places and calculating the route\u2026</span></div>';
  else if (ui.routeErr) h = '<div class="zq-banner bad" role="alert"><span>' + esc(ui.routeErr) + '</span><button type="button" class="zq-btn zq-btn-sm" data-act="calc-route">Try again</button></div>';
  else if (r) {
    var total = tripKm(d);
    h = '<div class="zq-banner ok"><div><b>' + fmtN(total, 1) + ' km</b>' + (d.roundTrip ? ' round trip (' + fmtN(r.distanceKm, 1) + ' km each way)' : ' one way') + (r.durationMin ? ' \u00B7 about ' + fmtDur(r.durationMin * (d.roundTrip ? 2 : 1)) + ' routed driving time' : '') +
      '<div class="zq-hint">' + (r.kind === 'road' ? 'Road distance from OSRM (OpenStreetMap data).' : r.kind === 'air' ? 'Great-circle (straight-line) distance, not an air route.' : 'Rail distance entered by you; the map line is straight and only shows the places.') + '</div>' +
      (r.legs && r.legs.length > 1 ? '<div class="zq-hint">Legs: ' + r.legs.map(function (l) { return fmtN(l.km, 1) + ' km'; }).join(' + ') + '</div>' : '') + '</div></div>';
  } else h = '<div class="zq-hint">Route not calculated yet. No distance is shown until a real route exists.</div>';
  el.innerHTML = h + cockpit(d);
}
function allLocs(d) { return [d.start].concat(d.stops).concat([d.dest]); }
function invalidateRoute() { ui.draft.route = null; ui.draft.sights = null; ui.sightsErr = ''; ui.sightsBusy = false; updSights();ui.routeErr = ''; updRouteInfo(); drawMap(); }
async function calcRoute() {
  var d = ui.draft; if (ui.routeBusy) return;
  d.stops = d.stops.filter(function (s) { return s.name.trim(); });
  ui.routeErr = ''; ui.routeBusy = true; renderPlanKeep();
  try {
    if (!d.start.name.trim() || !d.dest.name.trim()) throw new Error('Enter a starting location and a destination first.');
    var locs = allLocs(d);
    for (var i = 0; i < locs.length; i++) {
      if (locs[i].lat == null) {
        var res = await geocode(locs[i].name, 1);
        if (!res.length) throw new Error('Could not find "' + locs[i].name + '" on the map. Try a nearby town name or pick one of the suggestions.');
        locs[i].name = res[0].name; locs[i].lat = res[0].lat; locs[i].lon = res[0].lon;
      }
    }
    if (d.mode === 'flight') {
      var km = 0, legs = []; for (var j = 0; j < locs.length - 1; j++) { var k = hav(locs[j], locs[j + 1]); legs.push({ km: Math.round(k * 10) / 10, min: 0 }); km += k; }
      d.route = { distanceKm: Math.round(km * 10) / 10, durationMin: 0, legs: legs, geometry: locs.map(function (l) { return [l.lat, l.lon]; }), source: 'great-circle', kind: 'air', at: new Date().toISOString() };
    } else if (d.mode === 'train') {
      var mk = num(d.manualKm); if (!(mk > 0)) throw new Error('Enter the rail distance in km (from your ticket or timetable).');
      d.route = { distanceKm: mk, durationMin: 0, legs: [{ km: mk, min: 0 }], geometry: locs.map(function (l) { return [l.lat, l.lon]; }), source: 'manual', kind: 'manual', at: new Date().toISOString() };
    } else { d.route = await osrm(locs); }
  } catch (e) { d.route = null; ui.routeErr = e.message || 'Something went wrong while calculating the route.'; }
  ui.routeBusy = false; renderPlanKeep();
  if (d.route && d.route.kind === 'road') fetchSights();
}
function renderPlanKeep() { if (location.hash.indexOf('#/plan') === 0) { var y = window.scrollY; renderPlan(); window.scrollTo(0, y); } }


/* ---------- sightseeing along the route (OpenStreetMap via Overpass; real mapped places only) ---------- */
var OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
var SIGHT_KM = 2.5;
function sightCat(t) {
  if (t._d) return String(t._d).replace(/^./, function (c) { return c.toUpperCase(); }).slice(0, 48);
  var m = { attraction: 'Attraction', viewpoint: 'Viewpoint', museum: 'Museum', zoo: 'Zoo', theme_park: 'Theme park', gallery: 'Gallery', artwork: 'Artwork' };
  if (t.waterway === 'waterfall' || t.natural === 'waterfall') return 'Waterfall';
  if (t.natural) return { beach: 'Beach', peak: 'Peak', hot_spring: 'Hot spring', cave_entrance: 'Cave' }[t.natural] || 'Natural feature';
  if (t.boundary === 'national_park') return 'National park';
  if (t.leisure === 'nature_reserve') return 'Nature reserve';
  if (t.historic) return 'Historic: ' + String(t.historic).replace(/_/g, ' ');
  if (t.tourism) return m[t.tourism] || 'Attraction';
  return 'Place';
}
function sightSample(g) {
  var out = [g[0]], acc = 0, step = Math.max(8, (function () { var tot = 0; for (var i = 1; i < g.length; i++) tot += hav({ lat: g[i - 1][0], lon: g[i - 1][1] }, { lat: g[i][0], lon: g[i][1] }); return tot / 26; })());
  for (var i = 1; i < g.length; i++) { acc += hav({ lat: g[i - 1][0], lon: g[i - 1][1] }, { lat: g[i][0], lon: g[i][1] }); if (acc >= step) { out.push(g[i]); acc = 0; } }
  if (out[out.length - 1] !== g[g.length - 1]) out.push(g[g.length - 1]);
  return out;
}

var WIKI_RX = /waterfall|falls|viewpoint|hill station|\bhill\b|peak|mountain|beach|\blake\b|\bdam\b|reservoir|national park|theme park|amusement park|wildlife|sanctuary|nature reserve|\bforest\b|\bfort\b|palace|temple|church|mosque|\bcave|garden|museum|monument|heritage|tourist|island|backwater|lighthouse|shrine|ghat|valley|\bzoo\b|aquarium|ruins/i;
var WIKI_TOP = /waterfall|falls|viewpoint|hill station|\bhill\b|peak|mountain|beach|\blake\b|\bdam\b|national park|wildlife|sanctuary|nature reserve|\bfort\b|palace|\bcave|museum|heritage|island|backwater|lighthouse|valley|\bzoo\b|ruins/i;
async function wikiSights(g, cum) {
  var pts = [], last = -99;
  for (var i = 0; i < g.length; i++) { if (cum[i] - last >= 10 || i === g.length - 1) { pts.push(g[i]); last = cum[i]; } }
  var out = {};
  await Promise.all(pts.map(async function (p) {
    var url = 'https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*&generator=geosearch&ggscoord=' + p[0].toFixed(4) + '%7C' + p[1].toFixed(4) + '&ggsradius=6000&ggslimit=40&prop=coordinates%7Cdescription&colimit=40';
    var res = await fetch(url); if (!res.ok) throw new Error('HTTP ' + res.status);
    var j = await res.json();
    ((j.query && j.query.pages) || []).forEach(function (pg) { if (pg.coordinates && pg.coordinates[0] && pg.description) out[pg.pageid] = pg; });
  }));
  return Object.keys(out).map(function (k) { return out[k]; }).filter(function (pg) { return WIKI_RX.test(pg.description); });
}
async function fetchSights() {
  var d = ui.draft; if (!d || !d.route || d.route.kind !== 'road' || ui.sightsBusy) return;
  var at = d.route.at; ui.sightsBusy = true; ui.sightsErr = ''; updSights();
  try {
    var g = d.route.geometry, sm = sightSample(g), path = sm.map(function (p) { return p[0].toFixed(4) + ',' + p[1].toFixed(4); }).join(',');
    var around = '(around:' + (SIGHT_KM * 1000) + ',' + path + ')';
    var q = '[out:json][timeout:25];(' +
      'nwr' + around + '["tourism"~"^(attraction|viewpoint|museum|zoo|theme_park|gallery)$"]["name"];' +
      'nwr' + around + '["historic"~"^(castle|fort|monument|ruins|archaeological_site|memorial|palace)$"]["name"];' +
      'nwr' + around + '["natural"~"^(waterfall|beach|peak|hot_spring|cave_entrance)$"]["name"];' +
      'nwr' + around + '["waterway"="waterfall"]["name"];' +
      'nwr' + around + '["leisure"="nature_reserve"]["name"];' +
      'nwr' + around + '["boundary"="national_park"]["name"];' +
      ');out center tags 600;';
    var j = null, lastErr = '';
    for (var u = 0; u < OVERPASS.length && !j; u++) {
      try {
        var ctl = new AbortController(), to = setTimeout(function () { ctl.abort(); }, 12000);
        var res = await fetch(OVERPASS[u], { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: ctl.signal });
        clearTimeout(to);
        if (!res.ok) { lastErr = 'HTTP ' + res.status; continue; }
        j = await res.json();
      } catch (e) { lastErr = e.message || 'network error'; }
    }
    var wiki = null;
    if (!j) {
      try {
        var cum0 = [0]; for (var q0 = 1; q0 < g.length; q0++) cum0.push(cum0[q0 - 1] + hav({ lat: g[q0 - 1][0], lon: g[q0 - 1][1] }, { lat: g[q0][0], lon: g[q0][1] }));
        wiki = await wikiSights(g, cum0);
      } catch (e2) { throw new Error('Could not reach the places services (OpenStreetMap Overpass: ' + lastErr + '; Wikipedia: ' + (e2.message || 'network error') + '). No suggestions are shown until one answers.'); }
    }
    if (!d.route || d.route.at !== at) return;
    var cum = [0]; for (var i = 1; i < g.length; i++) cum.push(cum[i - 1] + hav({ lat: g[i - 1][0], lon: g[i - 1][1] }, { lat: g[i][0], lon: g[i][1] }));
    var seen = {}, items = [];
    (wiki ? wiki.map(function (pg) { return { type: 'wiki', id: pg.pageid, lat: pg.coordinates[0].lat, lon: pg.coordinates[0].lon, tags: { name: pg.title, _d: pg.description } }; }) : (j.elements || [])).forEach(function (el) {
      var t = el.tags || {}, lat = el.lat != null ? el.lat : el.center && el.center.lat, lon = el.lon != null ? el.lon : el.center && el.center.lon;
      if (!t.name || lat == null) return;
      var key = t.name.toLowerCase(); if (seen[key]) return;
      var best = 1e9, bi = 0, P = { lat: lat, lon: lon };
      for (var k = 0; k < g.length; k++) { var dd = hav(P, { lat: g[k][0], lon: g[k][1] }); if (dd < best) { best = dd; bi = k; } }
      if (best > SIGHT_KM + 0.4) return;
      seen[key] = 1;
      items.push({ name: t.name, cat: sightCat(t), lat: lat, lon: lon, off: Math.round(best * 10) / 10, at: Math.round(cum[bi]), feat: t._d ? WIKI_TOP.test(t._d) : !!(t.wikidata || t.wikipedia), osm: (el.type === 'wiki' ? 'wiki' : el.type) + '/' + el.id });
    });
    var total = items.length;
    if (items.length > 30) { items.sort(function (a, b) { return (b.feat - a.feat) || (a.off - b.off); }); items = items.slice(0, 30); }
    items.sort(function (a, b) { return a.at - b.at; });
    d.sights = { items: items, total: total, at: new Date().toISOString(), source: wiki ? 'Wikipedia articles with coordinates (Overpass was unreachable)' : 'OpenStreetMap via Overpass' };
  } catch (e) { ui.sightsErr = e.message || 'Could not load sightseeing suggestions.'; }
  ui.sightsBusy = false; updSights(); drawMap();
}

function stopPicker() {
  var d = ui.draft, h = '<h2>Add sightseeing stops</h2>';
  var have = {}; d.stops.forEach(function (x) { have[(x.name || '').toLowerCase()] = 1; });
  if (!d.route) h += '<p class="zq-hint">Calculate a road route first (start and destination), then the best mapped sights along it appear here to tick.</p>';
  else if (d.route.kind !== 'road') h += '<p class="zq-hint">Suggestions need a road route (motorcycle, car or bus).</p>';
  else if (ui.sightsBusy) h += '<div class="zq-row"><span class="zq-spin" style="width:18px;height:18px;border-width:2px"></span> Finding places along your route\u2026 reopen this in a moment.</div>';
  else if (ui.sightsErr) h += '<div class="zq-banner bad" role="alert"><span>' + esc(ui.sightsErr) + '</span></div><div style="margin-top:10px"><button type="button" class="zq-btn zq-btn-sm" data-act="sights-retry-close">Try again</button></div>';
  else if (d.sights && d.sights.items.length) {
    h += '<p class="zq-hint">Tick the places you want as stops. Listed in the order you reach them. Source: ' + esc(d.sights.source) + '.</p><div class="zq-pick" id="zqPick">' + d.sights.items.map(function (x, i) {
      var on = have[x.name.toLowerCase()];
      return '<label class="zq-pickrow' + (on ? ' on' : '') + '"><input type="checkbox" data-pi="' + i + '"' + (on ? ' checked disabled' : '') + '><span><b>' + esc(x.name) + '</b><small>' + esc(x.cat) + ' \u00B7 ' + x.at + ' km from start' + (x.off >= 0.1 ? ' \u00B7 ' + x.off + ' km off route' : '') + (on ? ' \u00B7 already added' : '') + '</small></span></label>';
    }).join('') + '</div>';
  } else if (d.sights) h += '<p class="zq-hint">No named sights are mapped along this road in OpenStreetMap. Nothing has been invented. You can still type a stop.</p>';
  else h += '<div><button type="button" class="zq-btn" data-act="sights-retry-close">Find sights along the route</button></div>';
  h += '<div class="zq-row zq-sp" style="margin-top:14px"><button type="button" class="zq-btn zq-btn-sm" data-act="stop-manual">Type a stop instead</button><div class="zq-row"><button type="button" class="zq-btn zq-btn-sm" data-act="modal-close">Close</button>' + (d.sights && d.sights.items.length ? '<button type="button" class="zq-btn" data-act="stop-pick-add">Add selected</button>' : '') + '</div></div>';
  modal(h);
}
function updSights() {
  var d = ui.draft, box = $('#zqSights'), map = $('#zqMap');
  if (!map || !d) return;
  if (!box) { var card = map.closest('.zq-card'); box = document.createElement('div'); box.id = 'zqSights'; box.className = 'zq-card'; box.style.marginTop = '16px'; card.parentNode.insertBefore(box, card.nextSibling); }
  var h = '<h2>Sightseeing along the route</h2>';
  if (!d.route) h += '<p class="zq-hint">Calculate a road route and places worth stopping at, between your start and destination, appear here automatically.</p>';
  else if (d.route.kind !== 'road') h += '<p class="zq-hint">Sightseeing suggestions need a real road route (motorcycle, car or bus). This ' + esc(MODES[d.mode].toLowerCase()) + ' trip has no road geometry.</p>';
  else if (ui.sightsBusy) h += '<div class="zq-row"><span class="zq-spin" style="width:18px;height:18px;border-width:2px"></span> Finding places along your route\u2026</div>';
  else if (ui.sightsErr) h += '<div class="zq-banner bad" role="alert"><span>' + esc(ui.sightsErr) + '</span><button type="button" class="zq-btn zq-btn-sm" data-act="sights-retry">Try again</button></div>';
  else if (d.sights) {
    var it = d.sights.items;
    h += it.length ? '<p class="zq-hint">' + it.length + (d.sights.total > it.length ? ' of ' + d.sights.total : '') + ' named places within ' + SIGHT_KM + ' km of the road, in the order you reach them.</p><ol class="zq-sights">' + it.map(function (x) {
      return '<li><div class="zq-row zq-sp"><b>' + esc(x.name) + '</b><span class="zq-chip m">' + esc(x.cat) + '</span></div><div class="zq-sub">' + x.at + ' km from start \u00B7 ' + (x.off < 0.1 ? 'on the route' : x.off + ' km off the route') + ' \u00B7 <a href="' + (/^wiki\//.test(x.osm) ? 'https://en.wikipedia.org/?curid=' + esc(x.osm.slice(5)) : 'https://www.openstreetmap.org/' + esc(x.osm)) + '" target="_blank" rel="noopener">' + (/^wiki\//.test(x.osm) ? 'Wikipedia' : 'OpenStreetMap') + '</a></div></li>';
    }).join('') + '</ol>' : '<p class="zq-hint">No named sights are mapped within ' + SIGHT_KM + ' km of this road in OpenStreetMap. Nothing has been invented.</p>';
    h += '<p class="zq-hint">Source: ' + esc(d.sights.source) + ', fetched ' + esc(d.sights.at.slice(0, 16).replace('T', ' ')) + ' UTC. Only places volunteers have mapped and named; coverage varies. Opening hours and entry fees are not included.</p>';
  } else h += '<div><button type="button" class="zq-btn" data-act="sights-retry">Show sightseeing suggestions</button></div>';
  box.innerHTML = h;
}

/* map */
function destroyMap() { if (ui.map) { ui.map.remove(); ui.map = null; ui.layer = null; } }
function initMap() {
  var el = $('#zqMap'); if (!el) return;
  if (!window.L) { el.innerHTML = '<div class="zq-mapmsg"><b>The map could not load.</b><span class="zq-sub">The Leaflet library is blocked or offline. Routing and distances still work.</span><button class="zq-btn zq-btn-sm" onclick="location.reload()">Reload</button></div>'; return; }
  ui.map = L.map(el, { scrollWheelZoom: false, zoomControl: true }).setView([22.5, 79], 4);
  var tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '\u00A9 <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(ui.map), warned = false;
  tiles.on('tileerror', function () { if (!warned) { warned = true; toast('Some map tiles failed to load. Check your connection.', 1); } });
  ui.layer = L.layerGroup().addTo(ui.map);
  ui.map.on('focus', function () { ui.map.scrollWheelZoom.enable(); }); ui.map.on('blur', function () { ui.map.scrollWheelZoom.disable(); });
  drawMap();
}
function pin(label, cls) { return L.divIcon({ className: '', html: '<div class="zq-pin ' + cls + '"><span>' + label + '</span></div>', iconSize: [28, 28], iconAnchor: [14, 28] }); }
function drawMap() {
  if (!ui.map || !ui.layer || !ui.draft) return; var d = ui.draft, pts = [];
  ui.layer.clearLayers();
  var locs = allLocs(d);
  locs.forEach(function (l, i) {
    if (l.lat == null) return; var last = i === locs.length - 1, cls = i === 0 ? 's' : last ? 'd' : '', lab = i === 0 ? 'A' : last ? 'B' : String(i);
    L.marker([l.lat, l.lon], { icon: pin(lab, cls), title: l.name }).bindPopup(esc(l.name)).addTo(ui.layer); pts.push([l.lat, l.lon]);
  });
  if (d.route && d.route.geometry && d.route.geometry.length > 1) {
    var dashed = d.route.kind !== 'road';
    L.polyline(d.route.geometry, { color: '#ff7a1a', weight: 5, opacity: .9, dashArray: dashed ? '8 10' : null }).addTo(ui.layer);
    ui.map.fitBounds(L.latLngBounds(d.route.geometry), { padding: [30, 30] });
  } else if (pts.length > 1) ui.map.fitBounds(L.latLngBounds(pts), { padding: [40, 40] });
  if (d.sights && d.sights.items) d.sights.items.forEach(function (x, i) { L.circleMarker([x.lat, x.lon], { radius: 7, color: '#0e0f11', weight: 2, fillColor: '#5fd39a', fillOpacity: 1 }).bindPopup('<b>' + esc(x.name) + '</b><br>' + esc(x.cat)).addTo(ui.layer); });
  else if (pts.length === 1) ui.map.setView(pts[0], 9);
  setTimeout(function () { if (ui.map) ui.map.invalidateSize(); }, 50);
}

/* suggestions */
function onLocInput(e) {
  var inp = e.target, d = ui.draft, kind = inp.dataset.loc, loc = kind === 'stop' ? d.stops[+inp.dataset.i] : d[kind];
  loc.name = inp.value; delete loc.lat; delete loc.lon; invalidateRoute();
  var box = $('.zq-sugg', inp.parentNode), q = inp.value.trim(), seq = ++ui.sugSeq; clearTimeout(ui.sugTimer);
  if (q.length < 3) { box.hidden = true; return; }
  box.hidden = false; box.innerHTML = '<div class="zq-note">Searching\u2026</div>';
  ui.sugTimer = setTimeout(async function () {
    try {
      var res = await geocode(q, 5); if (seq !== ui.sugSeq) return;
      box.innerHTML = res.length ? res.map(function (r, i) { return '<button type="button" data-sug="' + i + '">' + esc(r.name) + '</button>'; }).join('') : '<div class="zq-note">No places found. Try another spelling.</div>';
      box._res = res;
    } catch (err) { if (seq === ui.sugSeq) box.innerHTML = '<div class="zq-note zq-err">' + esc(err.message) + '</div>'; }
  }, 550);
}
function pickSug(btn) {
  var box = btn.parentNode, inp = $('input', box.parentNode), r = box._res[+btn.dataset.sug], d = ui.draft;
  var loc = inp.dataset.loc === 'stop' ? d.stops[+inp.dataset.i] : d[inp.dataset.loc];
  loc.name = r.name; loc.lat = r.lat; loc.lon = r.lon; inp.value = r.name; box.hidden = true; invalidateRoute();
  var hint = $('.zq-hint', inp.parentNode); if (!hint) { hint = document.createElement('span'); inp.parentNode.insertBefore(hint, box); } hint.className = 'zq-hint zq-ok'; hint.textContent = '\u2713 Located on map';
}

/* save trip */
function saveDraft() {
  var d = ui.draft, err = '';
  d.stops = d.stops.filter(function (s) { return s.name.trim(); });
  if (!d.start.name.trim()) err = 'Enter a starting location.';
  else if (!d.dest.name.trim()) err = 'Enter a destination.';
  else if (!d.depart) err = 'Choose a departure date.';
  else if (!d.ret || d.ret < d.depart) err = 'The return date must be on or after the departure date.';
  else if (!(parseInt(d.riders, 10) >= 1)) err = 'Number of riders must be at least 1.';
  else if (fuelMode(d.mode) && !Repo.vehicle(d.vehicleId)) err = 'Add your ' + MODES[d.mode].toLowerCase() + ' (type, brand, model, mileage) with the + New button, then choose it.';
  if (err) { $('#zqFormErr').textContent = err; $('#zqFormErr').scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
  d.riders = parseInt(d.riders, 10);
  if (!d.name.trim()) d.name = shortName(d.start.name) + ' to ' + shortName(d.dest.name);
  var existed = !!Repo.trip(d.id);
  Repo.saveTrip(clone(d)); db.activeTripId = d.id; persist();
  toast(existed ? 'Trip updated.' : 'Trip saved. Find it in My Trips.');
  if (!d.route) toast('Saved without a route. Calculate the route to get distance and fuel cost.');
  location.hash = '#/plan/' + d.id; renderPlanKeep();
}

/* ---------- fuel calculator ---------- */
function activeTrip() { var t = db.activeTripId && Repo.trip(db.activeTripId); return t || null; }
function tripSelect(id, sel, withNone) {
  return '<select class="zq-in" id="' + id + '" aria-label="Trip">' + (withNone ? '<option value="">No trip, enter manually</option>' : '') + Repo.trips().map(function (t) { return '<option value="' + t.id + '"' + (t.id === sel ? ' selected' : '') + '>' + esc(t.name) + '</option>'; }).join('') + '</select>';
}
function pgFuel(m) {
  var t = activeTrip(), v = t ? tripVeh(t) : null;
  var st = { km: t && t.route ? tripKm(t) : '', mil: v ? v.mileage : '', price: t ? tripPetrol(t) : db.petrol, vid: v ? v.id : '' };
  m.innerHTML = '<div class="zq-grid zq-g2" style="align-items:start"><div class="zq-card"><h2>Fuel calculator</h2><div class="zq-grid">' +
    field('Load from a trip', tripSelect('fT', t ? t.id : '', true)) +
    field('Vehicle', '<select class="zq-in" id="fV"><option value="">Manual mileage</option>' + vehOptions(st.vid) + '</select>') +
    field('Total distance (km)', '<input class="zq-in" id="fD" type="number" min="0" step="any" inputmode="decimal" value="' + st.km + '">') +
    field('Mileage (km/l)', '<input class="zq-in" id="fM" type="number" min="0" step="any" inputmode="decimal" value="' + st.mil + '">') +
    field('Petrol price (\u20B9 per litre)', '<input class="zq-in" id="fP" type="number" min="0" step="any" inputmode="decimal" value="' + st.price + '">') +
    '<div class="zq-row"><button class="zq-btn zq-btn-sm" data-act="save-price-default">Save price as my default</button><button class="zq-btn zq-btn-sm" data-act="save-price-trip" id="fPT">Apply price to trip</button><button class="zq-btn zq-btn-sm" data-act="save-mileage" id="fSM">Save mileage to vehicle</button></div>' +
    '</div></div><div class="zq-card"><h2>Result</h2><div id="fOut"></div><p class="zq-hint">Fuel required = distance \u00F7 mileage. Fuel cost = fuel required \u00D7 petrol price.</p></div></div>';
  function calc() {
    var km = num($('#fD').value), mil = num($('#fM').value), pr = num($('#fP').value), tr = Repo.trip($('#fT').value), f = fuel(km, mil, pr), out = $('#fOut');
    $('#fPT').hidden = !tr; $('#fSM').hidden = !$('#fV').value;
    if (!(mil > 0)) { out.innerHTML = '<div class="zq-err">Mileage must be greater than 0 km/l.</div>'; return; }
    if (!$('#fD').value || km < 0) { out.innerHTML = empty('Enter a distance', 'Type a distance or load a routed trip.'); return; }
    out.innerHTML = '<div class="zq-grid zq-g2 keep2"><div><div class="zq-lab">Fuel required</div><div class="zq-big">' + fmtN(r2(f.l), 2) + ' l</div></div><div><div class="zq-lab">Fuel cost</div><div class="zq-big">' + money(f.cost) + '</div></div></div>' +
      '<table class="zq-tbl" style="margin-top:12px"><tr><td>Cost per km</td><td>' + money(km ? f.cost / km : 0) + '</td></tr>' + (tr ? '<tr><td>Per rider (' + tr.riders + ')</td><td>' + money(f.cost / tr.riders) + '</td></tr>' : '') + '</table>' +
      (tr && !tr.route ? '<div class="zq-banner info">This trip has no calculated route yet, so no distance was loaded.</div>' : '');
  }
  $('#fT').addEventListener('change', function () {
    var tr = Repo.trip($('#fT').value); db.activeTripId = tr ? tr.id : null; persist();
    if (tr) { $('#fD').value = tr.route ? tripKm(tr) : ''; $('#fP').value = tripPetrol(tr); var v2 = tripVeh(tr); $('#fV').value = v2 ? v2.id : ''; $('#fM').value = v2 ? v2.mileage : $('#fM').value; }
    calc();
  });
  $('#fV').addEventListener('change', function () { var v2 = Repo.vehicle($('#fV').value); if (v2) $('#fM').value = v2.mileage; calc(); });
  ['fD', 'fM', 'fP'].forEach(function (i) { $('#' + i).addEventListener('input', calc); });
  m._fuel = { calc: calc }; calc();
}

/* ---------- budget ---------- */
function pickTrip(m, page) {
  var ts = Repo.trips();
  if (!ts.length) { m.innerHTML = empty('No trips yet', 'Create a trip first, then its ' + page + ' appears here.', '<br><button class="zq-btn zq-btn-pri" data-act="new-trip">Plan a trip</button>'); return null; }
  var t = activeTrip(); if (!t) { t = ts[0]; db.activeTripId = t.id; persist(); } return t;
}
function pgBudget(m) {
  var t = pickTrip(m, 'budget'); if (!t) return;
  m.innerHTML = '<div class="zq-row zq-sp" style="margin-bottom:16px"><div style="min-width:240px">' + tripSelect('bT', t.id) + '</div><div class="zq-row"><button class="zq-btn" data-act="pdf" data-id="' + t.id + '">Export PDF</button></div></div>' +
    '<div class="zq-grid zq-g2" style="align-items:start"><div class="zq-card"><h2>Expenses</h2><div class="zq-grid" id="bF"></div></div><div class="zq-card"><h2>Total budget</h2><div id="bOut"></div></div></div>';
  $('#bT').addEventListener('change', function () { db.activeTripId = $('#bT').value; persist(); pgBudget(m); });
  function form() {
    var b = t.budget, B = budgetOf(t);
    $('#bF').innerHTML =
      field('Fuel (automatic)', '<input class="zq-in" readonly value="' + (fuelMode(t.mode) ? money(B.rows.fuel) : 'Not applicable for ' + MODES[t.mode].toLowerCase()) + '">') +
      (fuelMode(t.mode) ? '<div class="zq-hint" style="margin-top:-8px">' + (B.fuelInfo.ok && t.route ? fmtN(tripKm(t), 1) + ' km \u00F7 ' + fmtN(tripMileage(t), 2) + ' km/l \u00D7 \u20B9' + fmtN(tripPetrol(t), 2) + '/l. <a href="#/fuel">Change in Fuel Calculator</a>' : 'Needs a routed distance and a vehicle mileage. <a href="#/plan/' + t.id + '">Open trip</a>') + '</div>' : '') +
      field('Accommodation per night (\u20B9)', '<div class="zq-pre"><i>\u20B9</i><input class="zq-in" type="number" min="0" step="any" inputmode="decimal" data-b="accPerNight" value="' + (b.accPerNight || '') + '" placeholder="0"></div>') +
      '<div class="zq-hint" style="margin-top:-8px">\u00D7 ' + B.nights + ' night' + (B.nights === 1 ? '' : 's') + ' from your trip dates</div>' +
      field('Food per person per day (\u20B9)', '<div class="zq-pre"><i>\u20B9</i><input class="zq-in" type="number" min="0" step="any" inputmode="decimal" data-b="foodPerPersonDay" value="' + (b.foodPerPersonDay || '') + '" placeholder="0"></div>') +
      '<div class="zq-hint" style="margin-top:-8px">\u00D7 ' + t.riders + ' rider' + (t.riders > 1 ? 's' : '') + ' \u00D7 ' + B.days + ' day' + (B.days > 1 ? 's' : '') + '</div>' +
      field('Tolls, total (\u20B9)', '<div class="zq-pre"><i>\u20B9</i><input class="zq-in" type="number" min="0" step="any" inputmode="decimal" data-b="tolls" value="' + (b.tolls || '') + '" placeholder="0"></div>') +
      field('Parking, total (\u20B9)', '<div class="zq-pre"><i>\u20B9</i><input class="zq-in" type="number" min="0" step="any" inputmode="decimal" data-b="parking" value="' + (b.parking || '') + '" placeholder="0"></div>') +
      field('Other expenses, total (\u20B9)', '<div class="zq-pre"><i>\u20B9</i><input class="zq-in" type="number" min="0" step="any" inputmode="decimal" data-b="other" value="' + (b.other || '') + '" placeholder="0"></div>') +
      (!fuelMode(t.mode) ? '<div class="zq-hint">Add tickets or fares under Other expenses.</div>' : '');
    $$('[data-b]', $('#bF')).forEach(function (i) { i.addEventListener('input', function () { t.budget[i.dataset.b] = i.value === '' ? 0 : Math.max(0, num(i.value)); out(); persist(); Repo.saveTrip(t); }); });
  }
  function out() {
    var B = budgetOf(t), R = B.rows, names = [['Fuel', R.fuel], ['Accommodation', R.acc], ['Food', R.food], ['Tolls', R.tolls], ['Parking', R.parking], ['Other', R.other]], cols = ['#ff7a1a', '#ffa55c', '#5fd39a', '#6fa8ff', '#c792ea', '#9a98a0'];
    $('#bOut').innerHTML = '<div class="zq-big">' + money(B.total) + '</div><div class="zq-sub">' + money(B.perRider) + ' per rider \u00B7 ' + t.riders + ' rider' + (t.riders > 1 ? 's' : '') + ' \u00B7 ' + B.days + ' day' + (B.days > 1 ? 's' : '') + '</div>' +
      '<div class="zq-meter">' + names.map(function (n, i) { return B.total ? '<i style="width:' + (n[1] / B.total * 100) + '%;background:' + cols[i] + '" title="' + n[0] + '"></i>' : ''; }).join('') + '</div>' +
      '<table class="zq-tbl">' + names.map(function (n, i) { return '<tr><td><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:' + cols[i] + ';margin-right:8px"></span>' + n[0] + '</td><td>' + money(n[1]) + '</td></tr>'; }).join('') + '<tfoot><tr><td>Total</td><td>' + money(B.total) + '</td></tr></tfoot></table>';
  }
  form(); out();
}

/* ---------- itinerary ---------- */
function pgItin(m) {
  var t = pickTrip(m, 'itinerary'); if (!t) return;
  var total = tripKm(t);
  m.innerHTML = '<div class="zq-row zq-sp" style="margin-bottom:16px"><div style="min-width:240px">' + tripSelect('iT', t.id) + '</div><div class="zq-row"><button class="zq-btn" data-act="gen-days" data-id="' + t.id + '">Generate days from dates</button><button class="zq-btn" data-act="add-day" data-id="' + t.id + '">+ Add day</button><button class="zq-btn zq-btn-pri" data-act="pdf" data-id="' + t.id + '">Export PDF</button></div></div>' +
    '<div class="zq-banner info" id="iSum"></div>' +
    (t.itinerary.length ? t.itinerary.map(function (d, i) { return dayHtml(t, d, i); }).join('') : empty('No days planned', 'Generate days from the trip dates or add them one by one.', '<br><button class="zq-btn zq-btn-pri" data-act="gen-days" data-id="' + t.id + '">Generate days</button>')) +
    '<p class="zq-hint">Arrival time = start time + riding time + breaks. Riding time uses the routed driving time scaled to the day\'s distance (car-speed estimate; a bike with luggage is usually slower, so add breaks or override the travel time).</p>';
  $('#iT').addEventListener('change', function () { db.activeTripId = $('#iT').value; persist(); pgItin(m); });
  function sum() {
    var al = t.itinerary.reduce(function (s, d) { return s + num(d.distanceKm); }, 0);
    $('#iSum').innerHTML = '<span><b>' + esc(t.name) + '</b> \u00B7 ' + esc(tripLine(t)) + '</span><span>Planned across days: <b>' + fmtN(r2(al), 1) + ' km</b> of ' + (t.route ? fmtN(total, 1) + ' km routed' : 'no routed distance') + (t.route && Math.abs(al - total) > 0.5 ? ' <span class="zq-err">(differs by ' + fmtN(r2(Math.abs(al - total)), 1) + ' km)</span>' : '') + '</span>';
  }
  function arr(i) { var a = arrival(t.itinerary[i], t); var el = $('#ia' + i); if (el) el.innerHTML = '<span class="zq-lab">Estimated arrival</span><b>' + a.text + '</b><span class="zq-hint">' + esc(a.note) + '</span>'; }
  function saveAll() { Repo.saveTrip(t); }
  m.addEventListener('input', onIn); m._off = function () { m.removeEventListener('input', onIn); };
  function onIn(e) {
    var el = e.target, i = el.dataset.di; if (i == null) return; var d = t.itinerary[+i], k = el.dataset.dk;
    if (k === 'stops') d.stops = el.value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
    else if (k === 'brkL') d.breaks[+el.dataset.bi].label = el.value;
    else if (k === 'brkM') d.breaks[+el.dataset.bi].min = el.value === '' ? 0 : Math.max(0, num(el.value));
    else if (k === 'distanceKm') d.distanceKm = el.value === '' ? 0 : Math.max(0, num(el.value));
    else if (k === 'travelMin') d.travelMin = el.value === '' ? '' : Math.max(0, num(el.value));
    else d[k] = el.value;
    arr(+i); sum(); saveAll();
  }
  sum(); t.itinerary.forEach(function (d, i) { arr(i); });
}
function dayHtml(t, d, i) {
  return '<section class="zq-day"><div class="zq-day-h"><div><span class="zq-day-n">Day ' + (i + 1) + '</span> <span class="zq-sub">' + fmtDay(d.date) + '</span></div><div class="zq-row"><button class="zq-btn zq-btn-sm" data-act="day-up" data-i="' + i + '"' + (i === 0 ? ' disabled' : '') + ' aria-label="Move day up">\u2191</button><button class="zq-btn zq-btn-sm" data-act="day-dn" data-i="' + i + '"' + (i === t.itinerary.length - 1 ? ' disabled' : '') + ' aria-label="Move day down">\u2193</button><button class="zq-btn zq-btn-sm zq-btn-bad" data-act="day-rm" data-i="' + i + '">Remove</button></div></div>' +
    '<div class="zq-grid zq-g3 keep2">' + field('Starting time', '<input class="zq-in" type="time" data-di="' + i + '" data-dk="startTime" value="' + esc(d.startTime) + '">') + field('Destination', '<input class="zq-in" data-di="' + i + '" data-dk="dest" value="' + esc(d.dest) + '" placeholder="Where does the day end?">') +
    field('Distance (km)', '<input class="zq-in" type="number" min="0" step="any" inputmode="decimal" data-di="' + i + '" data-dk="distanceKm" value="' + (d.distanceKm || 0) + '">') + '</div>' +
    '<div class="zq-grid zq-g2" style="margin-top:12px">' + field('Sightseeing stops (one per line)', '<textarea class="zq-in" data-di="' + i + '" data-dk="stops" placeholder="e.g. Viewpoint, museum, waterfall">' + esc((d.stops || []).join('\n')) + '</textarea>') +
    '<div class="zq-field"><label>Breaks</label>' + (d.breaks || []).map(function (b, bi) { return '<div class="zq-brk"><input class="zq-in" data-di="' + i + '" data-dk="brkL" data-bi="' + bi + '" value="' + esc(b.label) + '" aria-label="Break name"><input class="zq-in" type="number" min="0" step="5" inputmode="numeric" data-di="' + i + '" data-dk="brkM" data-bi="' + bi + '" value="' + num(b.min) + '" aria-label="Break minutes"><button class="zq-btn zq-btn-sm zq-btn-bad" data-act="brk-rm" data-i="' + i + '" data-b="' + bi + '" aria-label="Remove break">\u2715</button></div>'; }).join('') + '<div><button class="zq-btn zq-btn-sm" data-act="brk-add" data-i="' + i + '">+ Add break (minutes)</button></div></div></div>' +
    '<div class="zq-grid zq-g3 keep2" style="margin-top:12px"><div class="zq-arr" id="ia' + i + '"></div>' + field('Travel time override (min, optional)', '<input class="zq-in" type="number" min="0" step="any" inputmode="numeric" data-di="' + i + '" data-dk="travelMin" value="' + (d.travelMin === '' || d.travelMin == null ? '' : d.travelMin) + '" placeholder="auto">') +
    field('Night stay', '<input class="zq-in" data-di="' + i + '" data-dk="night" value="' + esc(d.night) + '" placeholder="Hotel / homestay / camp">') + '</div></section>';
}
function mutItin(fn) { var t = activeTrip(); if (!t) return; fn(t); Repo.saveTrip(t); var y = window.scrollY; pgItin($('#zqMain')); window.scrollTo(0, y); }
function genDays(t) {
  var n = tripDays(t), total = tripKm(t), per = n ? Math.floor(total / n * 10) / 10 : 0, used = 0;
  t.itinerary = [];
  for (var i = 0; i < n; i++) {
    var km = i === n - 1 ? r2(total - used) : per; used += km;
    t.itinerary.push({ date: addDays(t.depart, i), startTime: '07:00', dest: i === n - 1 ? (t.roundTrip ? shortName(t.start.name) : shortName(t.dest.name)) : '', stops: [], breaks: [{ label: 'Lunch', min: 45 }], distanceKm: km, travelMin: '', night: i === n - 1 ? '' : (t.accom === 'Not needed' ? '' : t.accom) });
  }
}

/* ---------- settings ---------- */
function pgSettings(m) {
  m.innerHTML = '<div class="zq-grid zq-g2" style="align-items:start"><div class="zq-grid"><div class="zq-card"><h2>Profile and defaults</h2><div class="zq-grid">' +
    field('Your name', '<input class="zq-in" id="sN" value="' + esc(db.rider) + '">') + field('Default petrol price (\u20B9 per litre)', '<input class="zq-in" id="sP" type="number" min="0" step="any" inputmode="decimal" value="' + db.petrol + '">') +
    '<div class="zq-hint">Set this to the price at your pump. It is used for fuel cost on trips without their own price.</div><div><button class="zq-btn zq-btn-pri" data-act="save-settings">Save</button></div></div></div>' +
    '<div class="zq-card"><h2>Data on this device</h2><p class="zq-sub">Trips and vehicles are stored in this browser (localStorage). Export a backup before clearing browser data.</p><div class="zq-row"><button class="zq-btn" data-act="export-data">Export backup (JSON)</button><label class="zq-btn" style="cursor:pointer">Import backup<input type="file" id="sImp" accept="application/json,.json" hidden></label></div></div></div>' +
    '<div class="zq-card"><div class="zq-row zq-sp" style="margin-bottom:12px"><h2 style="margin:0">Vehicles</h2><button class="zq-btn zq-btn-pri zq-btn-sm" data-act="add-veh">+ Add vehicle</button></div>' +
    (Repo.vehicles().length ? Repo.vehicles().map(function (v) { return vehCard(v, '<button class="zq-btn zq-btn-sm" data-act="edit-veh" data-id="' + v.id + '">Edit</button><button class="zq-btn zq-btn-sm zq-btn-bad" data-act="del-veh" data-id="' + v.id + '">Delete</button>'); }).join('') : empty('No vehicles', 'Add a vehicle to use it in trips and fuel maths.')) + '</div></div>';
  $('#sImp').addEventListener('change', function (e) {
    var f = e.target.files[0]; if (!f) return; var rd = new FileReader();
    rd.onload = function () {
      try { var j = JSON.parse(rd.result); if (!j || !Array.isArray(j.trips) || !Array.isArray(j.vehicles)) throw new Error('bad'); confirmBox('Import backup?', 'This replaces the trips and vehicles on this device with the ones in the file.', 'Import', function () { db = j; persist(); toast('Backup imported.'); route(); }); }
      catch (er) { toast('That file is not a valid RideMate backup.', 1); }
    }; rd.readAsText(f); e.target.value = '';
  });
}
function vehModal(id, preType) {
  var v = id ? Repo.vehicle(id) : null, vt = v ? (v.type || 'motorcycle') : (preType || 'motorcycle'), brand = v ? v.brand : '';
  modal('<h2>' + (v ? 'Edit vehicle' : 'Add your vehicle') + '</h2><form id="vF" class="zq-grid" novalidate>' +
    field('Vehicle type', '<select class="zq-in" id="vT">' + Object.keys(VTYPES).map(function (k) { return '<option value="' + k + '"' + (k === vt ? ' selected' : '') + '>' + VTYPES[k] + '</option>'; }).join('') + '</select>') +
    '<div id="vBw"></div><div id="vMw"></div>' + field('Vehicle name (optional)', '<input class="zq-in" id="vN" value="' + esc(v ? v.name : '') + '" placeholder="Auto from brand and model">') +
    field('Mileage (km per litre)', '<input class="zq-in" id="vM" type="number" min="0.1" step="any" inputmode="decimal" value="' + (v ? v.mileage : '') + '" placeholder="Your real-world km/l">') +
    '<div class="zq-err" id="vE" role="alert"></div><div class="zq-row" style="justify-content:flex-end"><button type="button" class="zq-btn" data-act="close-modal">Cancel</button><button class="zq-btn zq-btn-pri" type="submit">' + (v ? 'Save' : 'Add vehicle') + '</button></div></form>');
  function brands() {
    var t = $('#vT').value, B = brandsFor(t), keys = Object.keys(B), cur = $('#vB') ? $('#vB').value : brand;
    if (keys.indexOf(cur) < 0) cur = '';
    $('#vBw').innerHTML = field('Brand', '<select class="zq-in" id="vB"><option value="">Choose a brand</option>' + keys.map(function (b) { return '<option' + (b === cur ? ' selected' : '') + '>' + b + '</option>'; }).join('') + '</select>');
    $('#vB').addEventListener('change', models); models();
  }
  function models() {
    var t = $('#vT').value, b = $('#vB').value, list = b ? brandsFor(t)[b] : null, cur = v && v.brand === b && (v.type || 'motorcycle') === t ? v.model : '';
    if (!b) { $('#vMw').innerHTML = ''; return; }
    $('#vMw').innerHTML = list.length ? field('Model', '<select class="zq-in" id="vMo">' + list.map(function (x) { return '<option' + (x === cur ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '<option value="__o">Other model\u2026</option></select><input class="zq-in" id="vMt" hidden placeholder="Model name" style="margin-top:8px">') : field('Model', '<input class="zq-in" id="vMt" value="' + esc(cur) + '" placeholder="Model name">');
    var s = $('#vMo'); if (s) s.addEventListener('change', function () { $('#vMt').hidden = s.value !== '__o'; });
  }
  $('#vT').addEventListener('change', function () { $('#vB') && ($('#vB').value = ''); brands(); });
  brands();
  $('#vF').addEventListener('submit', function (e) {
    e.preventDefault(); var t = $('#vT').value, b = $('#vB').value, s = $('#vMo'), model = s && s.value !== '__o' ? s.value : ($('#vMt') ? ($('#vMt').value || '').trim() : ''), mil = num($('#vM').value);
    if (!b) { $('#vE').textContent = 'Choose a brand.'; return; }
    if (!model) { $('#vE').textContent = 'Enter the model.'; return; }
    if (!(mil > 0)) { $('#vE').textContent = 'Mileage must be greater than 0 km/l.'; return; }
    var nv = { id: v ? v.id : uid(), type: t, brand: b, model: model, name: $('#vN').value.trim() || (b === 'Other' ? model : b + ' ' + model), mileage: mil };
    Repo.saveVehicle(nv); closeModal(); toast('Vehicle saved.');
    if (ui.draft && ui.draft.mode === t && (!v || ui.draft.vehicleId === nv.id || !Repo.vehicle(ui.draft.vehicleId))) ui.draft.vehicleId = nv.id;
    route();
  });
}

/* ---------- PDF export (browser print to PDF) ---------- */
function exportPdf(id) {
  var t = Repo.trip(id); if (!t) return; var B = budgetOf(t), v = tripVeh(t);
  var h = '<h1>' + esc(t.name) + '</h1><div>' + esc(tripLine(t)) + '</div><div>' + fmtDate(t.depart) + (t.ret !== t.depart ? ' to ' + fmtDate(t.ret) : '') + ' \u00B7 ' + MODES[t.mode] + ' \u00B7 ' + TYPES[t.type] + ' \u00B7 ' + t.riders + ' rider' + (t.riders > 1 ? 's' : '') + '</div>' +
    '<h2>Overview</h2><table><tr><td>Distance</td><td class="r">' + (t.route ? fmtN(tripKm(t), 1) + ' km' + (t.roundTrip ? ' (round trip)' : '') + ' \u00B7 ' + (t.route.kind === 'road' ? 'OSRM road distance' : t.route.kind === 'air' ? 'great-circle distance' : 'rail distance entered by rider') : 'Route not calculated') + '</td></tr>' +
    (fuelMode(t.mode) ? '<tr><td>Vehicle</td><td class="r">' + esc(v ? vehLabel(v) : '-') + '</td></tr>' : '') + '<tr><td>Accommodation</td><td class="r">' + esc(t.accom) + '</td></tr></table>' +
    '<h2>Budget</h2><table><tr><td>Fuel' + (fuelMode(t.mode) && B.fuelInfo.ok ? ' (' + fmtN(r2(B.fuelInfo.l), 2) + ' l at \u20B9' + fmtN(tripPetrol(t), 2) + '/l)' : '') + '</td><td class="r">' + money(B.rows.fuel) + '</td></tr><tr><td>Accommodation (' + B.nights + ' night' + (B.nights === 1 ? '' : 's') + ')</td><td class="r">' + money(B.rows.acc) + '</td></tr><tr><td>Food</td><td class="r">' + money(B.rows.food) + '</td></tr><tr><td>Tolls</td><td class="r">' + money(B.rows.tolls) + '</td></tr><tr><td>Parking</td><td class="r">' + money(B.rows.parking) + '</td></tr><tr><td>Other</td><td class="r">' + money(B.rows.other) + '</td></tr><tr><td><b>Total</b></td><td class="r"><b>' + money(B.total) + '</b></td></tr><tr><td>Per rider</td><td class="r">' + money(B.perRider) + '</td></tr></table>' +
    '<h2>Itinerary</h2>' + (t.itinerary.length ? t.itinerary.map(function (d, i) {
      var a = arrival(d, t); return '<div class="day"><b>Day ' + (i + 1) + ' \u00B7 ' + fmtDay(d.date) + '</b><table><tr><td>Start</td><td>' + esc(d.startTime) + '</td><td>Destination</td><td>' + esc(d.dest || '-') + '</td></tr><tr><td>Distance</td><td>' + fmtN(num(d.distanceKm), 1) + ' km</td><td>Est. arrival</td><td>' + a.text + '</td></tr><tr><td>Stops</td><td colspan="3">' + (d.stops && d.stops.length ? d.stops.map(esc).join(', ') : '-') + '</td></tr><tr><td>Breaks</td><td colspan="3">' + (d.breaks && d.breaks.length ? d.breaks.map(function (b) { return esc(b.label) + ' (' + num(b.min) + ' min)'; }).join(', ') : '-') + '</td></tr><tr><td>Night stay</td><td colspan="3">' + esc(d.night || '-') + '</td></tr></table></div>';
    }).join('') : '<div>No days planned.</div>') +
    '<div class="foot">Distances from OSRM routing on OpenStreetMap data, \u00A9 OpenStreetMap contributors. Arrival times are estimates. Generated by RideMate. Copyright, strictly prohibited.</div>';
  $('#zqPrint').innerHTML = h; var old = document.title; document.title = 'RideMate - ' + t.name;
  setTimeout(function () { window.print(); document.title = old; }, 60);
}

/* ---------- events ---------- */
var ACT = {
  'new-trip': function () { ui.draft = blankTrip(); ui.routeErr = ''; if (location.hash.indexOf('#/plan') === 0 && location.hash !== '#/plan') location.hash = '#/plan'; else if (location.hash === '#/plan') renderPlan(); else location.hash = '#/plan'; },
  'edit-trip': function (b) { ui.draft = clone(Repo.trip(b.dataset.id)); ui.routeErr = ''; db.activeTripId = b.dataset.id; persist(); location.hash = '#/plan/' + b.dataset.id; },
  'open-itin': function (b) { db.activeTripId = b.dataset.id; persist(); location.hash = '#/itinerary'; route(); },
  'open-budget': function (b) { db.activeTripId = b.dataset.id; persist(); location.hash = '#/budget'; route(); },
  'dup-trip': function (b) { var c = Repo.duplicateTrip(b.dataset.id); if (c) { toast('Duplicated as "' + c.name + '".'); route(); } },
  'del-trip': function (b) { var t = Repo.trip(b.dataset.id); confirmBox('Delete this trip?', '"' + t.name + '" will be removed from this device. This cannot be undone.', 'Delete trip', function () { Repo.removeTrip(t.id); if (ui.draft && ui.draft.id === t.id) ui.draft = null; toast('Trip deleted.'); route(); }); },
  'pdf': function (b) { exportPdf(b.dataset.id); },
  'close-modal': closeModal,
  'mode': function (b) { var d = ui.draft; if (d.mode !== b.dataset.v) { d.mode = b.dataset.v; var cv = Repo.vehicle(d.vehicleId); if (!cv || (cv.type || 'motorcycle') !== d.mode) d.vehicleId = ''; invalidateRoute(); renderPlanKeep(); } },
  'type': function (b) {
    var d = ui.draft, v = b.dataset.v; d.type = v;
    if (v === 'oneday') d.ret = d.depart; else if (v === 'weekend' && (!d.ret || d.ret <= d.depart || daysBetween(d.depart, d.ret) > 2)) d.ret = addDays(d.depart, 1); else if (v === 'multi' && (!d.ret || d.ret <= d.depart)) d.ret = addDays(d.depart, 2);
    renderPlanKeep();
  },
  'stop-add': function () { stopPicker(); },
  'modal-close': function () { closeModal(); },
  'stop-manual': function () { closeModal(); ui.draft.stops.push({ name: '' }); invalidateRoute(); renderPlanKeep(); setTimeout(function () { var l = $$('[data-loc=stop]'); if (l.length) l[l.length - 1].focus(); }, 30); },
  'sights-retry-close': function () { closeModal(); fetchSights(); },
  'stop-pick-add': function () { var d = ui.draft, items = d.sights ? d.sights.items : [], n = 0; $$('#zqPick input:checked:not(:disabled)').forEach(function (c) { var x = items[+c.dataset.pi]; if (x) { d.stops.push({ name: x.name, lat: x.lat, lon: x.lon }); n++; } }); closeModal(); if (!n) return; invalidateRoute(); renderPlanKeep(); toast(n + (n === 1 ? ' stop added. Calculate the route again to include it.' : ' stops added. Calculate the route again to include them.')); },
  'stop-rm': function (b) { ui.draft.stops.splice(+b.dataset.i, 1); invalidateRoute(); renderPlanKeep(); },
  'stop-up': function (b) { var s = ui.draft.stops, i = +b.dataset.i; s.splice(i - 1, 0, s.splice(i, 1)[0]); invalidateRoute(); renderPlanKeep(); },
  'stop-dn': function (b) { var s = ui.draft.stops, i = +b.dataset.i; s.splice(i + 1, 0, s.splice(i, 1)[0]); invalidateRoute(); renderPlanKeep(); },
  'calc-route': calcRoute,
  'add-veh': function () { vehModal(null, ui.draft && location.hash.indexOf('#/plan') === 0 && fuelMode(ui.draft.mode) ? ui.draft.mode : null); },
  'sights-retry': function () { fetchSights(); },
  'edit-veh': function (b) { vehModal(b.dataset.id); },
  'del-veh': function (b) { var v = Repo.vehicle(b.dataset.id); confirmBox('Delete vehicle?', v.name + ' will be removed. Trips using it will need another vehicle selected.', 'Delete', function () { Repo.removeVehicle(v.id); toast('Vehicle deleted.'); route(); }); },
  'save-settings': function () { var p = num($('#sP').value); if (!(p > 0)) { toast('Enter a petrol price above 0.', 1); return; } db.rider = $('#sN').value.trim() || 'Rider'; db.petrol = p; persist(); toast('Settings saved.'); },
  'export-data': function () { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' })); a.download = 'ridemate-backup-' + todayISO() + '.json'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000); },
  'reset-data': function () { confirmBox('Reset everything?', 'All your trips and vehicles on this device will be deleted.', 'Reset', function () { db = seedDb(); persist(); ui.draft = null; toast('Sample data restored.'); route(); }); },
  'save-price-default': function () { var p = num($('#fP').value); if (!(p > 0)) { toast('Enter a petrol price above 0.', 1); return; } db.petrol = p; persist(); toast('Default petrol price saved.'); },
  'save-price-trip': function () { var t = Repo.trip($('#fT').value), p = num($('#fP').value); if (!t || !(p > 0)) { toast('Pick a trip and a price above 0.', 1); return; } t.petrol = p; Repo.saveTrip(t); toast('Price applied to this trip.'); },
  'save-mileage': function () { var v = Repo.vehicle($('#fV').value), x = num($('#fM').value); if (!v || !(x > 0)) { toast('Pick a vehicle and a mileage above 0.', 1); return; } v.mileage = x; Repo.saveVehicle(v); toast('Vehicle mileage updated.'); },
  'gen-days': function (b) { var t = Repo.trip(b.dataset.id); var go = function () { genDays(t); Repo.saveTrip(t); db.activeTripId = t.id; persist(); toast('Days created. Distance is split evenly; edit as needed.'); pgItin($('#zqMain')); }; t.itinerary.length ? confirmBox('Replace current days?', 'Your existing day plan for this trip will be replaced.', 'Replace', go) : go(); },
  'add-day': function () { mutItin(function (t) { var last = t.itinerary[t.itinerary.length - 1]; t.itinerary.push({ date: last ? addDays(last.date, 1) : t.depart, startTime: '07:00', dest: '', stops: [], breaks: [], distanceKm: 0, travelMin: '', night: '' }); }); },
  'day-rm': function (b) { mutItin(function (t) { t.itinerary.splice(+b.dataset.i, 1); t.itinerary.forEach(function (d, i) { d.date = addDays(t.depart, i); }); }); },
  'day-up': function (b) { mutItin(function (t) { var i = +b.dataset.i, a = t.itinerary; a.splice(i - 1, 0, a.splice(i, 1)[0]); a.forEach(function (d, k) { d.date = addDays(t.depart, k); }); }); },
  'day-dn': function (b) { mutItin(function (t) { var i = +b.dataset.i, a = t.itinerary; a.splice(i + 1, 0, a.splice(i, 1)[0]); a.forEach(function (d, k) { d.date = addDays(t.depart, k); }); }); },
  'brk-add': function (b) { mutItin(function (t) { t.itinerary[+b.dataset.i].breaks.push({ label: 'Break', min: 15 }); }); },
  'brk-rm': function (b) { mutItin(function (t) { t.itinerary[+b.dataset.i].breaks.splice(+b.dataset.b, 1); }); }
};
document.addEventListener('click', function (e) {
  var sug = e.target.closest('[data-sug]'); if (sug) { pickSug(sug); return; }
  var b = e.target.closest('[data-act]');
  if (b && ACT[b.dataset.act]) { e.preventDefault(); ACT[b.dataset.act](b); return; }
  if (!e.target.closest('.zq-sugg')) $$('.zq-sugg').forEach(function (s) { s.hidden = true; });
});
document.addEventListener('input', function (e) {
  var el = e.target; if (!ui.draft || !el.closest('#zqForm')) return;
  if (el.dataset.loc) { onLocInput(e); return; }
  var k = el.dataset.k; if (!k || el.type === 'checkbox') return;
  var d = ui.draft; d[k] = el.value;
  if (k === 'manualKm') invalidateRoute();
  if (k === 'depart') { if (d.type === 'oneday' || d.ret < d.depart) { d.ret = d.type === 'oneday' ? d.depart : addDays(d.depart, d.type === 'weekend' ? 1 : 2); var r = $('[data-k=ret]'); if (r) r.value = d.ret; } updDays(); }
  if (k === 'ret') updDays();
});
document.addEventListener('change', function (e) {
  var el = e.target; if (!ui.draft || !el.closest('#zqForm') || !el.dataset.k) return;
  if (el.type === 'checkbox') { ui.draft[el.dataset.k] = el.checked; if (el.dataset.k === 'roundTrip') updRouteInfo(); }
  else if (el.dataset.k === 'vehicleId') { ui.draft.vehicleId = el.value; updRouteInfo(); }
});
document.addEventListener('submit', function (e) { if (e.target.id === 'zqForm') { e.preventDefault(); saveDraft(); } });
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeModal(); document.body.classList.remove('zq-open'); } });
$('#zqModal').addEventListener('click', function (e) { if (e.target.id === 'zqModal') closeModal(); });
$('#zqBurger').addEventListener('click', function () { var o = document.body.classList.toggle('zq-open'); this.setAttribute('aria-expanded', o); });
$('#zqScrim').addEventListener('click', function () { document.body.classList.remove('zq-open'); });
window.addEventListener('hashchange', route);

/* ---------- boot ---------- */
db = Store.load();
if (!db || !db.trips || !db.vehicles) { db = seedDb(); persist(); } else if (db.v !== 2) { db = migrateDb(db); persist(); }
route();
})();
