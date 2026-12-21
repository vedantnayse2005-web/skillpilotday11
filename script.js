const form = document.querySelector("#search-form");
const cityInput = document.querySelector("#city-input");
const searchButton = document.querySelector("#search-button");
const statusMessage = document.querySelector("#status-message");
const weatherCard = document.querySelector("#weather-card");

const GEO_API_BASE = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_API_BASE = "https://api.open-meteo.com/v1/forecast";

const GEO_QUERY_DEFAULTS = Object.freeze({
  count: "1",
  language: "en",
  format: "json",
});

const FORECAST_QUERY_DEFAULTS = Object.freeze({
  current: [
    "temperature_2m",
    "relative_humidity_2m",
    "apparent_temperature",
    "is_day",
    "weather_code",
    "wind_speed_10m",
  ].join(","),
  timezone: "auto",
});

const STATUS_STATES = Object.freeze({
  INFO: "info",
  ERROR: "error",
  SUCCESS: "success",
});

const VALID_STATUS_STATES = new Set(Object.values(STATUS_STATES));

const DEFAULT_WEATHER = Object.freeze({
  label: "Current conditions",
  icon: "🌡️",
});

const WEATHER_CODES_BY_ICON = [
  ["☀️", [[0, "Clear sky"]]],
  ["🌤️", [[1, "Mainly clear"]]],
  ["⛅", [[2, "Partly cloudy"]]],
  ["☁️", [[3, "Overcast"]]],
  [
    "🌫️",
    [
      [45, "Foggy"],
      [48, "Rime fog"],
    ],
  ],
  [
    "🌦️",
    [
      [51, "Light drizzle"],
      [53, "Drizzle"],
      [61, "Light rain"],
      [80, "Light rain showers"],
    ],
  ],
  [
    "🌧️",
    [
      [55, "Heavy drizzle"],
      [56, "Light freezing drizzle"],
      [57, "Freezing drizzle"],
      [63, "Rain"],
      [65, "Heavy rain"],
      [66, "Light freezing rain"],
      [67, "Freezing rain"],
      [81, "Rain showers"],
      [82, "Heavy rain showers"],
    ],
  ],
  [
    "🌨️",
    [
      [71, "Light snow"],
      [85, "Snow showers"],
      [86, "Heavy snow showers"],
    ],
  ],
  [
    "❄️",
    [
      [73, "Snow"],
      [75, "Heavy snow"],
      [77, "Snow grains"],
    ],
  ],
  [
    "⛈️",
    [
      [95, "Thunderstorm"],
      [96, "Thunderstorm with hail"],
      [99, "Thunderstorm with heavy hail"],
    ],
  ],
];

const weatherDescriptions = Object.fromEntries(
  WEATHER_CODES_BY_ICON.flatMap(([icon, entries]) =>
    entries.map(([code, label]) => [code, { label, icon }]),
  ),
);

function setStatus(message, state = STATUS_STATES.INFO) {
  const normalizedState = VALID_STATUS_STATES.has(state)
    ? state
    : STATUS_STATES.INFO;
  statusMessage.textContent = message;
  statusMessage.dataset.state = normalizedState;
}

function formatLocalTime(time, timezone) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    hour: "numeric",
    minute: "2-digit",
    timeZone: timezone,
  }).format(new Date(time));
}

async function fetchJson(url, errorMessage) {
  let response;
  try {
    response = await fetch(url);
  } catch {
    throw new Error("Network error. Please check your connection and try again.");
  }

  if (!response.ok) {
    throw new Error(errorMessage);
  }

  return response.json();
}

async function getWeather(city) {
  const geocodingUrl = new URL(GEO_API_BASE);
  geocodingUrl.search = new URLSearchParams({
    ...GEO_QUERY_DEFAULTS,
    name: city,
  });

  const locationData = await fetchJson(
    geocodingUrl,
    "We couldn't look up that city. Please try again.",
  );
  const location = locationData.results?.[0];
  if (!location) {
    throw new Error("We couldn't find that city. Check the spelling and try again.");
  }

  const forecastUrl = new URL(FORECAST_API_BASE);
  forecastUrl.search = new URLSearchParams({
    ...FORECAST_QUERY_DEFAULTS,
    latitude: String(location.latitude),
    longitude: String(location.longitude),
  });

  const forecastData = await fetchJson(
    forecastUrl,
    "We couldn't load the weather right now. Please try again.",
  );
  if (!forecastData.current || !forecastData.timezone) {
    throw new Error("Weather data is temporarily unavailable. Please try again.");
  }

  return { location, forecast: forecastData };
}

function renderWeather(location, forecast) {
  const current = forecast.current;
  const weather = weatherDescriptions[current.weather_code] ?? DEFAULT_WEATHER;
  const locationName = [location.name, location.admin1, location.country]
    .filter((part, index, parts) => part && parts.indexOf(part) === index)
    .join(", ");

  document.querySelector("#location").textContent = locationName;
  document.querySelector("#local-time").textContent = formatLocalTime(
    current.time,
    forecast.timezone,
  );
  document.querySelector("#weather-icon").textContent = weather.icon;
  document.querySelector("#temperature").textContent = Math.round(current.temperature_2m);
  document.querySelector("#condition").textContent = weather.label;
  document.querySelector("#feels-like").textContent = Math.round(current.apparent_temperature);
  document.querySelector("#humidity").textContent = current.relative_humidity_2m;
  document.querySelector("#wind").textContent = Math.round(current.wind_speed_10m);
  weatherCard.hidden = false;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const city = cityInput.value.trim();
  if (!city) {
    cityInput.focus();
    return;
  }

  searchButton.disabled = true;
  searchButton.textContent = "Checking...";
  setStatus(`Looking up ${city}...`, STATUS_STATES.INFO);

  try {
    const { location, forecast } = await getWeather(city);
    renderWeather(location, forecast);
    setStatus(
      `Showing current weather for ${location.name}.`,
      STATUS_STATES.SUCCESS,
    );
  } catch (error) {
    setStatus(
      error instanceof Error
        ? error.message
        : "Something went wrong while loading the weather.",
      STATUS_STATES.ERROR,
    );
  } finally {
    searchButton.disabled = false;
    searchButton.textContent = "Check weather";
  }
});
