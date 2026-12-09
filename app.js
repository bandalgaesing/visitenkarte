// Boston ↔ München: Sprache (DE/EN), EUR/USD-Kurs mit Umrechner, Temperaturen.

const RATE_URL = "https://api.frankfurter.dev/v1/latest?base=EUR&symbols=USD";
const WEATHER_URL =
  "https://api.open-meteo.com/v1/forecast" +
  "?latitude=42.3601,48.1374&longitude=-71.0589,11.5755&current=temperature_2m";
const TIMEOUT_MS = 8000;

// ---------- Texte ----------

const TEXT = {
  de: {
    locale: "de-DE",
    title: "Boston ↔ München",
    today: "Heute",
    numbers: "In Zahlen",
    munich: "München",
    rateLabel: "Wechselkurs",
    loading: "wird geladen …",
    asOf: (date) => `Stand: ${date}`,
    tempLabel: "Temperatur gerade",
    liveSources:
      'Daten: <a href="https://frankfurter.dev">Frankfurter</a> (EZB-Referenzkurs) · <a href="https://open-meteo.com">Open-Meteo</a>',
    rateError: "Der Wechselkurs ist gerade nicht erreichbar. Bitte später noch einmal versuchen.",
    weatherError: "Die Wetterdaten sind gerade nicht erreichbar. Bitte später noch einmal versuchen.",
    metric: "Kennzahl",
    grpCity: "Stadt",
    grpMetro: "Metropolregion",
    founded: "Gegründet",
    population: "Einwohner",
    area: "Fläche",
    land: "Land",
    density: "Einwohner je km²",
    employed: "Erwerbstätige",
    gdp: "Wirtschaftsleistung",
    gdpShort: "BIP",
    gdpPerCapita: "BIP je Einwohner",
    cmpNote:
      'Stadt: <a href="https://www.census.gov/programs-surveys/popest.html">US Census Bureau</a> (Schätzung 1.7.2024) ' +
      'und <a href="https://stadt.muenchen.de/infos/statistik.html">Statistisches Amt München</a> (Zensus-Fortschreibung 31.12.2024). ' +
      'Metropolregion: <a href="https://data-explorer.oecd.org/">OECD</a>, funktionale Stadtregionen; ' +
      "$ = US-Dollar kaufkraftbereinigt; Einwohner berechnet aus BIP ÷ BIP je Einwohner.",
    themeToggle: "Zwischen hellem und dunklem Design wechseln",
    langGroup: "Sprache wählen",
    mio: (n) => `${n} Mio.`,
    bn: (n) => `${n} Mrd. $`,
    usd: (n) => `${n} $`,
    temp: (c) => ({ value: c, unit: "°C" }),
  },
  en: {
    locale: "en-US",
    title: "Boston ↔ Munich",
    today: "Today",
    numbers: "By the numbers",
    munich: "Munich",
    rateLabel: "Exchange rate",
    loading: "loading …",
    asOf: (date) => `As of ${date}`,
    tempLabel: "Current temperature",
    liveSources:
      'Data: <a href="https://frankfurter.dev">Frankfurter</a> (ECB reference rate) · <a href="https://open-meteo.com">Open-Meteo</a>',
    rateError: "The exchange rate is unavailable right now. Please try again later.",
    weatherError: "The weather data is unavailable right now. Please try again later.",
    metric: "Metric",
    grpCity: "City",
    grpMetro: "Metro area",
    founded: "Founded",
    population: "Population",
    area: "Area",
    land: "land",
    density: "People per km²",
    employed: "Employed",
    gdp: "Economic output",
    gdpShort: "GDP",
    gdpPerCapita: "GDP per capita",
    cmpNote:
      'City: <a href="https://www.census.gov/programs-surveys/popest.html">US Census Bureau</a> (estimate, July 1, 2024) ' +
      'and <a href="https://stadt.muenchen.de/infos/statistik.html">Munich Statistical Office</a> (census-based, Dec 31, 2024). ' +
      'Metro area: <a href="https://data-explorer.oecd.org/">OECD</a>, functional urban areas; ' +
      "$ = US dollars at purchasing power parity; population calculated as GDP ÷ GDP per capita.",
    themeToggle: "Switch between light and dark theme",
    langGroup: "Choose language",
    mio: (n) => `${n} M`,
    bn: (n) => `$${n} bn`,
    usd: (n) => `$${n}`,
    temp: (c) => ({ value: (c * 9) / 5 + 32, unit: "°F" }),
  },
};

let lang = document.documentElement.lang === "en" ? "en" : "de";
const t = () => TEXT[lang];

// Zustand der Live-Daten, damit ein Sprachwechsel alles neu formatieren kann.
let rate = null; // null = noch nicht geladen, false = Fehler
let rateDate = null;
let temps = null; // [Boston, München], false = Fehler

const $ = (id) => document.getElementById(id);

const fmt = (digits, grouping = true) =>
  new Intl.NumberFormat(t().locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    useGrouping: grouping,
  });

// Ohne Tausendertrennzeichen, damit der Wert im Eingabefeld wieder lesbar ist.
const money = (n) => fmt(2, false).format(n);

// Deutsch: Komma ist Dezimaltrenner ("1.234,5" oder "12.5" gehen beide).
// Englisch: Punkt ist Dezimaltrenner, Kommas werden ignoriert ("1,234.5").
function parseAmount(text) {
  let s = text.trim();
  if (s === "") return null;
  if (lang === "de") s = s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s;
  else s = s.replace(/,/g, "");
  const value = Number(s);
  return Number.isFinite(value) ? value : null;
}

function formatDate(isoDate) {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(t().locale, { day: "numeric", month: "long", year: "numeric" });
}

// ---------- Sprache anwenden ----------

function applyLanguage() {
  const tx = t();
  document.documentElement.lang = lang;
  document.title = `${tx.title} · CG`;

  document.querySelectorAll("[data-i18n]").forEach((el) => (el.textContent = tx[el.dataset.i18n]));
  document.querySelectorAll("[data-i18n-html]").forEach((el) => (el.innerHTML = tx[el.dataset.i18nHtml]));
  document.querySelectorAll("[data-i18n-aria]").forEach((el) => el.setAttribute("aria-label", tx[el.dataset.i18nAria]));

  // Tabellenwerte
  document.querySelectorAll("[data-n]").forEach((el) => {
    const n = Number(el.dataset.n);
    const int = fmt(0).format(n);
    el.textContent = {
      int,
      km2: `${int} km²`,
      mio: tx.mio(fmt(2).format(n)),
      bn: tx.bn(int),
      usd: tx.usd(int),
    }[el.dataset.f];
  });

  document.querySelectorAll(".lang-switch [data-lang]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.lang === lang));
  });

  renderRate();
  renderWeather();
}

function setupLanguageSwitch() {
  const sw = document.querySelector(".lang-switch");
  sw.hidden = false; // ohne JavaScript bleibt der Umschalter unsichtbar
  sw.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-lang]");
    if (!btn || btn.dataset.lang === lang) return;
    lang = btn.dataset.lang;
    try { localStorage.setItem("lang", lang); } catch (err) {}
    applyLanguage();
  });
}

// ---------- Wechselkurs ----------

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

function renderRate() {
  const eur = $("eur");
  const usd = $("usd");
  eur.placeholder = usd.placeholder = money(0);

  if (rate === null) {
    $("rate").textContent = t().loading;
    return;
  }
  if (rate === false) {
    $("rate").textContent = "–";
    showError("rate-error", t().rateError);
    return;
  }
  $("rate").textContent = `1 EUR = ${fmt(4).format(rate)} USD`;
  $("rate-date").textContent = t().asOf(formatDate(rateDate));

  // Eingabe in der neuen Schreibweise darstellen (EUR ist die Ausgangsgröße).
  if (eur.dataset.value) {
    const amount = Number(eur.dataset.value);
    eur.value = money(amount);
    usd.value = money(amount * rate);
  }
}

async function loadRate() {
  try {
    const data = await getJson(RATE_URL);
    if (typeof data?.rates?.USD !== "number" || !data.date) throw new Error("Unerwartete Antwort");
    rate = data.rates.USD;
    rateDate = data.date;
    setupConverter();
  } catch (err) {
    console.warn("Wechselkurs nicht geladen:", err);
    rate = false;
  }
  renderRate();
}

function setupConverter() {
  const eur = $("eur");
  const usd = $("usd");
  eur.disabled = usd.disabled = false;

  // Der EUR-Betrag wird in data-value gemerkt, damit ein Sprachwechsel ihn neu formatieren kann.
  eur.addEventListener("input", () => {
    const amount = parseAmount(eur.value);
    eur.dataset.value = amount === null ? "" : amount;
    usd.value = amount === null ? "" : money(amount * rate);
  });
  usd.addEventListener("input", () => {
    const amount = parseAmount(usd.value);
    const inEur = amount === null ? null : amount / rate;
    eur.dataset.value = inEur === null ? "" : inEur;
    eur.value = inEur === null ? "" : money(inEur);
  });

  eur.dataset.value = 100;
}

// ---------- Wetter ----------

function renderWeather() {
  if (temps === null) return;
  if (temps === false) {
    $("temp-boston").textContent = $("temp-muenchen").textContent = "–";
    showError("weather-error", t().weatherError);
    return;
  }
  // Open-Meteo liefert °C; auf Englisch wird in °F umgerechnet.
  const show = (id, celsius) => {
    const { value, unit } = t().temp(celsius);
    $(id).textContent = `${fmt(1).format(value)} ${unit}`;
  };
  show("temp-boston", temps[0]);
  show("temp-muenchen", temps[1]);
}

async function loadWeather() {
  try {
    const data = await getJson(WEATHER_URL);
    const values = Array.isArray(data) ? data.map((place) => place?.current?.temperature_2m) : [];
    if (values.length !== 2 || values.some((v) => typeof v !== "number")) throw new Error("Unerwartete Antwort");
    temps = values;
  } catch (err) {
    console.warn("Wetter nicht geladen:", err);
    temps = false;
  }
  renderWeather();
}

// ---------- Start ----------

setupLanguageSwitch();
applyLanguage();
loadRate();
loadWeather();
