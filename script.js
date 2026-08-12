const searchInput = document.querySelector("#searchInput");
const searchButton = document.querySelector("#searchButton");

const locationElement = document.querySelector("#location");
const dateElement = document.querySelector("#date");
const currentIcon = document.querySelector("#currentIcon");
const currentTemp = document.querySelector("#currentTemp");

const feelsLike = document.querySelector("#feelsLike");
const humidity = document.querySelector("#humidity");
const wind = document.querySelector("#wind");
const precipitation = document.querySelector("#precipitation");

const dailyForecastContainer = document.querySelector("#dailyForecastContainer");

const hourlyDayButton = document.querySelector("#hourlyDayButton");
const hourlyDayLabel = document.querySelector("#hourlyDayLabel");
const hourlyForecastContainer = document.querySelector("#hourlyForecastContainer");

const unitsButton = document.querySelector("#unitsButton");

let currentWeatherData = null;
let currentPlaceName = "";
let selectedDayIndex = 0;
let isImperial = false;

async function getCoordinates(city) {
    const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`);
    const data = await response.json();
    return data;
}

async function getWeather(latitude, longitude) {
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m&hourly=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto`);
    const data = await response.json();
    return data;
}

function getWeatherIcon(weatherCode) {
    if (weatherCode === 0) return "images/icon-sunny.webp";
    if (weatherCode === 1 || weatherCode === 2) return "images/icon-partly-cloudy.webp";
    if (weatherCode === 3) return "images/icon-overcast.webp";
    if (weatherCode === 45 || weatherCode === 48) return "images/icon-fog.webp";
    if (weatherCode >= 51 && weatherCode <= 67) return "images/icon-rain.webp";
    if (weatherCode >= 71 && weatherCode <= 77) return "images/icon-snow.webp";
    if (weatherCode >= 80 && weatherCode <= 82) return "images/icon-rain.webp";
    if (weatherCode === 85 || weatherCode === 86) return "images/icon-snow.webp";
    if (weatherCode >= 95) return "images/icon-storm.webp";
    return "images/icon-sunny.webp";
}

function celsiusToFahrenheit(c) {
    return (c * 9) / 5 + 32;
}

function kmhToMph(kmh) {
    return kmh * 0.621371;
}

function formatTemp(celsius) {
    const value = isImperial ? celsiusToFahrenheit(celsius) : celsius;
    return `${Math.round(value)}°`;
}

function formatWind(kmh) {
    const value = isImperial ? kmhToMph(kmh) : kmh;
    return isImperial ? `${Math.round(value)} mph` : `${Math.round(value)} km/h`;
}

function formatDate(dateString) {
    const dateObj = new Date(dateString);
    return dateObj.toLocaleDateString("en-US", {
        weekday: "long",
        month: "short",
        day: "numeric",
        year: "numeric",
    });
}

function formatDayName(dateString) {
    const dateObj = new Date(dateString);
    return dateObj.toLocaleDateString("en-US", { weekday: "short" });
}

function formatHourLabel(dateString) {
    const dateObj = new Date(dateString);
    return dateObj.toLocaleTimeString("en-US", { hour: "numeric" });
}

function renderCurrentWeather(weatherData, placeName) {
    locationElement.textContent = placeName;
    dateElement.textContent = formatDate(weatherData.current.time);
    currentIcon.src = getWeatherIcon(weatherData.current.weather_code);
    currentTemp.textContent = formatTemp(weatherData.current.temperature_2m);

    feelsLike.textContent = formatTemp(weatherData.current.apparent_temperature);
    humidity.textContent = `${Math.round(weatherData.current.relative_humidity_2m)}%`;
    wind.textContent = formatWind(weatherData.current.wind_speed_10m);
    precipitation.textContent = `${weatherData.current.precipitation} mm`;
}

function renderDailyForecast(weatherData) {
    for (let i = 0; i < 7; i++) {
        const nameElement = document.querySelector(`#day${i}Name`);
        const iconElement = document.querySelector(`#day${i}Icon`);
        const highElement = document.querySelector(`#day${i}High`);
        const lowElement = document.querySelector(`#day${i}Low`);

        nameElement.textContent = formatDayName(weatherData.daily.time[i]);
        iconElement.src = getWeatherIcon(weatherData.daily.weather_code[i]);
        highElement.textContent = formatTemp(weatherData.daily.temperature_2m_max[i]);
        lowElement.textContent = formatTemp(weatherData.daily.temperature_2m_min[i]);
    }
}

function renderHourlyForecast(weatherData, dayIndex) {
    const startIndex = dayIndex * 24 + 9;

    for (let i = 0; i < 8; i++) {
        const hourIndex = startIndex + i;
        const labelElement = document.querySelector(`#hour${i}Label`);
        const iconElement = document.querySelector(`#hour${i}Icon`);
        const tempElement = document.querySelector(`#hour${i}Temp`);

        labelElement.textContent = formatHourLabel(weatherData.hourly.time[hourIndex]);
        iconElement.src = getWeatherIcon(weatherData.hourly.weather_code[hourIndex]);
        tempElement.textContent = formatTemp(weatherData.hourly.temperature_2m[hourIndex]);
    }

    hourlyDayLabel.textContent = new Date(weatherData.daily.time[dayIndex]).toLocaleDateString("en-US", { weekday: "long" });
}

function renderDayDropdown(weatherData) {
    let existingList = document.querySelector("#dayDropdownList");
    if (existingList) {
        existingList.remove();
        return;
    }

    const list = document.createElement("div");
    list.id = "dayDropdownList";
    list.className = "absolute bg-[#22224a] rounded-lg mt-2 py-2 w-40 z-10 shadow-lg";

    for (let i = 0; i < 7; i++) {
        const item = document.createElement("button");
        item.className = "block w-full text-left px-4 py-2 text-sm hover:bg-[#2f2f5e]";
        item.textContent = new Date(weatherData.daily.time[i]).toLocaleDateString("en-US", { weekday: "long" });
        item.addEventListener("click", () => {
            selectedDayIndex = i;
            renderHourlyForecast(currentWeatherData, selectedDayIndex);
            list.remove();
        });
        list.appendChild(item);
    }

    hourlyDayButton.parentElement.style.position = "relative";
    hourlyDayButton.parentElement.appendChild(list);
}

async function handleSearch() {
    const city = searchInput.value.trim();
    if (!city) {
        return;
    }

    const geoData = await getCoordinates(city);
    if (!geoData.results || geoData.results.length === 0) {
        alert("Location not found, try another search");
        return;
    }

    const result = geoData.results[0];
    const placeName = `${result.name}, ${result.country}`;

    const weatherData = await getWeather(result.latitude, result.longitude);

    currentWeatherData = weatherData;
    currentPlaceName = placeName;
    selectedDayIndex = 0;

    renderCurrentWeather(weatherData, placeName);
    renderDailyForecast(weatherData);
    renderHourlyForecast(weatherData, selectedDayIndex);
}

searchButton.addEventListener("click", handleSearch);

searchInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        handleSearch();
    }
});

hourlyDayButton.addEventListener("click", () => {
    if (currentWeatherData) {
        renderDayDropdown(currentWeatherData);
    }
});

unitsButton.addEventListener("click", () => {
    isImperial = !isImperial;
    if (currentWeatherData) {
        renderCurrentWeather(currentWeatherData, currentPlaceName);
        renderDailyForecast(currentWeatherData);
        renderHourlyForecast(currentWeatherData, selectedDayIndex);
    }
});