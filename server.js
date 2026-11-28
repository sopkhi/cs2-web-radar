const http = require("http");

const PORT = process.env.PORT || 8787;
const TOKEN = process.env.RADAR_TOKEN || "";

// Approximate world XY bounding boxes for common competitive & Wingman/practice maps.
// You can tune or add any map here if coordinates sit outside these bounds.
const MAP_BOUNDS = {
  de_mirage:   { minX: -3200, maxX: 2200,  minY: -3400, maxY: 1800,  flipY: false },
  de_dust2:    { minX: -2400, maxX: 2200,  minY: -1200, maxY: 3400,  flipY: false },
  de_inferno:  { minX: -2000, maxX: 3000,  minY: -1000, maxY: 3800,  flipY: false },
  de_nuke:     { minX: -3400, maxX: 3400,  minY: -2800, maxY: 2800,  flipY: false },
  de_overpass: { minX: -4000, maxX: 1200,  minY: -3600, maxY: 1400,  flipY: false },
  de_ancient:  { minX: -2800, maxX: 2400,  minY: -2800, maxY: 2400,  flipY: false },
  de_anubis:   { minX: -2800, maxX: 2800,  minY: -3200, maxY: 2600,  flipY: false },
  de_vertigo:  { minX: -2600, maxX: 1800,  minY: -2600, maxY: 1800,  flipY: false },
  de_train:    { minX: -2600, maxX: 2600,  minY: -2600, maxY: 2600,  flipY: false },
  de_cache:    { minX: -2200, maxX: 3200,  minY: -2200, maxY: 3200,  flipY: false },
  cs_office:   { minX: -2200, maxX: 2200,  minY: -2000, maxY: 2400,  flipY: false },
  cs_italy:    { minX: -2600, maxX: 2600,  minY: -2600, maxY: 2600,  flipY: false },
};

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
  const payload = `data: ${JSON.stringify({ state: latest, updatedAt: lastUpdateAt, mapBounds: MAP_BOUNDS })}\n\n`;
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
    select, button { background: #222734; color: #e6e9ef; border: 1px solid #343b4f; border-radius: 6px; padding: 5px 10px; font-size: 13px; cursor: pointer; }
    button:hover { background: #2c3344; }
    .tag { padding: 3px 8px; border-radius: 6px; background: #222734; color: #9ad1ff; font-weight: 600; }
    .ok { color: #6ef7a7; }
    .stale { color: #ffbe55; }
    canvas { background: #131720; border: 1px solid #282d3b; border-radius: 12px; max-width: 100%; }
  </style>
</head>
<body>
  <div class="bar">
    <span>Карта: <strong id="map">-</strong></span>
    <label>Профиль карты:
      <select id="mapProfile">
        <option value="auto">Авто (по игре)</option>
        <option value="fit">Авто-масштаб по игрокам</option>
        <option value="de_mirage">de_mirage</option>
        <option value="de_dust2">de_dust2</option>
        <option value="de_inferno">de_inferno</option>
        <option value="de_nuke">de_nuke</option>
        <option value="de_overpass">de_overpass</option>
        <option value="de_ancient">de_ancient</option>
        <option value="de_anubis">de_anubis</option>
        <option value="de_vertigo">de_vertigo</option>
        <option value="de_train">de_train</option>
        <option value="de_cache">de_cache</option>
        <option value="cs_office">cs_office</option>
        <option value="cs_italy">cs_italy</option>
      </select>
    </label>
    <button id="flipBtn" type="button">Ось Y: норм.</button>
    <span>Игроков: <strong id="pcount">0</strong></span>
    <span>Обновление: <strong id="age" class="stale">нет данных</strong></span>
    <span class="tag" id="conn">SSE: подключение...</span>
  </div>
  <canvas id="radar" width="760" height="760"></canvas>
  <script>
    const canvas = document.getElementById("radar");
    const ctx = canvas.getContext("2d");
    const mapEl = document.getElementById("map");
    const profileEl = document.getElementById("mapProfile");
    const flipBtn = document.getElementById("flipBtn");
    const pcountEl = document.getElementById("pcount");
    const ageEl = document.getElementById("age");
    const connEl = document.getElementById("conn");

    let mapBounds = ${JSON.stringify(MAP_BOUNDS)};
    let current = { map: "-", players: [], bomb: null, local_p: null, yaw: 0 };
    let lastTs = 0;
    let manualFlipY = null;

    flipBtn.addEventListener("click", () => {
      const curFlip = manualFlipY !== null ? manualFlipY : getActiveFlipY();
      manualFlipY = !curFlip;
      flipBtn.textContent = manualFlipY ? "Ось Y: инверт." : "Ось Y: норм.";
      render();
    });

    profileEl.addEventListener("change", () => {
      manualFlipY = null;
      flipBtn.textContent = getActiveFlipY() ? "Ось Y: инверт." : "Ось Y: норм.";
      render();
    });

    function normalizeMapName(name) {
      if (!name || typeof name !== "string") return "";
      return name.toLowerCase().replace(/^maps\//, "").replace(/\.(vpk|bsp)$/, "");
    }

    function getActiveBoundsObj() {
      const sel = profileEl.value;
      const gameMap = normalizeMapName(current.map);
      if (sel === "fit") return null;
      if (sel !== "auto" && mapBounds[sel]) return mapBounds[sel];
      if (gameMap && mapBounds[gameMap]) return mapBounds[gameMap];
      return null;
    }

    function getActiveFlipY() {
      if (manualFlipY !== null) return manualFlipY;
      const bObj = getActiveBoundsObj();
      return Boolean(bObj && bObj.flipY);
    }

    function computeSquareBounds(data) {
      const bObj = getActiveBoundsObj();
      if (bObj) {
        const span = Math.max(bObj.maxX - bObj.minX, bObj.maxY - bObj.minY);
        const cx = (bObj.minX + bObj.maxX) / 2;
        const cy = (bObj.minY + bObj.maxY) / 2;
        return {
          minX: cx - span / 2,
          maxX: cx + span / 2,
          minY: cy - span / 2,
          maxY: cy + span / 2,
        };
      }

      const pts = [];
      for (const p of (data.players || [])) {
        if (Array.isArray(p.pos) && p.pos.length >= 2) pts.push([p.pos[0], p.pos[1]]);
      }
      if (Array.isArray(data.bomb) && data.bomb.length >= 2) pts.push([data.bomb[0], data.bomb[1]]);
      if (!pts.length) return { minX: -2500, maxX: 2500, minY: -2500, maxY: 2500 };

      let minX = pts[0][0], maxX = pts[0][0], minY = pts[0][1], maxY = pts[0][1];
      for (const [x, y] of pts) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
      const pad = 500;
      const span = Math.max(1000, maxX - minX + pad * 2, maxY - minY + pad * 2);
      const cx = (minX + maxX) / 2;
      const cy = (minY + maxY) / 2;
      return { minX: cx - span / 2, maxX: cx + span / 2, minY: cy - span / 2, maxY: cy + span / 2 };
    }

    function toCanvas(x, y, b, flipY) {
      const pad = 36;
      const w = canvas.width - pad * 2;
      const h = canvas.height - pad * 2;
      const u = (x - b.minX) / (b.maxX - b.minX);
      const v = (y - b.minY) / (b.maxY - b.minY);
      const py = flipY ? (pad + v * h) : (canvas.height - pad - v * h);
      return [pad + u * w, py];
    }

    function render() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const gameMap = normalizeMapName(current.map);
      const matched = Boolean(gameMap && mapBounds[gameMap]);
      mapEl.textContent = (gameMap || "-") + (matched ? "" : (gameMap ? " (авто-рамка)" : ""));

      const flipY = getActiveFlipY();
      if (manualFlipY === null) {
        flipBtn.textContent = flipY ? "Ось Y: инверт." : "Ось Y: норм.";
      }

      // Сетка координат
      ctx.strokeStyle = "#1e2432";
      ctx.lineWidth = 1;
      for (let i = 0; i <= 8; i++) {
        const g = (canvas.width / 8) * i;
        ctx.beginPath(); ctx.moveTo(g, 0); ctx.lineTo(g, canvas.height); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, g); ctx.lineTo(canvas.width, g); ctx.stroke();
      }

      // Центральные оси
      ctx.strokeStyle = "#2b3448";
      ctx.beginPath();
      ctx.moveTo(canvas.width / 2, 0); ctx.lineTo(canvas.width / 2, canvas.height);
      ctx.moveTo(0, canvas.height / 2); ctx.lineTo(canvas.width, canvas.height / 2);
      ctx.stroke();

      const b = computeSquareBounds(current);
      const players = current.players || [];
      pcountEl.textContent = String(players.length);

      for (const p of players) {
        if (!Array.isArray(p.pos) || p.pos.length < 2) continue;
        const [cx, cy] = toCanvas(p.pos[0], p.pos[1], b, flipY);
        const rad = (-((p.yaw || 0) * Math.PI)) / 180;

        ctx.strokeStyle = p.enemy ? "rgba(255, 92, 92, 0.65)" : "rgba(110, 210, 255, 0.65)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(rad) * 26, cy + Math.sin(rad) * 26);
        ctx.stroke();

        ctx.fillStyle = p.self ? "#6ef7a7" : (p.enemy ? "#ff5c5c" : "#5ab4ff");
        ctx.beginPath();
        ctx.arc(cx, cy, p.self ? 7 : 6, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#e6e9ef";
        ctx.font = "12px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(\`\${p.name || "Player"} (\${p.hp ?? 0})\`, cx, cy - 12);
      }

      if (Array.isArray(current.bomb) && current.bomb.length >= 2) {
        const [bx, by] = toCanvas(current.bomb[0], current.bomb[1], b, flipY);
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
        if (msg.mapBounds) mapBounds = msg.mapBounds;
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
    res.write(`data: ${JSON.stringify({ state: latest, updatedAt: lastUpdateAt, mapBounds: MAP_BOUNDS })}\n\n`);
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
