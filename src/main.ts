import "./style.css";
import {
  autoDetectLocation,
  fetchWeatherById,
  getRegionCode,
  getRegionLabel,
  resolveRegionCodeToAdm4,
  searchRegions,
  type DetectedLocation,
  type RegionSearchItem,
} from "./services/weatherApi";
import type { CuacaData, WeatherResponse } from "./types/weather";

const app = document.querySelector<HTMLDivElement>("#app");

if (!app) {
  throw new Error("Element #app tidak ditemukan");
}

app.innerHTML = `
  <main class="mx-auto flex min-h-screen w-full max-w-5xl flex-col px-4 py-6 sm:px-6 lg:px-8">
    <header class="mb-8 flex items-center justify-between gap-4">
      <div>
        <p class="text-base font-medium text-sky-300">BMKG Weather Forecast</p>
        <h1 class="text-3xl font-bold tracking-tight sm:text-4xl">
          Prakiraan Cuaca
        </h1>
      </div>

      <button
        id="refresh-button"
        type="button"
        class="rounded-full bg-sky-500 px-5 py-3 text-base font-semibold text-white shadow-lg shadow-sky-500/20 transition hover:bg-sky-400"
      >
        Refresh
      </button>
    </header>

    <section
      id="status-section"
      class="mb-6 rounded-3xl border border-white/10 bg-white/5 p-5 backdrop-blur"
    >
      <p id="status-text" class="text-base leading-7 text-slate-300">
        Mendeteksi lokasi kamu...
      </p>
      <div id="detected-location-details" class="mt-4 hidden rounded-2xl bg-slate-950/60 p-4 text-sm leading-6 text-slate-300"></div>
    </section>

    <section class="mb-6 rounded-3xl border border-white/10 bg-white/5 p-5 backdrop-blur">
      <form id="city-search-form" class="flex flex-col gap-3 sm:flex-row">
        <label class="sr-only" for="city-search-input">Cari kota atau wilayah</label>
        <input
          id="city-search-input"
          type="search"
          autocomplete="off"
          placeholder="Cari kota/kabupaten, contoh: Surabaya, Denpasar, Jakarta Selatan"
          class="min-h-12 flex-1 rounded-2xl border border-white/10 bg-slate-950/70 px-4 text-base text-white outline-none transition placeholder:text-slate-500 focus:border-sky-400"
        />
        <button
          id="city-search-button"
          type="submit"
          class="min-h-12 rounded-2xl bg-sky-500 px-6 text-base font-semibold text-white transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:bg-slate-600"
        >
          Cari Kota
        </button>
      </form>

      <div id="city-results" class="mt-4 hidden space-y-2"></div>
    </section>

    <section
      id="weather-section"
      class="hidden grid-cols-1 gap-6 lg:grid-cols-[1.1fr_0.9fr]"
    >
      <article
        class="rounded-3xl border border-white/10 bg-linear-to-br from-sky-500/30 via-slate-900 to-slate-950 p-6 shadow-2xl shadow-sky-950/40"
      >
        <div class="mb-6">
          <p id="location-name" class="text-base font-medium text-sky-200">-</p>
          <h2 id="weather-description" class="mt-2 text-4xl font-bold">-</h2>
          <p id="weather-time" class="mt-2 text-base text-slate-300">-</p>
        </div>

        <div class="flex items-end justify-between gap-4">
          <div>
            <p id="temperature" class="text-7xl font-bold tracking-tight">--°</p>
            <p class="mt-2 text-base text-slate-300">Suhu saat ini</p>
          </div>

          <img
            id="weather-icon"
            src=""
            alt=""
            class="hidden h-24 w-24 object-contain"
          />
        </div>
      </article>

      <aside class="grid grid-cols-2 gap-4">
        <div class="rounded-3xl border border-white/10 bg-white/5 p-5">
          <p class="text-base text-slate-400">Kelembapan</p>
          <p id="humidity" class="mt-2 text-2xl font-bold">--%</p>
        </div>

        <div class="rounded-3xl border border-white/10 bg-white/5 p-5">
          <p class="text-base text-slate-400">Kecepatan Angin</p>
          <p id="wind-speed" class="mt-2 text-2xl font-bold">-- km/jam</p>
        </div>

        <div class="rounded-3xl border border-white/10 bg-white/5 p-5">
          <p class="text-base text-slate-400">Arah Angin</p>
          <p id="wind-direction" class="mt-2 text-2xl font-bold">-</p>
        </div>

        <div class="rounded-3xl border border-white/10 bg-white/5 p-5">
          <p class="text-base text-slate-400">Jarak Pandang</p>
          <p id="visibility" class="mt-2 text-2xl font-bold">-</p>
        </div>
      </aside>
    </section>

    <section id="forecast-section" class="mt-8 hidden">
      <div class="mb-4">
        <p class="text-base font-medium text-sky-300">3 Hari ke Depan</p>
        <h2 class="text-2xl font-bold">Prakiraan per 3 Jam</h2>
      </div>

      <div
        id="forecast-list"
        class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      ></div>
    </section>

    <footer class="mt-auto pt-8 text-center text-sm text-slate-500">
      Data cuaca bersumber dari
      <span class="font-semibold text-slate-400">BMKG</span>
      melalui API GraphQL pace11/weather-api.
    </footer>
  </main>
`;

const refreshButton = getElement<HTMLButtonElement>("#refresh-button");
const statusText = getElement<HTMLParagraphElement>("#status-text");
const detectedLocationDetails = getElement<HTMLDivElement>(
  "#detected-location-details",
);
const weatherSection = getElement<HTMLElement>("#weather-section");
const forecastSection = getElement<HTMLElement>("#forecast-section");
const forecastList = getElement<HTMLDivElement>("#forecast-list");

const citySearchForm = getElement<HTMLFormElement>("#city-search-form");
const citySearchInput = getElement<HTMLInputElement>("#city-search-input");
const citySearchButton = getElement<HTMLButtonElement>("#city-search-button");
const cityResults = getElement<HTMLDivElement>("#city-results");

const locationName = getElement<HTMLParagraphElement>("#location-name");
const weatherDescription = getElement<HTMLHeadingElement>(
  "#weather-description",
);
const weatherTime = getElement<HTMLParagraphElement>("#weather-time");
const temperature = getElement<HTMLParagraphElement>("#temperature");
const weatherIcon = getElement<HTMLImageElement>("#weather-icon");

const humidity = getElement<HTMLParagraphElement>("#humidity");
const windSpeed = getElement<HTMLParagraphElement>("#wind-speed");
const windDirection = getElement<HTMLParagraphElement>("#wind-direction");
const visibility = getElement<HTMLParagraphElement>("#visibility");

let currentLocationCode: string | null = null;
let currentSearchResults: RegionSearchItem[] = [];

refreshButton.addEventListener("click", () => {
  if (currentLocationCode) {
    loadWeatherByCode(currentLocationCode);
    return;
  }

  loadWeatherFromDetectedLocation();
});

citySearchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  handleCitySearch();
});

cityResults.addEventListener("click", (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>(
    "button[data-region-index]",
  );

  if (!button) {
    return;
  }

  const region = currentSearchResults[Number(button.dataset.regionIndex)];

  if (!region) {
    setStatus("Wilayah pilihan tidak ditemukan.");
    return;
  }

  selectRegion(region);
});

loadWeatherFromDetectedLocation();

async function loadWeatherFromDetectedLocation(): Promise<void> {
  try {
    setStatus("Mendeteksi lokasi kamu lewat GPS browser...");
    hideWeather();

    const detectedLocation = await autoDetectLocation();
    renderDetectedLocationDetails(detectedLocation);

    if (!detectedLocation?.adm4Code) {
      setStatus(
        "Lokasi otomatis tidak berhasil dipetakan ke kota/kabupaten BMKG. Silakan cari kota/kabupaten secara manual.",
      );
      return;
    }

    currentLocationCode = detectedLocation.adm4Code;
    await loadWeatherByCode(detectedLocation.adm4Code);
  } catch (error) {
    console.error(error);
    setStatus(
      "Lokasi otomatis tidak berhasil. Silakan cari kota/kabupaten secara manual.",
    );
  }
}

async function loadWeatherByCode(locationCode: string): Promise<void> {
  try {
    setStatus("Mengambil data prakiraan cuaca...");
    hideWeather();

    const weather = await fetchWeatherById(locationCode);

    renderWeather(weather);
    setStatus(`Berhasil memuat data cuaca dari ${weather.sumber}.`);
  } catch (error) {
    console.error(error);

    const message =
      error instanceof Error
        ? error.message
        : "Terjadi kesalahan saat mengambil data cuaca.";

    setStatus(message);
  }
}

async function selectRegion(region: RegionSearchItem): Promise<void> {
  const code = getRegionCode(region);

  if (!code) {
    setStatus("Kode wilayah tidak ditemukan untuk pilihan ini.");
    return;
  }

  try {
    setStatus("Menyiapkan kode wilayah cuaca...");

    const adm4Code = await resolveRegionCodeToAdm4(code);

    if (!adm4Code) {
      setStatus(
        "Wilayah ini belum bisa dipakai untuk prakiraan cuaca. Coba pilih kelurahan/desa yang lebih spesifik.",
      );
      return;
    }

    currentLocationCode = adm4Code;
    cityResults.classList.add("hidden");
    citySearchInput.value = getRegionLabel(region) || code;
    await loadWeatherByCode(adm4Code);
  } catch (error) {
    console.error(error);
    setStatus("Gagal menyiapkan kode wilayah. Coba pilih hasil lain.");
  }
}

async function handleCitySearch(): Promise<void> {
  const query = citySearchInput.value.trim();

  if (query.length < 2) {
    renderCityResults([]);
    setStatus("Masukkan minimal 2 karakter untuk mencari wilayah.");
    return;
  }

  try {
    citySearchButton.disabled = true;
    setStatus(`Mencari kota/kabupaten: ${query}...`);

    const results = await searchRegions(query);
    currentSearchResults = results.slice(0, 10);
    renderCityResults(currentSearchResults);

    if (currentSearchResults.length === 0) {
      setStatus(
        "Kota/kabupaten tidak ditemukan. Coba kata kunci yang lebih spesifik.",
      );
      return;
    }

    setStatus("Pilih salah satu kota/kabupaten dari hasil pencarian.");
  } catch (error) {
    console.error(error);
    renderCityResults([]);
    setStatus("Gagal mencari wilayah. Coba beberapa saat lagi.");
  } finally {
    citySearchButton.disabled = false;
  }
}

function renderDetectedLocationDetails(
  detectedLocation: DetectedLocation | null,
): void {
  if (!detectedLocation) {
    detectedLocationDetails.innerHTML = `
      <p class="font-semibold text-slate-200">Detail deteksi lokasi</p>
      <p class="mt-2">Browser tidak memberikan data GPS atau izin lokasi ditolak.</p>
    `;
    detectedLocationDetails.classList.remove("hidden");
    return;
  }

  const address = detectedLocation.address;
  const rows = [
    [
      "Koordinat GPS",
      `${detectedLocation.latitude.toFixed(6)}, ${detectedLocation.longitude.toFixed(6)}`,
    ],
    ["Akurasi GPS", `±${Math.round(detectedLocation.accuracy)} meter`],
    ["Nama kota/kabupaten yang dicari", detectedLocation.queryName ?? "-"],
    ["Alamat reverse geocoding", detectedLocation.displayName ?? "-"],
    ["City", address?.city ?? "-"],
    ["Municipality", address?.municipality ?? "-"],
    ["County", address?.county ?? "-"],
    ["Suburb/Kecamatan", address?.suburb ?? address?.city_district ?? "-"],
    ["Village/Kelurahan", address?.village ?? address?.neighbourhood ?? "-"],
    ["Kode cuaca BMKG", detectedLocation.adm4Code ?? "Belum cocok"],
  ];

  detectedLocationDetails.innerHTML = `
    <p class="font-semibold text-slate-200">Detail deteksi lokasi otomatis</p>
    <div class="mt-3 grid gap-2">
      ${rows
        .map(
          ([label, value]) => `
            <div class="grid gap-1 sm:grid-cols-[180px_1fr]">
              <span class="text-slate-500">${escapeHtml(label)}</span>
              <span>${escapeHtml(value)}</span>
            </div>
          `,
        )
        .join("")}
    </div>
  `;
  detectedLocationDetails.classList.remove("hidden");
}

function renderCityResults(regions: RegionSearchItem[]): void {
  if (regions.length === 0) {
    cityResults.innerHTML = "";
    cityResults.classList.add("hidden");
    return;
  }

  cityResults.innerHTML = regions
    .map((region, index) => {
      const code = getRegionCode(region) ?? "";
      const label = getRegionLabel(region) || code;

      return `
        <button
          type="button"
          data-region-index="${index}"
          class="block w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-left transition hover:border-sky-400 hover:bg-sky-500/10"
        >
          <span class="block text-base font-semibold text-white">${escapeHtml(label)}</span>
          <span class="mt-2 block text-sm text-slate-400">Kode kota/kabupaten: ${escapeHtml(code)}</span>
        </button>
      `;
    })
    .join("");

  cityResults.classList.remove("hidden");
}

function renderWeather(weather: WeatherResponse): void {
  const weatherData = Array.isArray(weather.data)
    ? weather.data[0]
    : weather.data;

  if (!weatherData) {
    throw new Error("Data cuaca tidak ditemukan.");
  }

  const forecasts = normalizeForecasts(weatherData.cuaca);

  if (forecasts.length === 0) {
    throw new Error("Data prakiraan cuaca kosong.");
  }

  const currentWeather = getCurrentForecast(forecasts);
  const lokasi = weather.lokasi ?? weatherData.lokasi;

  locationName.textContent = [lokasi.kotkab, lokasi.provinsi]
    .filter(Boolean)
    .join(", ");

  weatherDescription.textContent = currentWeather.weather_desc;
  weatherTime.textContent = formatDateTime(currentWeather.local_datetime);
  temperature.textContent = `${currentWeather.t}°`;

  humidity.textContent = `${currentWeather.hu}%`;
  windSpeed.textContent = `${currentWeather.ws} km/jam`;
  windDirection.textContent = currentWeather.wd_to || currentWeather.wd || "-";
  visibility.textContent = currentWeather.vs_text || "-";

  renderWeatherIcon(currentWeather);
  renderForecastList(forecasts);

  showWeather();
}

function normalizeForecasts(
  rawForecasts: CuacaData[] | CuacaData[][],
): CuacaData[] {
  if (!Array.isArray(rawForecasts)) {
    return [];
  }

  return rawForecasts.flat();
}

function renderForecastList(forecasts: CuacaData[]): void {
  forecastList.innerHTML = forecasts
    .slice(0, 12)
    .map((forecast) => {
      return `
        <article class="rounded-3xl border border-white/10 bg-white/5 p-5">
          <p class="text-base text-slate-400">
            ${escapeHtml(formatDateTime(forecast.local_datetime))}
          </p>

          <div class="mt-4 flex items-center justify-between gap-3">
            <div>
              <p class="text-3xl font-bold">${escapeHtml(forecast.t)}°</p>
              <p class="mt-1 text-base text-slate-300">
                ${escapeHtml(forecast.weather_desc)}
              </p>
            </div>

            ${
              forecast.image
                ? `<img src="${escapeHtml(forecast.image)}" alt="${escapeHtml(
                    forecast.weather_desc,
                  )}" class="h-12 w-12 object-contain" />`
                : ""
            }
          </div>

          <div class="mt-4 grid grid-cols-2 gap-3 text-base text-slate-300">
            <p>RH ${escapeHtml(forecast.hu)}%</p>
            <p>${escapeHtml(forecast.ws)} km/jam</p>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderWeatherIcon(weather: CuacaData): void {
  if (!weather.image) {
    weatherIcon.classList.add("hidden");
    weatherIcon.removeAttribute("src");
    weatherIcon.alt = "";
    return;
  }

  weatherIcon.src = weather.image;
  weatherIcon.alt = weather.weather_desc;
  weatherIcon.classList.remove("hidden");
}

function getCurrentForecast(forecasts: CuacaData[]): CuacaData {
  const now = Date.now();

  const upcomingForecast = forecasts.find((forecast) => {
    const forecastTime = new Date(forecast.local_datetime).getTime();

    if (Number.isNaN(forecastTime)) {
      return false;
    }

    return forecastTime >= now;
  });

  return upcomingForecast ?? forecasts[0];
}

function setStatus(message: string): void {
  statusText.textContent = message;
}

function showWeather(): void {
  weatherSection.classList.remove("hidden");
  weatherSection.classList.add("grid");

  forecastSection.classList.remove("hidden");
}

function hideWeather(): void {
  weatherSection.classList.add("hidden");
  weatherSection.classList.remove("grid");

  forecastSection.classList.add("hidden");
}

function formatDateTime(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("id-ID", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function getElement<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);

  if (!element) {
    throw new Error(`Element ${selector} tidak ditemukan`);
  }

  return element;
}

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
