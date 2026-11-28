const http = require("http");

const PORT = process.env.PORT || 8787;
const TOKEN = process.env.RADAR_TOKEN || "";

let latest = {
  map: "-",
  time: 0,
  uid: 0,
  local_p: null,
  yaw: 0,
  players: [],
  bomb: null,
};
let lastUpdateAt = 0;
const clients = new Set();

function broadcast() {
  const payload = `data: ${JSON.stringify({ state: latest, updatedAt: lastUpdateAt })}\n\n`;
  for (const res of clients) {
    res.write(payload);
  }
}

const HTML_PAGE = `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>CS2 Web Radar</title>
  <style>
    * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
    body { margin: 0; background: #0f1116; color: #e6e9ef; display: flex; flex-direction: column; align-items: center; min-height: 100vh; padding: 16px; gap: 12px; }
    .bar { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; background: #171a22; border: 1px solid #282d3b; border-radius: 10px; padding: 10px 16px; width: 100%; max-width: 820px; font-size: 14px; }
    .tag { padding: 3px 8px; border-radius: 6px; background: #222734; color: #9ad1ff; font-weight: 600; }
    .ok { color: #6ef7a7; }
    .stale { color: #ffbe55; }
    canvas { background: #131720; border: 1px solid #282d3b; border-radius: 12px; max-width: 100%; }
  </style>
</head>
<body>
  <div class="bar">
    <span>Карта: <strong id="map">-</strong></span>
    <span>Игроков: <strong id="pcount">0</strong></span>
    <span>Обновление: <strong id="age" class="stale">нет данных</strong></span>
    <span class="tag" id="conn">SSE: подключение...</span>
  </div>
  <canvas id="radar" width="760" height="760"></canvas>
  <script>
    const canvas = document.getElementById("radar");
    const ctx = canvas.getContext("2d");
    const mapEl = document.getElementById("map");
    const pcountEl = document.getElementById("pcount");
    const ageEl = document.getElementById("age");
    const connEl = document.getElementById("conn");

    let current = { map: "-", players: [], bomb: null, local_p: null, yaw: 0 };
    let lastTs = 0;

    function computeBounds(data) {
      const pts = [];
      for (const p of (data.players || [])) {
        if (Array.isArray(p.pos) && p.pos.length >= 2) pts.push([p.pos[0], p.pos[1]]);
      }
      if (Array.isArray(data.bomb) && data.bomb.length >= 2) pts.push([data.bomb[0], data.bomb[1]]);
      if (!pts.length) return { minX: -2000, maxX: 2000, minY: -2000, maxY: 2000 };

      let minX = pts[0][0], maxX = pts[0][0], minY = pts[0][1], maxY = pts[0][1];
      for (const [x, y] of pts) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
      const pad = 400;
      const span = Math.max(800, maxX - minX + pad * 2, maxY - minY + pad * 2);
      const cx = (minX + maxX) / 2;
      const cy = (minY + maxY) / 2;
      return { minX: cx - span / 2, maxX: cx + span / 2, minY: cy - span / 2, maxY: cy + span / 2 };
    }

    function toCanvas(x, y, b) {
      const pad = 36;
      const w = canvas.width - pad * 2;
      const h = canvas.height - pad * 2;
      const u = (x - b.minX) / (b.maxX - b.minX);
      const v = (y - b.minY) / (b.maxY - b.minY);
      return [pad + u * w, canvas.height - pad - v * h];
    }

    function render() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Сетка
      ctx.strokeStyle = "#1e2432";
      ctx.lineWidth = 1;
      for (let i = 0; i <= 8; i++) {
        const g = (canvas.width / 8) * i;
        ctx.beginPath(); ctx.moveTo(g, 0); ctx.lineTo(g, canvas.height); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, g); ctx.lineTo(canvas.width, g); ctx.stroke();
      }

      const b = computeBounds(current);
      const players = current.players || [];

      mapEl.textContent = current.map || "-";
      pcountEl.textContent = String(players.length);

      for (const p of players) {
        if (!Array.isArray(p.pos) || p.pos.length < 2) continue;
        const [cx, cy] = toCanvas(p.pos[0], p.pos[1], b);
        const rad = (-((p.yaw || 0) * Math.PI)) / 180;

        // Луч взгляда
        ctx.strokeStyle = p.enemy ? "rgba(255, 92, 92, 0.55)" : "rgba(110, 210, 255, 0.55)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(rad) * 26, cy + Math.sin(rad) * 26);
        ctx.stroke();

        // Точка игрока
        ctx.fillStyle = p.self ? "#6ef7a7" : (p.enemy ? "#ff5c5c" : "#5ab4ff");
        ctx.beginPath();
        ctx.arc(cx, cy, p.self ? 7 : 6, 0, Math.PI * 2);
        ctx.fill();

        // Подпись
        ctx.fillStyle = "#e6e9ef";
        ctx.font = "12px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(\`\${p.name || "Player"} (\${p.hp ?? 0})\`, cx, cy - 12);
      }

      if (Array.isArray(current.bomb) && current.bomb.length >= 2) {
        const [bx, by] = toCanvas(current.bomb[0], current.bomb[1], b);
        ctx.fillStyle = "#ffbe3b";
        ctx.beginPath();
        ctx.arc(bx, by, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffbe3b";
        ctx.font = "bold 12px system-ui, sans-serif";
        ctx.fillText("C4", bx, by - 10);
      }
    }

    setInterval(() => {
      if (!lastTs) {
        ageEl.textContent = "нет данных";
        ageEl.className = "stale";
        return;
      }
      const sec = ((Date.now() - lastTs) / 1000).toFixed(1);
      ageEl.textContent = sec + " сек. назад";
      ageEl.className = (Date.now() - lastTs) < 2000 ? "ok" : "stale";
    }, 200);

    const es = new EventSource("/events");
    es.onopen = () => { connEl.textContent = "SSE: онлайн"; };
    es.onerror = () => { connEl.textContent = "SSE: переподключение..."; };
    es.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.state) current = msg.state;
        if (msg.updatedAt) lastTs = msg.updatedAt;
        render();
      } catch (_) {}
    };

    render();
  </script>
</body>
</html>`;

const server = http.createServer((req, res) => {
  if (req.method === "GET" && req.url === "/") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(HTML_PAGE);
    return;
  }

  if (req.method === "GET" && req.url === "/events") {
    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
      "Access-Control-Allow-Origin": "*",
    });
    res.write(`data: ${JSON.stringify({ state: latest, updatedAt: lastUpdateAt })}\n\n`);
    clients.add(res);
    req.on("close", () => clients.delete(res));
    return;
  }

  if (req.method === "POST" && req.url === "/radar") {
    if (TOKEN) {
      const hdrTok = req.headers["x-radar-token"] || "";
      const auth = req.headers["authorization"] || "";
      if (hdrTok !== TOKEN && auth !== `Bearer ${TOKEN}`) {
        res.writeHead(401, { "Content-Type": "application/json" });
        res.end('{"error":"unauthorized"}');
        return;
      }
    }

    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 256 * 1024) req.destroy();
    });
    req.on("end", () => {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          latest = {
            map: typeof parsed.map === "string" ? parsed.map : latest.map,
            time: typeof parsed.time === "number" ? parsed.time : latest.time,
            uid: parsed.uid ?? latest.uid,
            local_p: Array.isArray(parsed.local_p) ? parsed.local_p : latest.local_p,
            yaw: typeof parsed.yaw === "number" ? parsed.yaw : latest.yaw,
            players: Array.isArray(parsed.players) ? parsed.players : latest.players,
            bomb: Array.isArray(parsed.bomb) ? parsed.bomb : (parsed.bomb === null ? null : latest.bomb),
          };
          lastUpdateAt = Date.now();
          broadcast();
        }
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end('{"ok":true}');
      } catch (_) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end('{"error":"bad_json"}');
      }
    });
    return;
  }

  res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("Not found");
});

server.listen(PORT, () => {
  console.log("CS2 Web Radar server listening on port", PORT);
});
