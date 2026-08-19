// ---------- ELEMENT REFERENCES ----------

const searchInput = document.querySelector("#searchInput");
const searchButton = document.querySelector("#searchButton");
const searchSuggestions = document.querySelector("#searchSuggestions");
const searchInProgress = document.querySelector("#searchInProgress");
const noResultsMessage = document.querySelector("#noResultsMessage");

const errorState = document.querySelector("#errorState");
const retryButton = document.querySelector("#retryButton");
const loadingState = document.querySelector("#loadingState");
const weatherContent = document.querySelector("#weatherContent");

const locationElement = document.querySelector("#location");
const date = document.querySelector("#date");
const currentIcon = document.querySelector("#currentIcon");
const currentTemp = document.querySelector("#currentTemp");

const feelsLikeValue = document.querySelector("#feelsLikeValue");
const humidityValue = document.querySelector("#humidityValue");
const windValue = document.querySelector("#windValue");
const precipValue = document.querySelector("#precipValue");

const unitsButton = document.querySelector("#unitsButton");
const unitsMenu = document.querySelector("#unitsMenu");
const unitsQuickToggle = document.querySelector("#unitsQuickToggle");

const dailyForecastContainer = document.querySelector("#dailyForecastContainer");

const hourlyDayButton = document.querySelector("#hourlyDayButton");
const hourlyDayLabel = document.querySelector("#hourlyDayLabel");
const hourlyDayMenu = document.querySelector("#hourlyDayMenu");
const hourlyForecastContainer = document.querySelector("#hourlyForecastContainer");

// ---------- STATE ----------

let weatherData = null;       // last fetched data, so unit changes can redraw without a new fetch
let selectedDayIndex = 0;     // which day's hourly forecast is showing
let lastSearchedCity = "Berlin"; // used by the Retry button
let hasLoadedOnce = false;    // decides whether to show the full skeleton or just "search in progress"

let units = {
    temperature: "celsius", // or "fahrenheit"
    wind: "kmh",            // or "mph"
    precipitation: "mm",    // or "inch"
};

// ---------- HELPERS ----------

function getWeatherIcon(code) {
    if (code === 0) return "images/icon-sunny.webp";
    if (code === 1 || code === 2) return "images/icon-partly-cloudy.webp";
    if (code === 3) return "images/icon-overcast.webp";
    if (code === 45 || code === 48) return "images/icon-fog.webp";
    if (code >= 51 && code <= 57) return "images/icon-drizzle.webp";
    if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return "images/icon-rain.webp";
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "images/icon-snow.webp";
    if (code >= 95) return "images/icon-storm.webp";
    return "images/icon-overcast.webp";
}

function celsiusToFahrenheit(c) {
    return (c * 9) / 5 + 32;
}

function kmhToMph(kmh) {
    return kmh * 0.621371;
}

function mmToInches(mm) {
    return mm * 0.0393701;
}

function formatTemp(celsius) {
    const value = units.temperature === "fahrenheit" ? celsiusToFahrenheit(celsius) : celsius;
    return Math.round(value) + "°";
}

function formatWind(kmh) {
    if (units.wind === "mph") {
        return Math.round(kmhToMph(kmh)) + " mph";
    }
    return Math.round(kmh) + " km/h";
}

function formatPrecip(mm) {
    if (units.precipitation === "inch") {
        return mmToInches(mm).toFixed(2) + " in";
    }
    return mm + " mm";
}

function formatFullDate(dateString) {
    const d = new Date(dateString + "T00:00:00");
    return d.toLocaleDateString("en-US", {
        weekday: "long",
        month: "short",
        day: "numeric",
        year: "numeric",
    });
}

function formatShortDay(dateString) {
    const d = new Date(dateString + "T00:00:00");
    return d.toLocaleDateString("en-US", { weekday: "short" });
}

function formatFullDay(dateString) {
    const d = new Date(dateString + "T00:00:00");
    return d.toLocaleDateString("en-US", { weekday: "long" });
}

function formatHour(timeString) {
    const d = new Date(timeString);
    return d.toLocaleTimeString("en-US", { hour: "numeric" });
}

// simple debounce so we don't call the API on every single keystroke
function debounce(fn, delay) {
    let timer;
    return function (...args) {
        clearTimeout(timer);
        timer = setTimeout(() => fn(...args), delay);
    };
}

// ---------- VISIBILITY HELPERS ----------
// One place that controls which of the 4 big states is showing:
// loading skeleton, error block, "no results" message, or the real content.

function showLoadingState() {
    loadingState.classList.remove("hidden");
    weatherContent.classList.add("hidden");
    errorState.classList.add("hidden");
    noResultsMessage.classList.add("hidden");
}

function showErrorState() {
    errorState.classList.remove("hidden");
    loadingState.classList.add("hidden");
    weatherContent.classList.add("hidden");
    noResultsMessage.classList.add("hidden");
}

function showNoResults() {
    noResultsMessage.classList.remove("hidden");
    loadingState.classList.add("hidden");
    weatherContent.classList.add("hidden");
    errorState.classList.add("hidden");
}

function showWeatherContent() {
    weatherContent.classList.remove("hidden");
    loadingState.classList.add("hidden");
    errorState.classList.add("hidden");
    noResultsMessage.classList.add("hidden");
}

// ---------- API CALLS ----------

// used by the main search: just the single best match
async function geocodeCity(city) {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`;
    const response = await fetch(url);
    if (!response.ok) throw new Error("API_ERROR");
    const data = await response.json();

    if (!data.results || data.results.length === 0) {
        throw new Error("NOT_FOUND");
    }

    const place = data.results[0];
    return {
        name: place.name,
        country: place.country,
        latitude: place.latitude,
        longitude: place.longitude,
    };
}

// used by the autocomplete dropdown: up to 4 matches while typing
async function geocodeSuggestions(city) {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=4`;
    const response = await fetch(url);
    if (!response.ok) throw new Error("API_ERROR");
    const data = await response.json();
    return data.results || [];
}

async function fetchForecast(lat, lon) {
    const url =
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
        `&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m` +
        `&hourly=temperature_2m,weather_code` +
        `&daily=weather_code,temperature_2m_max,temperature_2m_min` +
        `&timezone=auto`;

    const response = await fetch(url);
    if (!response.ok) throw new Error("API_ERROR");
    return response.json();
}

// ties both fetch calls together and decides which state to show
async function loadWeather(city) {
    lastSearchedCity = city;
    hideSuggestions();

    if (hasLoadedOnce) {
        // we already have something on screen, so just show the small
        // "search in progress" bar instead of wiping the whole page
        searchInProgress.classList.remove("hidden");
    } else {
        showLoadingState();
    }

    try {
        const place = await geocodeCity(city);
        const forecast = await fetchForecast(place.latitude, place.longitude);

        weatherData = {
            locationName: `${place.name}, ${place.country}`,
            current: forecast.current,
            daily: forecast.daily,
            hourly: forecast.hourly,
        };

        selectedDayIndex = 0;
        renderAll();
        renderDayOptions();
        showWeatherContent();
        hasLoadedOnce = true;
    } catch (error) {
        if (error.message === "NOT_FOUND") {
            showNoResults();
        } else {
            showErrorState();
        }
    } finally {
        searchInProgress.classList.add("hidden");
    }
}

// ---------- RENDER FUNCTIONS ----------

function renderAll() {
    if (!weatherData) return;
    renderCurrent();
    renderStats();
    renderDaily();
    renderHourly();
}

function renderCurrent() {
    const { locationName, current, daily } = weatherData;
    locationElement.textContent = locationName;
    date.textContent = formatFullDate(daily.time[0]);
    currentTemp.textContent = formatTemp(current.temperature_2m);
    currentIcon.src = getWeatherIcon(current.weather_code);
}

function renderStats() {
    const { current } = weatherData;
    feelsLikeValue.textContent = formatTemp(current.apparent_temperature);
    humidityValue.textContent = Math.round(current.relative_humidity_2m) + "%";
    windValue.textContent = formatWind(current.wind_speed_10m);
    precipValue.textContent = formatPrecip(current.precipitation);
}

function renderDaily() {
    const { daily } = weatherData;
    for (let i = 0; i < 7; i++) {
        document.querySelector(`#day${i}Name`).textContent = formatShortDay(daily.time[i]);
        document.querySelector(`#day${i}Icon`).src = getWeatherIcon(daily.weather_code[i]);
        document.querySelector(`#day${i}High`).textContent = formatTemp(daily.temperature_2m_max[i]);
        document.querySelector(`#day${i}Low`).textContent = formatTemp(daily.temperature_2m_min[i]);
    }
}

function renderHourly() {
    const { hourly, daily } = weatherData;
    hourlyDayLabel.textContent = formatFullDay(daily.time[selectedDayIndex]);

    const dayStartIndex = selectedDayIndex * 24;
    let startHour = 9;
    if (selectedDayIndex === 0) {
        startHour = new Date().getHours();
    }
    const sliceStart = dayStartIndex + startHour;

    for (let i = 0; i < 8; i++) {
        const hourlyIndex = sliceStart + i;
        document.querySelector(`#hour${i}Label`).textContent = formatHour(hourly.time[hourlyIndex]);
        document.querySelector(`#hour${i}Icon`).src = getWeatherIcon(hourly.weather_code[hourlyIndex]);
        document.querySelector(`#hour${i}Temp`).textContent = formatTemp(hourly.temperature_2m[hourlyIndex]);
    }
}

function renderDayOptions() {
    const { daily } = weatherData;
    document.querySelectorAll(".day-option").forEach((button, i) => {
        button.textContent = formatFullDay(daily.time[i]);
        if (i === selectedDayIndex) {
            button.classList.add("bg-[#171732]", "font-semibold");
        } else {
            button.classList.remove("bg-[#171732]", "font-semibold");
        }
    });
}

function updateUnitCheckmarks() {
    document.querySelectorAll(".unit-option").forEach((button) => {
        const group = button.dataset.group;
        const value = button.dataset.value;
        const checkmark = button.querySelector(".checkmark");
        if (units[group] === value) {
            checkmark.classList.remove("hidden");
        } else {
            checkmark.classList.add("hidden");
        }
    });

    const isImperial = units.temperature === "fahrenheit";
    unitsQuickToggle.textContent = isImperial ? "Switch to Metric" : "Switch to Imperial";
}

// ---------- AUTOCOMPLETE ----------

function hideSuggestions() {
    searchSuggestions.classList.add("hidden");
    searchSuggestions.innerHTML = "";
}

function renderSuggestions(results) {
    if (!results || results.length === 0) {
        hideSuggestions();
        return;
    }

    searchSuggestions.innerHTML = "";
    results.forEach((place) => {
        const button = document.createElement("button");
        button.className = "w-full text-left px-4 py-3 hover:bg-[#22224a] focus:outline-none focus:bg-[#22224a] text-sm";
        button.textContent = `${place.name}, ${place.country}`;
        button.addEventListener("click", () => {
            searchInput.value = place.name;
            hideSuggestions();
            loadWeather(place.name);
        });
        searchSuggestions.appendChild(button);
    });

    searchSuggestions.classList.remove("hidden");
}

const handleSearchInput = debounce(async () => {
    const query = searchInput.value.trim();
    if (query.length < 2) {
        hideSuggestions();
        return;
    }
    try {
        const results = await geocodeSuggestions(query);
        renderSuggestions(results);
    } catch (error) {
        hideSuggestions();
    }
}, 400);

// ---------- DROPDOWN OPEN / CLOSE ----------

function toggleMenu(menu) {
    menu.classList.toggle("hidden");
}

function closeMenu(menu) {
    menu.classList.add("hidden");
}

document.addEventListener("click", (event) => {
    if (!unitsButton.parentElement.contains(event.target)) closeMenu(unitsMenu);
    if (!hourlyDayButton.parentElement.contains(event.target)) closeMenu(hourlyDayMenu);
    if (!searchInput.parentElement.parentElement.contains(event.target)) hideSuggestions();
});

// ---------- EVENT LISTENERS ----------

searchButton.addEventListener("click", () => {
    const city = searchInput.value.trim();
    if (!city) return;
    loadWeather(city);
});

searchInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        const city = searchInput.value.trim();
        if (!city) return;
        loadWeather(city);
    }
});

searchInput.addEventListener("input", handleSearchInput);

retryButton.addEventListener("click", () => {
    loadWeather(lastSearchedCity);
});

unitsButton.addEventListener("click", (event) => {
    event.stopPropagation();
    toggleMenu(unitsMenu);
});

unitsQuickToggle.addEventListener("click", () => {
    const switchingToImperial = units.temperature !== "fahrenheit";
    units.temperature = switchingToImperial ? "fahrenheit" : "celsius";
    units.wind = switchingToImperial ? "mph" : "kmh";
    units.precipitation = switchingToImperial ? "inch" : "mm";
    updateUnitCheckmarks();
    renderAll();
});

document.querySelectorAll(".unit-option").forEach((button) => {
    button.addEventListener("click", () => {
        units[button.dataset.group] = button.dataset.value;
        updateUnitCheckmarks();
        renderAll();
    });
});

hourlyDayButton.addEventListener("click", (event) => {
    event.stopPropagation();
    toggleMenu(hourlyDayMenu);
});

document.querySelectorAll(".day-option").forEach((button) => {
    button.addEventListener("click", () => {
        selectedDayIndex = Number(button.dataset.dayIndex);
        renderHourly();
        renderDayOptions();
        closeMenu(hourlyDayMenu);
    });
});

// ---------- INITIAL LOAD ----------

updateUnitCheckmarks();
loadWeather("Berlin");