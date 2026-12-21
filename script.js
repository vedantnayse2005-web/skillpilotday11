// DOM elements
const $ = (s) => document.querySelector(s);
const [input, btn, statusEl] = ["#city-input", "#search-button", "#status-message"].map($);

// API & UI constants
const GEO_API = "https://geocoding-api.open-meteo.com/v1/search";
const WX_API = "https://api.open-meteo.com/v1/forecast";
const GEO_PARAMS = { count: 1, language: "en", format: "json" };
const WX_PARAMS = { current: "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m", timezone: "auto" };
const STATUS_STATES = Object.freeze({ INFO: "info", ERROR: "error", SUCCESS: "success" });
const MESSAGES = Object.freeze({
  checking: "Checking...", submit: "Check weather",
  loading: (c) => `Looking up ${c}...`, loaded: (c) => `Weather for ${c}.`,
  network: "Network error. Try again.", geo: "Lookup failed.",
  notFound: "City not found.", forecast: "Weather unavailable.", fallback: "Weather error.",
});

// WMO weather codes
const DEFAULT_WX = { icon: "🌡️", label: "Current weather" };
const WMO_RANGES = "0,,☀️,Clear sky|1,,🌤️,Mainly clear|2,,⛅,Partly cloudy|3,,☁️,Overcast|45,48,🌫️,Foggy|51,55,🌦️,Drizzle|56,67,🌧️,Rain|71,77,❄️,Snow|80,82,🌦️,Rain showers|85,86,🌨️,Snow showers|95,99,⛈️,Thunderstorm".split("|").map((r) => r.split(","));

// City cache
const weatherCache = new Map();

/** Gets weather icon/label. */
function describeWeather(code) {
  const m = WMO_RANGES.find(([a, b]) => code >= +a && code <= +(b || a));
  return m ? { icon: m[2], label: m[3] } : DEFAULT_WX;
}

/** Sets validated status. */
function setStatus(msg, state = STATUS_STATES.INFO) {
  statusEl.textContent = msg;
  statusEl.dataset.state = STATUS_STATES[String(state).toUpperCase()] ?? STATUS_STATES.INFO;
}

/** Fetches JSON safely. */
async function fetchJson(base, params, err) {
  let res;
  try { res = await fetch(`${base}?${new URLSearchParams(params)}`); } catch { throw new Error(MESSAGES.network); }
  if (!res.ok) throw new Error(err);
  return res.json();
}

/** Loads and caches weather. */
async function getWeather(city) {
  const key = city.toLowerCase();
  if (weatherCache.has(key)) return weatherCache.get(key);
  const loc = (await fetchJson(GEO_API, { ...GEO_PARAMS, name: city }, MESSAGES.geo)).results?.[0];
  if (!loc) throw new Error(MESSAGES.notFound);
  const forecast = await fetchJson(WX_API, { ...WX_PARAMS, latitude: loc.latitude, longitude: loc.longitude }, MESSAGES.forecast);
  if (!forecast.current || !forecast.timezone) throw new Error(MESSAGES.forecast);
  const res = { location: loc, forecast };
  return weatherCache.set(key, res).get(key);
}

/** Renders weather card. */
function renderWeather(loc, { current: c, timezone: tz }) {
  const wx = describeWeather(c.weather_code);
  const r = Math.round;
  const t = new Intl.DateTimeFormat(undefined, { weekday: "long", hour: "numeric", minute: "2-digit", timeZone: tz }).format(new Date(c.time));
  const place = [...new Set([loc.name, loc.admin1, loc.country].filter(Boolean))].join(", ");
  for (const [id, val] of [["location", place], ["local-time", t], ["weather-icon", wx.icon], ["temperature", r(c.temperature_2m)], ["condition", wx.label], ["feels-like", r(c.apparent_temperature)], ["humidity", c.relative_humidity_2m], ["wind", r(c.wind_speed_10m)]]) $(`#${id}`).textContent = val;
  $("#weather-card").hidden = false;
}

$("#search-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const city = input.value.trim();
  if (!city) return input.focus();
  const busy = (b) => { btn.disabled = b; btn.textContent = b ? MESSAGES.checking : MESSAGES.submit; };
  busy(true);
  setStatus(MESSAGES.loading(city), STATUS_STATES.INFO);
  try {
    const { location, forecast } = await getWeather(city);
    renderWeather(location, forecast);
    setStatus(MESSAGES.loaded(location.name), STATUS_STATES.SUCCESS);
  } catch (err) {
    setStatus(err?.message || MESSAGES.fallback, STATUS_STATES.ERROR);
  } finally { busy(false); }
});
