
#!/data/data/com.termux/files/usr/bin/bash
set -e

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROXY_DIR="$ROOT_DIR/proxy"
WEB_PORT="${WEB_PORT:-5500}"
PROXY_PORT="${PROXY_PORT:-3000}"

if [ -d "$PROXY_DIR" ]; then
  if [ ! -d "$PROXY_DIR/node_modules" ]; then
    (cd "$PROXY_DIR" && npm install --omit=dev)
  fi
  PORT="$PROXY_PORT" node "$PROXY_DIR/server.js" &
  PROXY_PID=$!
else
  PROXY_PID=""
fi

cleanup() {
  [ -n "$PROXY_PID" ] && kill "$PROXY_PID" 2>/dev/null || true
  [ -n "${WEB_PID:-}" ] && kill "$WEB_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

python -m http.server "$WEB_PORT" --bind 127.0.0.1 --directory "$ROOT_DIR" &
WEB_PID=$!

echo "Abre: http://127.0.0.1:${WEB_PORT}/index.html"
wait
EOF
chmod +x start-bluestream.sh
./start-bluestream.sh
