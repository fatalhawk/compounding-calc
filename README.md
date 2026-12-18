# Compounding & SIP Calculator

**Live Page:** https://fatalhawk.github.io/compounding-calc/

An interactive compounding calculator and historical market backtester built with vanilla HTML/CSS/JS, Chart.js, and Python (`yfinance`).

## Features

- **Lump Sum:** Compounding returns with configurable principal, rate, duration, and compounding frequency (Annually, Semi-Annually, Quarterly, Monthly, Daily).
- **SIP:** Flexible investment intervals (Monthly, Quarterly / 3M, Semi-Annually / 6M, Yearly), optional initial lump sum, annual step-up %, and independent compounding frequency.
- **Market Backtest:** Simulates daily net-change compounding on historical adjusted-close prices for `^GSPC` (S&P 500), `^IXIC`, `^NSEI`, `SPY`, `AAPL`, `MSFT`, `NVDA`, `GOOGL`.
  - Supports **Lump Sum** and **SIP + Compounding** (`Daily`, `Monthly`, `Quarterly`, `Yearly`).
  - Spans from `1D`, `5D`, `1M`, `6M`, `1Y`, `5Y`, `10Y`, `20Y`, `30Y`, `MAX`, custom years, or custom date ranges.
  - Displays CAGR, Max Drawdown, Best/Worst step, and a year-by-year / period breakdown table.

## Run Locally (for Live Search & Intraday Data)

The hosted GitHub Pages site uses pre-ingested daily data refreshed every weekday by GitHub Actions. To search any ticker live via `yfinance` and fetch `1D`/`5D` intraday intervals, run the local Python server:

```bash
uv sync
uv run ingest.py --clean   # optional: pre-populate ./data/ for offline/static use
uv run server.py           # serves http://127.0.0.1:8000 with /api/search & /api/ingest
```

Then open http://127.0.0.1:8000 in your browser.
