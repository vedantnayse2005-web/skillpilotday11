const form = document.querySelector("#search-form");
const cityInput = document.querySelector("#city-input");
const searchButton = document.querySelector("#search-button");
const statusMessage = document.querySelector("#status-message");
const weatherCard = document.querySelector("#weather-card");

const weatherDescriptions = {
  0: { label: "Clear sky", icon: "☀️" },
  1: { label: "Mainly clear", icon: "🌤️" },
  2: { label: "Partly cloudy", icon: "⛅" },
  3: { label: "Overcast", icon: "☁️" },
  45: { label: "Foggy", icon: "🌫️" },
  48: { label: "Rime fog", icon: "🌫️" },
  51: { label: "Light drizzle", icon: "🌦️" },
  53: { label: "Drizzle", icon: "🌦️" },
  55: { label: "Heavy drizzle", icon: "🌧️" },
  56: { label: "Light freezing drizzle", icon: "🌧️" },
  57: { label: "Freezing drizzle", icon: "🌧️" },
  61: { label: "Light rain", icon: "🌦️" },
  63: { label: "Rain", icon: "🌧️" },
  65: { label: "Heavy rain", icon: "🌧️" },
  66: { label: "Light freezing rain", icon: "🌧️" },
  67: { label: "Freezing rain", icon: "🌧️" },
  71: { label: "Light snow", icon: "🌨️" },
  73: { label: "Snow", icon: "❄️" },
  75: { label: "Heavy snow", icon: "❄️" },
  77: { label: "Snow grains", icon: "❄️" },
  80: { label: "Light rain showers", icon: "🌦️" },
  81: { label: "Rain showers", icon: "🌧️" },
  82: { label: "Heavy rain showers", icon: "🌧️" },
  85: { label: "Snow showers", icon: "🌨️" },
  86: { label: "Heavy snow showers", icon: "🌨️" },
  95: { label: "Thunderstorm", icon: "⛈️" },
  96: { label: "Thunderstorm with hail", icon: "⛈️" },
  99: { label: "Thunderstorm with heavy hail", icon: "⛈️" },
};

function setStatus(message, state = "info") {
  statusMessage.textContent = message;
  statusMessage.dataset.state = state;
}

function formatLocalTime(time, timezone) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    hour: "numeric",
    minute: "2-digit",
    timeZone: timezone,
  }).format(new Date(time));
}

async function getWeather(city) {
  const geocodingUrl = new URL("https://geocoding-api.open-meteo.com/v1/search");
  geocodingUrl.search = new URLSearchParams({
    name: city,
    count: "1",
    language: "en",
    format: "json",
  });

  const locationResponse = await fetch(geocodingUrl);
  if (!locationResponse.ok) {
    throw new Error("We couldn't look up that city. Please try again.");
  }

  const locationData = await locationResponse.json();
  const location = locationData.results?.[0];
  if (!location) {
    throw new Error("We couldn't find that city. Check the spelling and try again.");
  }

  const forecastUrl = new URL("https://api.open-meteo.com/v1/forecast");
  forecastUrl.search = new URLSearchParams({
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m",
    timezone: "auto",
  });

  const forecastResponse = await fetch(forecastUrl);
  if (!forecastResponse.ok) {
    throw new Error("We couldn't load the weather right now. Please try again.");
  }

  const forecastData = await forecastResponse.json();
  if (!forecastData.current || !forecastData.timezone) {
    throw new Error("Weather data is temporarily unavailable. Please try again.");
  }

  return { location, forecast: forecastData };
}

function renderWeather(location, forecast) {
  const current = forecast.current;
  const weather = weatherDescriptions[current.weather_code] ?? {
    label: "Current conditions",
    icon: "🌡️",
  };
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
  setStatus(`Looking up ${city}...`);

  try {
    const { location, forecast } = await getWeather(city);
    renderWeather(location, forecast);
    setStatus(`Showing current weather for ${location.name}.`);
  } catch (error) {
    setStatus(
      error instanceof Error
        ? error.message
        : "Something went wrong while loading the weather.",
      "error",
    );
  } finally {
    searchButton.disabled = false;
    searchButton.textContent = "Check weather";
  }
});
