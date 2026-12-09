// Boston ↔ München: EUR/USD-Kurs mit Umrechner und aktuelle Temperaturen.

const RATE_URL = "https://api.frankfurter.dev/v1/latest?base=EUR&symbols=USD";
const WEATHER_URL =
  "https://api.open-meteo.com/v1/forecast" +
  "?latitude=42.3601,48.1374&longitude=-71.0589,11.5755&current=temperature_2m";
const TIMEOUT_MS = 8000;

const $ = (id) => document.getElementById(id);

const money = new Intl.NumberFormat("de-DE", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  useGrouping: false, // ohne Tausenderpunkte, damit das Feld wieder lesbar ist
});
const rateFormat = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 4, maximumFractionDigits: 4 });
const tempFormat = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

async function getJson(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function showError(id, text) {
  const el = $(id);
  el.textContent = text;
  el.hidden = false;
}

// Akzeptiert "12,5" und "12.5"; leere oder ungültige Eingabe ergibt null.
function parseAmount(text) {
  const value = Number(text.trim().replace(",", "."));
  return text.trim() !== "" && Number.isFinite(value) ? value : null;
}

function formatDate(isoDate) {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" });
}

async function loadRate() {
  try {
    const data = await getJson(RATE_URL);
    const rate = data?.rates?.USD;
    if (typeof rate !== "number" || !data.date) throw new Error("Unerwartete Antwort");

    $("rate").textContent = `1 EUR = ${rateFormat.format(rate)} USD`;
    $("rate-date").textContent = `Stand: ${formatDate(data.date)}`;
    setupConverter(rate);
  } catch (err) {
    console.warn("Wechselkurs nicht geladen:", err);
    $("rate").textContent = "–";
    showError("rate-error", "Der Wechselkurs ist gerade nicht erreichbar. Bitte später noch einmal versuchen.");
  }
}

function setupConverter(rate) {
  const eur = $("eur");
  const usd = $("usd");
  eur.disabled = usd.disabled = false;

  const link = (from, to, factor) => {
    from.addEventListener("input", () => {
      const amount = parseAmount(from.value);
      to.value = amount === null ? "" : money.format(amount * factor);
    });
  };
  link(eur, usd, rate);
  link(usd, eur, 1 / rate);

  eur.value = money.format(100);
  usd.value = money.format(100 * rate);
}

async function loadWeather() {
  try {
    const data = await getJson(WEATHER_URL);
    const temps = Array.isArray(data) ? data.map((place) => place?.current?.temperature_2m) : [];
    if (temps.length !== 2 || temps.some((t) => typeof t !== "number")) throw new Error("Unerwartete Antwort");

    $("temp-boston").textContent = `${tempFormat.format(temps[0])} °C`;
    $("temp-muenchen").textContent = `${tempFormat.format(temps[1])} °C`;
  } catch (err) {
    console.warn("Wetter nicht geladen:", err);
    $("temp-boston").textContent = $("temp-muenchen").textContent = "–";
    showError("weather-error", "Die Wetterdaten sind gerade nicht erreichbar. Bitte später noch einmal versuchen.");
  }
}

loadRate();
loadWeather();
