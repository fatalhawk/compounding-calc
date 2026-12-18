const state = {
  tab: "lumpsum",
  currency: "INR",
  symbol: "₹",
  locale: "en-IN"
};

const localeMap = {
  INR: "en-IN",
  USD: "en-US",
  EUR: "de-DE",
  GBP: "en-GB"
};

const fmt = (val) =>
  new Intl.NumberFormat(state.locale, {
    style: "currency",
    currency: state.currency,
    maximumFractionDigits: 0
  }).format(Math.round(val));

const fmtCompact = (val) => {
  if (state.currency === "INR") {
    if (val >= 1e7) return `${state.symbol}${(val / 1e7).toFixed(2)}Cr`;
    if (val >= 1e5) return `${state.symbol}${(val / 1e5).toFixed(2)}L`;
    if (val >= 1e3) return `${state.symbol}${(val / 1e3).toFixed(1)}k`;
    return `${state.symbol}${Math.round(val)}`;
  }
  if (val >= 1e9) return `${state.symbol}${(val / 1e9).toFixed(2)}B`;
  if (val >= 1e6) return `${state.symbol}${(val / 1e6).toFixed(2)}M`;
  if (val >= 1e3) return `${state.symbol}${(val / 1e3).toFixed(1)}k`;
  return `${state.symbol}${Math.round(val)}`;
};

function syncPair(numId, rangeId) {
  const num = document.getElementById(numId);
  const rng = document.getElementById(rangeId);
  num.addEventListener("input", () => {
    rng.value = num.value;
    calculate();
  });
  rng.addEventListener("input", () => {
    num.value = rng.value;
    calculate();
  });
}

syncPair("ls-principal", "ls-principal-range");
syncPair("ls-rate", "ls-rate-range");
syncPair("ls-years", "ls-years-range");
document.getElementById("ls-freq").addEventListener("change", calculate);

syncPair("sip-monthly", "sip-monthly-range");
syncPair("sip-initial", "sip-initial-range");
syncPair("sip-rate", "sip-rate-range");
syncPair("sip-years", "sip-years-range");
syncPair("sip-stepup", "sip-stepup-range");
document.getElementById("sip-freq").addEventListener("change", calculate);
document.getElementById("sip-interval").addEventListener("change", (e) => {
  const labels = {
    "12": "Monthly SIP Amount",
    "4": "Quarterly SIP Amount",
    "2": "Semi-Annual SIP Amount",
    "1": "Yearly SIP Amount"
  };
  document.getElementById("sip-amount-label").textContent = labels[e.target.value] || "SIP Amount";
  calculate();
});

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => {
      b.classList.remove("active");
      b.setAttribute("aria-selected", "false");
    });
    btn.classList.add("active");
    btn.setAttribute("aria-selected", "true");
    state.tab = btn.dataset.tab;
    document.getElementById("panel-lumpsum").classList.toggle("hidden", state.tab !== "lumpsum");
    document.getElementById("panel-sip").classList.toggle("hidden", state.tab !== "sip");
    document.getElementById("panel-market").classList.toggle("hidden", state.tab !== "market");
    document.getElementById("mkt-metrics").classList.toggle("hidden", state.tab !== "market");
    if (state.tab === "market" && !mktState.series) {
      loadMarketData();
    } else {
      calculate();
    }
  });
});

document.getElementById("currency").addEventListener("change", (e) => {
  const opt = e.target.selectedOptions[0];
  state.currency = e.target.value;
  state.symbol = opt.dataset.symbol;
  state.locale = localeMap[state.currency];
  document.querySelectorAll(".curr-sym").forEach((el) => (el.textContent = state.symbol));
  calculate();
});

document.getElementById("toggle-table").addEventListener("click", (e) => {
  const wrap = document.getElementById("table-wrap");
  const isHidden = wrap.classList.toggle("hidden");
  e.target.textContent = isHidden ? "Show Year-by-Year Breakdown" : "Hide Year-by-Year Breakdown";
});

// Chart.js setup
const ctx = document.getElementById("growthChart").getContext("2d");

const greenGrad = ctx.createLinearGradient(0, 0, 0, 340);
greenGrad.addColorStop(0, "rgba(16, 185, 129, 0.38)");
greenGrad.addColorStop(1, "rgba(16, 185, 129, 0.0)");

const indigoGrad = ctx.createLinearGradient(0, 0, 0, 340);
indigoGrad.addColorStop(0, "rgba(99, 102, 241, 0.25)");
indigoGrad.addColorStop(1, "rgba(99, 102, 241, 0.0)");

const chart = new Chart(ctx, {
  type: "line",
  data: {
    labels: [],
    datasets: [
      {
        label: "Total Value",
        data: [],
        borderColor: "#10b981",
        backgroundColor: greenGrad,
        borderWidth: 2.5,
        fill: true,
        tension: 0.4,
        pointRadius: 0,
        pointHoverRadius: 6,
        pointHoverBackgroundColor: "#10b981",
        pointHoverBorderColor: "#fff",
        pointHoverBorderWidth: 2
      },
      {
        label: "Invested Amount",
        data: [],
        borderColor: "#818cf8",
        backgroundColor: indigoGrad,
        borderWidth: 2,
        borderDash: [5, 4],
        fill: true,
        tension: 0.4,
        pointRadius: 0,
        pointHoverRadius: 5,
        pointHoverBackgroundColor: "#818cf8",
        pointHoverBorderColor: "#fff",
        pointHoverBorderWidth: 2
      }
    ]
  },
  options: {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: "index", intersect: false },
    animation: { duration: 450, easing: "easeOutQuart" },
    plugins: {
      legend: {
        position: "top",
        align: "end",
        labels: {
          color: "#cbd5e1",
          usePointStyle: true,
          pointStyle: "circle",
          boxWidth: 8,
          padding: 16,
          font: { size: 12, weight: "600" }
        }
      },
      tooltip: {
        backgroundColor: "rgba(15, 23, 42, 0.95)",
        titleColor: "#f8fafc",
        bodyColor: "#cbd5e1",
        borderColor: "rgba(255,255,255,0.12)",
        borderWidth: 1,
        padding: 12,
        cornerRadius: 10,
        callbacks: {
          label: (context) => `${context.dataset.label}: ${fmt(context.parsed.y)}`,
          afterBody: (items) => {
            if (items.length === 2) {
              const gain = items[0].parsed.y - items[1].parsed.y;
              return `\nEst. Returns: ${fmt(gain)}`;
            }
            return "";
          }
        }
      }
    },
    scales: {
      x: {
        grid: { color: "rgba(255, 255, 255, 0.04)" },
        ticks: { color: "#94a3b8", maxTicksLimit: 10 }
      },
      y: {
        grid: { color: "rgba(255, 255, 255, 0.06)" },
        ticks: { color: "#94a3b8", callback: (v) => fmtCompact(v) }
      }
    }
  }
});

// Market Backtest state & data loader (reads ./data/ from ingest.py or /api/* from server.py)
const mktState = {
  symbol: "^GSPC",
  name: "S&P 500",
  range: "5y",
  mode: "lumpsum",
  series: null,
  catalog: [],
  cache: new Map()
};

function safeFilename(symbol) {
  return symbol.replace(/[^A-Za-z0-9._-]/g, "") || "TICKER";
}

function setMktStatus(msg, cls = "") {
  const el = document.getElementById("mkt-status");
  el.textContent = msg;
  el.className = `mkt-status ${cls}`.trim();
}

const API_BASES = window.location.protocol === "file:"
  ? ["http://127.0.0.1:8000"]
  : ["", "http://127.0.0.1:8000"];

async function apiFetch(path) {
  let lastErr;
  for (const base of API_BASES) {
    try {
      const res = await fetch(`${base}${path}`);
      if (res.ok) return res;
      const errJson = await res.json().catch(() => null);
      if (errJson && errJson.error) lastErr = new Error(errJson.error);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("Live server unreachable (run: uv run server.py)");
}

async function loadCatalog() {
  if (mktState.catalog.length) return mktState.catalog;
  if (Array.isArray(window.MARKET_INDEX) && window.MARKET_INDEX.length) {
    mktState.catalog = window.MARKET_INDEX;
    return mktState.catalog;
  }
  try {
    const res = await fetch("./data/index.json");
    if (res.ok) mktState.catalog = await res.json();
  } catch (_) {}
  return mktState.catalog;
}

async function searchTickers(silent = false) {
  const q = document.getElementById("mkt-search").value.trim();
  const dd = document.getElementById("mkt-results");
  if (!q) {
    dd.classList.add("hidden");
    return;
  }
  if (!silent) setMktStatus(`Searching "${q}"...`);

  let quotes = [];
  let backendOnline = false;
  try {
    const res = await apiFetch(`/api/search?q=${encodeURIComponent(q)}`);
    const data = await res.json();
    quotes = data.quotes || [];
    backendOnline = true;
  } catch (_) {}

  if (!quotes.length) {
    const catalog = await loadCatalog();
    const ql = q.toLowerCase();
    quotes = catalog
      .filter((c) => c.symbol.toLowerCase().includes(ql) || c.name.toLowerCase().includes(ql))
      .map((c) => ({ symbol: c.symbol, name: c.name, exchange: `${c.start} -> ${c.end}` }));
  }

  if (!quotes.length) {
    const hint = backendOnline
      ? `No ticker matches for "${q}"`
      : `Start live server (uv run server.py) or run: uv run ingest.py ${q.toUpperCase()}`;
    dd.innerHTML = `<div class="dropdown-item"><span>${hint}</span></div>`;
    dd.classList.remove("hidden");
    setMktStatus(hint, "err");
    return;
  }

  dd.innerHTML = quotes
    .map(
      (item) => `
      <div class="dropdown-item" data-sym="${item.symbol}" data-name="${(item.name || item.symbol).replace(/"/g, "&quot;")}">
        <div><strong>${item.symbol}</strong> <span>${item.name || ""}</span></div>
        <span>${item.exchange || ""}</span>
      </div>`
    )
    .join("");
  dd.classList.remove("hidden");
  setMktStatus(`Found ${quotes.length} matches`);
}

function sliceBySpan(points, range, customYears, fromVal, toVal) {
  if (!points.length) return [];
  const lastTs = points[points.length - 1][0];
  let cutoff = points[0][0];
  let endTs = lastTs;

  const day = 86400 * 1000;
  if (range === "1d") return points.slice(-2);
  if (range === "5d") return points.slice(-6);
  if (range === "1mo") cutoff = lastTs - 31 * day;
  else if (range === "6mo") cutoff = lastTs - 183 * day;
  else if (range === "1y") cutoff = lastTs - 365.25 * day;
  else if (range === "5y") cutoff = lastTs - 5 * 365.25 * day;
  else if (range === "10y") cutoff = lastTs - 10 * 365.25 * day;
  else if (range === "20y") cutoff = lastTs - 20 * 365.25 * day;
  else if (range === "30y") cutoff = lastTs - 30 * 365.25 * day;
  else if (range === "years") cutoff = lastTs - Math.max(1, customYears) * 365.25 * day;
  else if (range === "custom") {
    cutoff = new Date(fromVal).getTime();
    endTs = new Date(toVal).getTime() + day;
  }

  const sliced = points.filter((p) => p[0] >= cutoff && p[0] <= endTs);
  return sliced.length >= 2 ? sliced : points.slice(-2);
}

async function fetchRawSeries(sym, range) {
  const isIntraday = range === "1d" || range === "5d";
  const cacheKey = isIntraday ? `${sym}:${range}` : `${sym}:max`;
  if (mktState.cache.has(cacheKey)) return mktState.cache.get(cacheKey);

  // For 1D / 5D try live intraday first from server.py (yfinance)
  if (isIntraday) {
    try {
      const interval = range === "1d" ? "5m" : "15m";
      const res = await apiFetch(`/api/ingest?symbol=${encodeURIComponent(sym)}&range=${range}&interval=${interval}`);
      const json = await res.json();
      const normalized = {
        symbol: json.symbol || sym,
        name: json.name || sym,
        intraday: true,
        points: (json.points || []).map(([ts, price]) => [ts * 1000, price])
      };
      if (normalized.points.length >= 2) {
        mktState.cache.set(cacheKey, normalized);
        return normalized;
      }
    } catch (_) {}
  }

  // Check pre-loaded offline bundle (works on file:// and GitHub Pages, including 1D/5D fallback)
  if (window.MARKET_DATA && window.MARKET_DATA[sym]) {
    const json = window.MARKET_DATA[sym];
    const normalized = {
      symbol: json.symbol || sym,
      name: json.name || sym,
      intraday: false,
      points: (json.points || []).map(([ts, price]) => [ts * 1000, price])
    };
    mktState.cache.set(cacheKey, normalized);
    return normalized;
  }

  // Try static ingested JSON from ./data/
  try {
    const res = await fetch(`./data/${safeFilename(sym)}.json`);
    if (res.ok) {
      const json = await res.json();
      const normalized = {
        symbol: json.symbol || sym,
        name: json.name || sym,
        intraday: false,
        points: (json.points || []).map(([ts, price]) => [ts * 1000, price])
      };
      mktState.cache.set(cacheKey, normalized);
      return normalized;
    }
  } catch (_) {}

  // Live ingest via Python server.py (dumps to ./data/ and returns series)
  const interval = range === "1d" ? "5m" : range === "5d" ? "15m" : "1d";
  const res = await apiFetch(`/api/ingest?symbol=${encodeURIComponent(sym)}&range=${isIntraday ? range : "max"}&interval=${interval}`);
  const json = await res.json();
  const normalized = {
    symbol: json.symbol || sym,
    name: json.name || sym,
    intraday: isIntraday,
    points: (json.points || []).map(([ts, price]) => [ts * 1000, price])
  };
  mktState.cache.set(cacheKey, normalized);
  return normalized;
}

async function loadMarketData() {
  const sym = mktState.symbol;
  const range = mktState.range;
  const customYears = parseFloat(document.getElementById("mkt-years-val").value) || 20;
  const fromVal = document.getElementById("mkt-from").value;
  const toVal = document.getElementById("mkt-to").value;

  if (range === "custom" && (!fromVal || !toVal)) {
    setMktStatus("Select both From and To dates", "err");
    return;
  }

  setMktStatus(`Loading ${sym} (${range.toUpperCase()})...`);
  try {
    const raw = await fetchRawSeries(sym, range);
    const useRawDirectly = raw.intraday && (range === "1d" || range === "5d");
    const sliced = useRawDirectly ? raw.points : sliceBySpan(raw.points, range, customYears, fromVal, toVal);
    if (sliced.length < 2) throw new Error("Insufficient data points for selected span");

    mktState.name = raw.name;
    mktState.series = {
      symbol: raw.symbol,
      name: raw.name,
      intraday: raw.intraday,
      points: sliced.map(([ts, price]) => ({ ts, price }))
    };
    setMktStatus(`Loaded ${raw.name} (${sym}) • ${sliced.length} pts`, "ok");
    calculate();
  } catch (err) {
    setMktStatus(err.message, "err");
  }
}

let searchDebounce = null;
document.getElementById("mkt-search").addEventListener("input", () => {
  clearTimeout(searchDebounce);
  const q = document.getElementById("mkt-search").value.trim();
  if (q.length < 2) {
    document.getElementById("mkt-results").classList.add("hidden");
    return;
  }
  searchDebounce = setTimeout(() => searchTickers(true), 300);
});

document.getElementById("mkt-search-btn").addEventListener("click", () => searchTickers(false));
document.getElementById("mkt-search").addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    const val = e.target.value.trim().toUpperCase();
    if (/^[A-Z0-9^.\-=]{1,12}$/.test(val) && !val.includes(" ")) {
      mktState.symbol = val;
      mktState.name = val;
      document.getElementById("mkt-results").classList.add("hidden");
      loadMarketData();
    } else {
      searchTickers();
    }
  }
});

document.getElementById("mkt-results").addEventListener("click", (e) => {
  const item = e.target.closest(".dropdown-item");
  if (!item || !item.dataset.sym) return;
  mktState.symbol = item.dataset.sym;
  mktState.name = item.dataset.name || item.dataset.sym;
  document.getElementById("mkt-search").value = mktState.symbol;
  document.getElementById("mkt-results").classList.add("hidden");
  document.querySelectorAll("#mkt-chips .chip").forEach((c) => c.classList.toggle("active", c.dataset.sym === mktState.symbol));
  loadMarketData();
});

document.addEventListener("click", (e) => {
  if (!e.target.closest(".search-box")) {
    document.getElementById("mkt-results").classList.add("hidden");
  }
});

document.querySelectorAll("#mkt-chips .chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    document.querySelectorAll("#mkt-chips .chip").forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    mktState.symbol = chip.dataset.sym;
    mktState.name = chip.textContent;
    document.getElementById("mkt-search").value = mktState.symbol;
    loadMarketData();
  });
});

document.querySelectorAll("#mkt-spans .span-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#mkt-spans .span-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    mktState.range = btn.dataset.range;
    const customDatesBox = document.getElementById("mkt-custom-dates");
    const customYearsBox = document.getElementById("mkt-custom-years");
    customYearsBox.classList.toggle("hidden", mktState.range !== "years");
    if (mktState.range === "custom") {
      customDatesBox.classList.remove("hidden");
      const toInput = document.getElementById("mkt-to");
      const fromInput = document.getElementById("mkt-from");
      if (!toInput.value) toInput.value = new Date().toISOString().slice(0, 10);
      if (!fromInput.value) {
        const d = new Date();
        d.setFullYear(d.getFullYear() - 1);
        fromInput.value = d.toISOString().slice(0, 10);
      }
    } else {
      customDatesBox.classList.add("hidden");
    }
    loadMarketData();
  });
});

document.getElementById("mkt-years-val").addEventListener("input", loadMarketData);

document.getElementById("mkt-from").addEventListener("change", loadMarketData);
document.getElementById("mkt-to").addEventListener("change", loadMarketData);

document.querySelectorAll("#mkt-mode-pills .span-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#mkt-mode-pills .span-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    mktState.mode = btn.dataset.mode;
    const isSip = mktState.mode === "sip";
    document.getElementById("mkt-sip-fields").classList.toggle("hidden", !isSip);
    document.getElementById("mkt-principal-label").textContent = isSip ? "Initial Lump Sum" : "Principal Amount";
    calculate();
  });
});

["mkt-principal", "mkt-sip-amt", "mkt-sip-freq"].forEach((id) => {
  document.getElementById(id).addEventListener("input", calculate);
  document.getElementById(id).addEventListener("change", calculate);
});

function computeLumpSum() {
  const p = Math.max(0, parseFloat(document.getElementById("ls-principal").value) || 0);
  const r = Math.max(0, parseFloat(document.getElementById("ls-rate").value) || 0) / 100;
  const t = Math.min(100, Math.max(1, parseInt(document.getElementById("ls-years").value, 10) || 1));
  const n = parseInt(document.getElementById("ls-freq").value, 10) || 1;

  const rows = [];
  for (let y = 0; y <= t; y++) {
    rows.push({ year: y, invested: p, total: p * Math.pow(1 + r / n, n * y) });
  }
  return rows;
}

function computeSIP() {
  let sipAmount = Math.max(0, parseFloat(document.getElementById("sip-monthly").value) || 0);
  const initial = Math.max(0, parseFloat(document.getElementById("sip-initial").value) || 0);
  const annualRate = Math.max(0, parseFloat(document.getElementById("sip-rate").value) || 0) / 100;
  const years = Math.min(100, Math.max(1, parseInt(document.getElementById("sip-years").value, 10) || 1));
  const stepUp = Math.max(0, parseFloat(document.getElementById("sip-stepup").value) || 0) / 100;
  const sipPerYear = parseInt(document.getElementById("sip-interval").value, 10) || 12;
  const compFreq = parseInt(document.getElementById("sip-freq").value, 10) || 12;

  const stepMonths = 12 / sipPerYear;
  const monthlyRate = Math.pow(1 + annualRate / compFreq, compFreq / 12) - 1;
  let balance = initial;
  let invested = initial;
  const rows = [{ year: 0, invested, total: balance }];

  for (let y = 1; y <= years; y++) {
    for (let m = 0; m < 12; m++) {
      if (m % stepMonths === 0) {
        balance += sipAmount;
        invested += sipAmount;
      }
      balance *= 1 + monthlyRate;
    }
    rows.push({ year: y, invested, total: balance });
    sipAmount *= 1 + stepUp;
  }
  return rows;
}

function formatMktLabel(ts, intraday) {
  const d = new Date(ts);
  if (intraday) {
    return d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  }
  return d.toISOString().slice(0, 10);
}

function downsampleRows(rows, maxPts = 320) {
  if (rows.length <= maxPts) return rows;
  const step = (rows.length - 1) / (maxPts - 1);
  const out = [];
  for (let i = 0; i < maxPts - 1; i++) out.push(rows[Math.round(i * step)]);
  out.push(rows[rows.length - 1]);
  return out;
}

function computeMarket() {
  const series = mktState.series;
  if (!series || series.points.length < 2) return null;

  const pts = series.points;
  const initial = Math.max(0, parseFloat(document.getElementById("mkt-principal").value) || 0);
  const isSip = mktState.mode === "sip";
  const sipAmt = isSip ? Math.max(0, parseFloat(document.getElementById("mkt-sip-amt").value) || 0) : 0;
  const sipFreq = document.getElementById("mkt-sip-freq").value;

  let balance = initial;
  let invested = initial;
  let peak = balance;
  let maxDrawdown = 0;
  let bestDay = -Infinity;
  let worstDay = Infinity;

  const firstDate = new Date(pts[0].ts);
  let lastKey = `${firstDate.getFullYear()}-${firstDate.getMonth()}`;
  let lastQ = `${firstDate.getFullYear()}-${Math.floor(firstDate.getMonth() / 3)}`;
  let lastY = `${firstDate.getFullYear()}`;

  const rows = [{ ts: pts[0].ts, label: formatMktLabel(pts[0].ts, series.intraday), invested, total: balance }];

  for (let i = 1; i < pts.length; i++) {
    const dailyRet = (pts[i].price - pts[i - 1].price) / pts[i - 1].price;
    if (dailyRet > bestDay) bestDay = dailyRet;
    if (dailyRet < worstDay) worstDay = dailyRet;

    if (isSip && sipAmt > 0) {
      const d = new Date(pts[i].ts);
      let contribute = false;
      if (sipFreq === "daily") contribute = true;
      else if (sipFreq === "monthly") {
        const k = `${d.getFullYear()}-${d.getMonth()}`;
        if (k !== lastKey) { contribute = true; lastKey = k; }
      } else if (sipFreq === "quarterly") {
        const q = `${d.getFullYear()}-${Math.floor(d.getMonth() / 3)}`;
        if (q !== lastQ) { contribute = true; lastQ = q; }
      } else if (sipFreq === "yearly") {
        const y = `${d.getFullYear()}`;
        if (y !== lastY) { contribute = true; lastY = y; }
      }
      if (contribute) {
        balance += sipAmt;
        invested += sipAmt;
      }
    }

    balance *= 1 + dailyRet;
    if (balance > peak) peak = balance;
    if (peak > 0) {
      const dd = (peak - balance) / peak;
      if (dd > maxDrawdown) maxDrawdown = dd;
    }

    rows.push({ ts: pts[i].ts, label: formatMktLabel(pts[i].ts, series.intraday), invested, total: balance });
  }

  const spanYears = Math.max(1 / 365, (pts[pts.length - 1].ts - pts[0].ts) / (365.25 * 86400 * 1000));
  const totalRatio = invested > 0 ? balance / invested : 1;
  const cagr = spanYears >= 0.05 && totalRatio > 0 ? Math.pow(totalRatio, 1 / spanYears) - 1 : totalRatio - 1;

  return { rows, maxDrawdown, bestDay, worstDay, cagr, pointCount: pts.length };
}

function calculate() {
  if (state.tab === "market") {
    const res = computeMarket();
    if (!res) return;
    const { rows, maxDrawdown, bestDay, worstDay, cagr, pointCount } = res;
    const last = rows[rows.length - 1];
    const returns = last.total - last.invested;
    const gainPct = last.invested > 0 ? (returns / last.invested) * 100 : 0;
    const mult = last.invested > 0 ? last.total / last.invested : 0;

    document.getElementById("stat-invested").textContent = fmt(last.invested);
    document.getElementById("stat-invested-sub").textContent =
      mktState.mode === "lumpsum" ? "One-time principal" : "Total contributions";
    document.getElementById("stat-returns").textContent = fmt(returns);
    document.getElementById("stat-gain").textContent = `${gainPct >= 0 ? "+" : ""}${gainPct.toFixed(2)}% net return`;
    document.getElementById("stat-total").textContent = fmt(last.total);
    document.getElementById("stat-mult").textContent = `${mult.toFixed(2)}x wealth`;

    document.getElementById("mkt-metrics").innerHTML = `
      <span>Ticker: <strong>${mktState.symbol}</strong></span>
      <span>Ann. Growth (CAGR): <strong>${(cagr * 100).toFixed(2)}%</strong></span>
      <span>Max Drawdown: <strong>-${(maxDrawdown * 100).toFixed(2)}%</strong></span>
      <span>Best Step: <strong>+${(bestDay * 100).toFixed(2)}%</strong></span>
      <span>Worst Step: <strong>${(worstDay * 100).toFixed(2)}%</strong></span>
      <span>Points: <strong>${pointCount}</strong></span>
    `;

    const sampled = downsampleRows(rows);
    chart.data.labels = sampled.map((r) => r.label);
    chart.data.datasets[0].data = sampled.map((r) => r.total);
    chart.data.datasets[1].data = sampled.map((r) => r.invested);
    chart.update();

    document.getElementById("table-body").innerHTML = downsampleRows(rows, 60)
      .map(
        (r) => `
        <tr>
          <td>${r.label}</td>
          <td>${fmt(r.invested)}</td>
          <td>${fmt(r.total - r.invested)}</td>
          <td><strong>${fmt(r.total)}</strong></td>
        </tr>`
      )
      .join("");
    return;
  }

  const rows = state.tab === "lumpsum" ? computeLumpSum() : computeSIP();
  const last = rows[rows.length - 1];
  const returns = last.total - last.invested;
  const gainPct = last.invested > 0 ? (returns / last.invested) * 100 : 0;
  const mult = last.invested > 0 ? last.total / last.invested : 0;

  document.getElementById("stat-invested").textContent = fmt(last.invested);
  document.getElementById("stat-invested-sub").textContent =
    state.tab === "lumpsum" ? "One-time principal" : "Total contributions";
  document.getElementById("stat-returns").textContent = fmt(returns);
  document.getElementById("stat-gain").textContent = `+${gainPct.toFixed(1)}% total gain`;
  document.getElementById("stat-total").textContent = fmt(last.total);
  document.getElementById("stat-mult").textContent = `${mult.toFixed(2)}x wealth`;

  chart.data.labels = rows.map((r) => `Yr ${r.year}`);
  chart.data.datasets[0].data = rows.map((r) => r.total);
  chart.data.datasets[1].data = rows.map((r) => r.invested);
  chart.update();

  document.getElementById("table-body").innerHTML = rows
    .slice(1)
    .map(
      (r) => `
      <tr>
        <td>Year ${r.year}</td>
        <td>${fmt(r.invested)}</td>
        <td>${fmt(r.total - r.invested)}</td>
        <td><strong>${fmt(r.total)}</strong></td>
      </tr>`
    )
    .join("");
}

calculate();
