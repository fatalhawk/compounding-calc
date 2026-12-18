#!/usr/bin/env python3
"""Market data ingester using yfinance.

Fetches historical adjusted-close prices via yfinance and writes:
- ./data/<SYMBOL>.json (per-ticker JSON for HTTP/GitHub Pages)
- ./data/index.json (catalog of ingested symbols)
- ./data/bundle.js (offline/file:// JS bundle for index.html)
"""

from __future__ import annotations

import argparse
import json
import re
from datetime import datetime, timezone
from pathlib import Path

import yfinance as yf

DATA_DIR = Path(__file__).resolve().parent / "data"
INDEX_FILE = DATA_DIR / "index.json"
BUNDLE_FILE = DATA_DIR / "bundle.js"

DEFAULT_SYMBOLS = [
    "^GSPC",
    "^IXIC",
    "^NSEI",
    "SPY",
    "AAPL",
    "MSFT",
    "NVDA",
    "GOOGL",
]


def safe_filename(symbol: str) -> str:
    return re.sub(r"[^A-Za-z0-9._-]", "", symbol) or "TICKER"


def search_symbols(query: str, limit: int = 8) -> list[dict]:
    search = yf.Search(query, max_results=limit)
    results = []
    for item in search.quotes or []:
        sym = item.get("symbol")
        if not sym:
            continue
        results.append(
            {
                "symbol": sym,
                "name": item.get("shortname") or item.get("longname") or sym,
                "exchange": item.get("exchDisp") or item.get("quoteType") or "",
            }
        )
    return results


def fetch_history(symbol: str, range_str: str = "max", interval: str = "1d") -> dict:
    ticker = yf.Ticker(symbol)
    fetch_period = "5d" if (range_str == "1d" and interval != "1d") else range_str
    df = ticker.history(period=fetch_period, interval=interval, auto_adjust=True)
    if df is None or df.empty:
        raise ValueError(f"No chart data for {symbol}")

    close_col = "Close" if "Close" in df.columns else df.columns[0]
    series = df[close_col].dropna()

    if range_str == "1d" and interval != "1d" and not series.empty:
        last_date = series.index[-1].date()
        day_series = series[series.index.date == last_date]
        if len(day_series) >= 2:
            series = day_series

    points: list[list[float | int]] = []
    for idx, price in series.items():
        val = float(price)
        if val > 0:
            ts = int(idx.timestamp())
            points.append([ts, round(val, 4)])

    if len(points) < 2:
        raise ValueError(f"Insufficient price points for {symbol}")

    name = symbol
    currency = "USD"
    try:
        meta = ticker.get_history_metadata() or {}
        currency = meta.get("currency") or currency
        name = meta.get("shortName") or meta.get("longName") or name
    except Exception:
        pass
    if name == symbol:
        try:
            full_info = ticker.info or {}
            name = full_info.get("shortName") or full_info.get("longName") or symbol
            currency = full_info.get("currency") or currency
        except Exception:
            pass

    return {
        "symbol": symbol,
        "name": name,
        "currency": currency,
        "interval": interval,
        "updatedAt": datetime.now(timezone.utc).isoformat(),
        "points": points,
    }


def load_index() -> list[dict]:
    if not INDEX_FILE.exists():
        return []
    try:
        return json.loads(INDEX_FILE.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return []


def rebuild_bundle(entries: list[dict]) -> None:
    series_map: dict[str, dict] = {}
    for entry in entries:
        fpath = DATA_DIR / entry["file"]
        if fpath.exists():
            series_map[entry["symbol"]] = json.loads(fpath.read_text(encoding="utf-8"))
    js = (
        f"window.MARKET_INDEX={json.dumps(entries, separators=(',', ':'))};\n"
        f"window.MARKET_DATA={json.dumps(series_map, separators=(',', ':'))};\n"
    )
    BUNDLE_FILE.write_text(js, encoding="utf-8")


def save_index(entries: list[dict]) -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    entries.sort(key=lambda x: x["symbol"])
    INDEX_FILE.write_text(json.dumps(entries, indent=2), encoding="utf-8")
    rebuild_bundle(entries)


def ingest_symbol(symbol: str, range_str: str = "max", interval: str = "1d") -> dict:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    payload = fetch_history(symbol, range_str=range_str, interval=interval)
    fname = f"{safe_filename(symbol)}.json"
    (DATA_DIR / fname).write_text(json.dumps(payload, separators=(",", ":")), encoding="utf-8")

    pts = payload["points"]
    entry = {
        "symbol": symbol,
        "name": payload["name"],
        "currency": payload["currency"],
        "file": fname,
        "points": len(pts),
        "start": datetime.fromtimestamp(pts[0][0], tz=timezone.utc).strftime("%Y-%m-%d"),
        "end": datetime.fromtimestamp(pts[-1][0], tz=timezone.utc).strftime("%Y-%m-%d"),
        "updatedAt": payload["updatedAt"],
    }

    entries = [e for e in load_index() if e["symbol"] != symbol]
    entries.append(entry)
    save_index(entries)
    return entry


def main() -> None:
    parser = argparse.ArgumentParser(description="Ingest market history via yfinance into ./data/")
    parser.add_argument("symbols", nargs="*", help="Ticker symbols (default: S&P 500 + popular stocks)")
    parser.add_argument("--range", default="max", help="yfinance period (default: max)")
    parser.add_argument("--interval", default="1d", help="yfinance interval (default: 1d)")
    parser.add_argument("--clean", action="store_true", help="Remove existing ./data/ before ingesting")
    args = parser.parse_args()

    if args.clean and DATA_DIR.exists():
        for f in DATA_DIR.iterdir():
            if f.is_file():
                f.unlink()

    symbols = args.symbols or DEFAULT_SYMBOLS
    for sym in symbols:
        try:
            entry = ingest_symbol(sym, range_str=args.range, interval=args.interval)
            print(f"[OK] {entry['symbol']} ({entry['name']}): {entry['points']} pts ({entry['start']} -> {entry['end']})")
        except Exception as exc:
            print(f"[ERR] {sym}: {exc}")


if __name__ == "__main__":
    main()
