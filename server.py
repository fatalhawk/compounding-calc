#!/usr/bin/env python3
"""Local dev server with on-demand yfinance market data ingestion API."""

from __future__ import annotations

import argparse
import json
import urllib.parse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import ingest

ROOT = Path(__file__).resolve().parent


class AppHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def _send_cors_headers(self) -> None:
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "*")

    def _send_json(self, status: int, payload: object) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self._send_cors_headers()
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self._send_cors_headers()
        self.end_headers()

    def do_GET(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        params = urllib.parse.parse_qs(parsed.query)

        if parsed.path == "/api/health":
            return self._send_json(200, {"ok": True})

        if parsed.path == "/api/search":
            q = (params.get("q") or [""])[0].strip()
            if not q:
                return self._send_json(400, {"error": "Missing q parameter"})
            try:
                return self._send_json(200, {"quotes": ingest.search_symbols(q)})
            except Exception as exc:
                return self._send_json(502, {"error": str(exc)})

        if parsed.path == "/api/ingest":
            sym = (params.get("symbol") or [""])[0].strip().upper()
            rng = (params.get("range") or ["max"])[0].strip()
            interval = (params.get("interval") or ["1d"])[0].strip()
            if not sym:
                return self._send_json(400, {"error": "Missing symbol parameter"})
            try:
                data = ingest.fetch_history(
                    sym,
                    range_str=rng if rng in ("1d", "5d") else "max",
                    interval=interval if rng in ("1d", "5d") else "1d",
                )
                return self._send_json(200, data)
            except Exception as exc:
                return self._send_json(502, {"error": str(exc)})

        super().do_GET()


def main() -> None:
    parser = argparse.ArgumentParser(description="Serve Compounding & SIP Calculator")
    parser.add_argument("--port", type=int, default=8000)
    args = parser.parse_args()
    server = ThreadingHTTPServer(("127.0.0.1", args.port), AppHandler)
    print(f"Serving at http://127.0.0.1:{args.port}")
    server.serve_forever()


if __name__ == "__main__":
    main()
