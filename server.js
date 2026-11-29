const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");

const PORT = Number(process.env.PORT) || 8787;
const TOKEN = (process.env.RADAR_TOKEN || "").trim();
const MAPS_DIR = path.join(__dirname, "maps");

const MAP_BOUNDS = {
  de_mirage:   { minX: -3230, maxX: 1890, minY: -3407, maxY: 1713, flipY: false },
  de_dust2:    { minX: -2476, maxX: 2030, minY: -1267, maxY: 3239, flipY: false },
  de_inferno:  { minX: -2087, maxX: 2931, minY: -1148, maxY: 3870, flipY: false },
  de_nuke:     { minX: -3453, maxX: 3715, minY: -4281, maxY: 2887, flipY: false },
  de_overpass: { minX: -4831, maxX: 494,  minY: -3544, maxY: 1781, flipY: false },
  de_ancient:  { minX: -2953, maxX: 2167, minY: -2956, maxY: 2164, flipY: false },
  de_anubis:   { minX: -2796, maxX: 2549, minY: -2017, maxY: 3328, flipY: false },
  de_vertigo:  { minX: -3168, maxX: 928,  minY: -2334, maxY: 1762, flipY: false },
  de_train:    { minX: -2477, maxX: 2336, minY: -2421, maxY: 2392, flipY: false },
  de_cache:    { minX: -2000, maxX: 3632, minY: -2382, maxY: 3250, flipY: false },
  cs_office:   { minX: -1838, maxX: 2360, minY: -2340, maxY: 1858, flipY: false },
  cs_italy:    { minX: -2647, maxX: 2063, minY: -2118, maxY: 2592, flipY: false },
};

const REMOTE_MAP_SOURCES = [
  (m) => "https://raw.githubusercontent.com/akiver/cs-demo-manager/main/static/images/maps/cs2/" + m + "/radar.png",
  (m) => "https://raw.githubusercontent.com/pnxenopoulos/awpy/main/awpy/data/map/" + m + ".png",
  (m) => "https://raw.githubusercontent.com/boltgolt/boltobserv/master/src/maps/" + m + "/radar.png",
  (m) => "https://cdn.jsdelivr.net/gh/boltgolt/boltobserv@master/src/maps/" + m + "/radar.png",
  (m) => "https://raw.githubusercontent.com/akiver/cs-demo-manager/main/static/images/maps/csgo/" + m + "/radar.png",
];

const mapCache = new Map();
const mapInFlight = new Map();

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
let packetCount = 0;
const clients = new Set();

function makeEnvelope() {
  return JSON.stringify({
    state: latest,
    updatedAt: lastUpdateAt,
    packets: packetCount,
    mapBounds: MAP_BOUNDS,
  });
}

function broadcast() {
  const payload = "data: " + makeEnvelope() + "\n\n";
  for (const res of clients) {
    try {
      res.write(payload);
    } catch (_) {
      clients.delete(res);
    }
  }
}

setInterval(() => {
  for (const res of clients) {
    try {
      res.write(": ping\n\n");
    } catch (_) {
      clients.delete(res);
    }
  }
}, 15000);

function fetchBinary(url, redirectsLeft) {
  return new Promise((resolve) => {
    const mod = url.startsWith("https://") ? https : http;
    const req = mod.get(
      url,
      {
        headers: { "User-Agent": "cs2-web-radar/1.0" },
        timeout: 7000,
      },
      (res) => {
        if (
          res.statusCode >= 300 &&
          res.statusCode < 400 &&
          res.headers.location &&
          redirectsLeft > 0
        ) {
          res.resume();
          const nextUrl = new URL(res.headers.location, url).toString();
          resolve(fetchBinary(nextUrl, redirectsLeft - 1));
          return;
        }
        const ct = String(res.headers["content-type"] || "").toLowerCase();
        if (res.statusCode !== 200 || (ct && !ct.startsWith("image/") && !ct.includes("octet-stream"))) {
          res.resume();
          resolve(null);
          return;
        }
        const chunks = [];
        let total = 0;
        res.on("data", (c) => {
          total += c.length;
          if (total > 8 * 1024 * 1024) {
            req.destroy();
            resolve(null);
            return;
          }
          chunks.push(c);
        });
        res.on("end", () => {
          const buf = Buffer.concat(chunks);
          if (buf.length < 1024) {
            resolve(null);
            return;
          }
          resolve({
            buf,
            contentType: ct.startsWith("image/") ? ct : "image/png",
          });
        });
      }
    );
    req.on("timeout", () => {
      req.destroy();
      resolve(null);
    });
    req.on("error", () => resolve(null));
  });
}

function readLocalMap(mapName) {
  const exts = [
    [".png", "image/png"],
    [".jpg", "image/jpeg"],
    [".jpeg", "image/jpeg"],
    [".webp", "image/webp"],
  ];
  for (const [ext, ct] of exts) {
    const filePath = path.join(MAPS_DIR, mapName + ext);
    try {
      if (fs.existsSync(filePath)) {
        return { buf: fs.readFileSync(filePath), contentType: ct };
      }
    } catch (_) {}
  }
  return null;
}

async function resolveMapImage(mapName) {
  const local = readLocalMap(mapName);
  if (local) return local;

  const cached = mapCache.get(mapName);
  if (cached) {
    if (cached.ok) return cached.data;
    if (Date.now() - cached.at < 300000) return null;
  }

  if (mapInFlight.has(mapName)) {
    return mapInFlight.get(mapName);
  }

  const job = (async () => {
    for (const makeUrl of REMOTE_MAP_SOURCES) {
      const result = await fetchBinary(makeUrl(mapName), 3);
      if (result) {
        mapCache.set(mapName, { ok: true, data: result, at: Date.now() });
        return result;
      }
    }
    mapCache.set(mapName, { ok: false, data: null, at: Date.now() });
    return null;
  })();

  mapInFlight.set(mapName, job);
  try {
    return await job;
  } finally {
    mapInFlight.delete(mapName);
  }
}

const HTML_TEMPLATE = `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>CS2 Web Radar</title>
  <style>
    * { box-sizing: border-box; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; }
    body {
      margin: 0;
      background: radial-gradient(circle at top, #131b2c 0%, #090c12 65%);
      color: #e6eefb;
      min-height: 100vh;
      padding: 16px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 14px;
    }
    .bar {
      width: 100%;
      max-width: 1060px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px 14px;
      padding: 12px 16px;
      background: rgba(16, 21, 33, 0.92);
      border: 1px solid #24304a;
      border-radius: 12px;
      box-shadow: 0 0 24px rgba(34, 211, 238, 0.08);
      font-size: 13px;
    }
    .brand {
      font-weight: 700;
      letter-spacing: 0.06em;
      color: #48e5ff;
      text-shadow: 0 0 10px rgba(72, 229, 255, 0.35);
      margin-right: 4px;
    }
    .sep { width: 1px; height: 18px; background: #26324d; }
    select, button {
      background: #172033;
      color: #e6eefb;
      border: 1px solid #2e3d5e;
      border-radius: 7px;
      padding: 5px 10px;
      font-size: 13px;
      cursor: pointer;
      transition: border-color 0.15s, background 0.15s;
    }
    select:hover, button:hover {
      background: #1e2a42;
      border-color: #48e5ff;
    }
    button.active {
      border-color: #48e5ff;
      color: #48e5ff;
    }
    .pill {
      padding: 4px 10px;
      border-radius: 999px;
      background: #151e30;
      border: 1px solid #2a3958;
      font-weight: 600;
      font-size: 12px;
    }
    .ok { color: #4ff7a8; border-color: rgba(79, 247, 168, 0.35); }
    .warn { color: #ffca57; border-color: rgba(255, 202, 87, 0.35); }
    .err { color: #ff647c; border-color: rgba(255, 100, 124, 0.35); }
    .layout {
      width: 100%;
      max-width: 1060px;
      display: grid;
      grid-template-columns: minmax(0, 1fr) 260px;
      gap: 14px;
      align-items: start;
    }
    @media (max-width: 900px) {
      .layout { grid-template-columns: 1fr; }
    }
    .stage {
      background: rgba(12, 16, 25, 0.94);
      border: 1px solid #24304a;
      border-radius: 14px;
      padding: 10px;
      display: flex;
      justify-content: center;
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35);
    }
    canvas {
      width: 100%;
      max-width: 760px;
      height: auto;
      aspect-ratio: 1 / 1;
      display: block;
      background: #0d121d;
      border-radius: 10px;
    }
    .panel {
      background: rgba(16, 21, 33, 0.92);
      border: 1px solid #24304a;
      border-radius: 14px;
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .panel-title {
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #8ba0c4;
      display: flex;
      justify-content: space-between;
    }
    .plist {
      display: flex;
      flex-direction: column;
      gap: 6px;
      max-height: 680px;
      overflow-y: auto;
    }
    .pitem {
      background: #121826;
      border: 1px solid #222d45;
      border-radius: 8px;
      padding: 7px 9px;
      display: flex;
      flex-direction: column;
      gap: 5px;
      font-size: 12px;
    }
    .pitem.enemy { border-left: 3px solid #ff5773; }
    .pitem.team { border-left: 3px solid #48b8ff; }
    .pitem.self { border-left: 3px solid #4ff7a8; }
    .prow {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 6px;
    }
    .pname {
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .hpbar {
      width: 100%;
      height: 4px;
      background: #1e273a;
      border-radius: 999px;
      overflow: hidden;
    }
    .hpfill {
      height: 100%;
      border-radius: 999px;
      transition: width 0.15s linear;
    }
    .empty {
      color: #6b7d9e;
      font-size: 12px;
      padding: 8px 2px;
    }
  </style>
</head>
<body>
  <div class="bar">
    <span class="brand">CS2 RADAR</span>
    <span class="sep"></span>
    <span>Карта: <strong id="map">-</strong></span>
    <label>Профиль:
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
    <button id="coneBtn" type="button" class="active">Конус обзора</button>
    <button id="nameBtn" type="button" class="active">Ники</button>
    <button id="bgBtn" type="button" class="active">Фон карты</button>
    <button id="uploadBtn" type="button">PNG карты</button>
    <input id="fileInput" type="file" accept="image/png,image/jpeg,image/webp" hidden />
    <span>Пакеты: <strong id="pkts">0</strong></span>
    <span>Обновление: <strong id="age" class="warn">нет данных</strong></span>
    <span class="pill warn" id="imgStat">Фон: ожидание</span>
    <span class="pill warn" id="conn">Подключение...</span>
  </div>

  <div class="layout">
    <div class="stage">
      <canvas id="radar" width="760" height="760"></canvas>
    </div>
    <div class="panel">
      <div class="panel-title">
        <span>Игроки</span>
        <strong id="pcount">0</strong>
      </div>
      <div class="plist" id="plist">
        <div class="empty">Ожидание данных из игры...</div>
      </div>
    </div>
  </div>

  <script>
    const canvas = document.getElementById("radar");
    const ctx = canvas.getContext("2d");
    const mapEl = document.getElementById("map");
    const profileEl = document.getElementById("mapProfile");
    const flipBtn = document.getElementById("flipBtn");
    const coneBtn = document.getElementById("coneBtn");
    const nameBtn = document.getElementById("nameBtn");
    const bgBtn = document.getElementById("bgBtn");
    const uploadBtn = document.getElementById("uploadBtn");
    const fileInput = document.getElementById("fileInput");
    const pktsEl = document.getElementById("pkts");
    const pcountEl = document.getElementById("pcount");
    const plistEl = document.getElementById("plist");
    const ageEl = document.getElementById("age");
    const imgStatEl = document.getElementById("imgStat");
    const connEl = document.getElementById("conn");

    let mapBounds = __MAP_BOUNDS_JSON__;
    let current = { map: "-", players: [], bomb: null, local_p: null, yaw: 0 };
    let lastTs = 0;
    let totalPackets = 0;
    let manualFlipY = null;
    let showCones = true;
    let showNames = true;
    let showMapBg = true;
    let sseConnected = false;
    const smoothPlayers = new Map();
    const loadedImages = new Map();

    flipBtn.addEventListener("click", () => {
      const curFlip = manualFlipY !== null ? manualFlipY : getActiveFlipY();
      manualFlipY = !curFlip;
      flipBtn.textContent = manualFlipY ? "Ось Y: инверт." : "Ось Y: норм.";
    });

    coneBtn.addEventListener("click", () => {
      showCones = !showCones;
      coneBtn.classList.toggle("active", showCones);
    });

    nameBtn.addEventListener("click", () => {
      showNames = !showNames;
      nameBtn.classList.toggle("active", showNames);
    });

    bgBtn.addEventListener("click", () => {
      showMapBg = !showMapBg;
      bgBtn.classList.toggle("active", showMapBg);
    });

    uploadBtn.addEventListener("click", () => {
      fileInput.click();
    });

    fileInput.addEventListener("change", () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      const mapKey = getActiveMapKey();
      if (!mapKey) return;
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || "");
        if (!dataUrl) return;
        try {
          localStorage.setItem("radar_bg_" + mapKey, dataUrl);
        } catch (_) {}
        const img = new Image();
        img.onload = () => {
          loadedImages.set(mapKey, { status: "ok", img });
          updateImgBadge(mapKey);
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
      fileInput.value = "";
    });

    profileEl.addEventListener("change", () => {
      manualFlipY = null;
      flipBtn.textContent = getActiveFlipY() ? "Ось Y: инверт." : "Ось Y: норм.";
      ensureMapImage(getActiveMapKey());
    });

    function normalizeMapName(name) {
      if (!name || typeof name !== "string") return "";
      let s = name.toLowerCase().trim();
      const bs = String.fromCharCode(92);
      if (s.indexOf(bs) !== -1) s = s.split(bs).pop();
      if (s.indexOf("/") !== -1) s = s.split("/").pop();
      if (s.endsWith(".vpk")) s = s.slice(0, -4);
      if (s.endsWith(".bsp")) s = s.slice(0, -4);
      return s;
    }

    function getActiveMapKey() {
      const sel = profileEl.value;
      if (sel === "fit") return "";
      if (sel !== "auto" && mapBounds[sel]) return sel;
      const gameMap = normalizeMapName(current.map);
      if (gameMap && mapBounds[gameMap]) return gameMap;
      return "";
    }

    function getActiveBoundsObj() {
      const key = getActiveMapKey();
      return key ? mapBounds[key] : null;
    }

    function getActiveFlipY() {
      if (manualFlipY !== null) return manualFlipY;
      const bObj = getActiveBoundsObj();
      return Boolean(bObj && bObj.flipY);
    }

    function updateImgBadge(mapKey) {
      if (!mapKey) {
        imgStatEl.textContent = "Фон: нет карты";
        imgStatEl.className = "pill warn";
        return;
      }
      const entry = loadedImages.get(mapKey);
      if (!entry || entry.status === "loading") {
        imgStatEl.textContent = "Фон: загрузка...";
        imgStatEl.className = "pill warn";
      } else if (entry.status === "ok") {
        imgStatEl.textContent = "Фон: " + mapKey;
        imgStatEl.className = "pill ok";
      } else {
        imgStatEl.textContent = "Фон: не найден";
        imgStatEl.className = "pill err";
      }
    }

    function ensureMapImage(mapKey) {
      if (!mapKey) {
        updateImgBadge("");
        return null;
      }
      const existing = loadedImages.get(mapKey);
      if (existing) {
        updateImgBadge(mapKey);
        return existing.status === "ok" ? existing.img : null;
      }

      let saved = null;
      try {
        saved = localStorage.getItem("radar_bg_" + mapKey);
      } catch (_) {}

      const entry = { status: "loading", img: null };
      loadedImages.set(mapKey, entry);
      updateImgBadge(mapKey);

      const img = new Image();
      img.onload = () => {
        entry.status = "ok";
        entry.img = img;
        updateImgBadge(getActiveMapKey());
      };
      img.onerror = () => {
        entry.status = "err";
        entry.img = null;
        updateImgBadge(getActiveMapKey());
      };
      img.src = saved || ("/map/" + encodeURIComponent(mapKey));
      return null;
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
      const pad = 550;
      const span = Math.max(1200, maxX - minX + pad * 2, maxY - minY + pad * 2);
      const cx = (minX + maxX) / 2;
      const cy = (minY + maxY) / 2;
      return { minX: cx - span / 2, maxX: cx + span / 2, minY: cy - span / 2, maxY: cy + span / 2 };
    }

    function toCanvas(x, y, b, flipY, pad) {
      const w = canvas.width - pad * 2;
      const h = canvas.height - pad * 2;
      const u = (x - b.minX) / (b.maxX - b.minX);
      const v = (y - b.minY) / (b.maxY - b.minY);
      const px = pad + u * w;
      const py = flipY ? (pad + v * h) : (canvas.height - pad - v * h);
      return [px, py];
    }

    function lerpAngle(a, b, t) {
      let diff = ((b - a + 540) % 360) - 180;
      return a + diff * t;
    }

    function escapeHtml(str) {
      return String(str)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;");
    }

    function updatePlayerList() {
      const players = current.players || [];
      pcountEl.textContent = String(players.length);
      if (!players.length) {
        plistEl.innerHTML = '<div class="empty">Ожидание данных из игры...</div>';
        return;
      }
      const sorted = players.slice().sort((a, b) => {
        const ra = a.self ? 0 : (a.enemy ? 1 : 2);
        const rb = b.self ? 0 : (b.enemy ? 1 : 2);
        if (ra !== rb) return ra - rb;
        return (b.hp || 0) - (a.hp || 0);
      });
      const localZ = Array.isArray(current.local_p) && current.local_p.length >= 3 ? current.local_p[2] : null;
      let html = "";
      for (const p of sorted) {
        const cls = p.self ? "self" : (p.enemy ? "enemy" : "team");
        const hp = Math.max(0, Math.min(100, Number(p.hp) || 0));
        const fill = p.self ? "#4ff7a8" : (p.enemy ? "#ff5773" : "#48b8ff");
        let hTag = "";
        if (!p.self && localZ !== null && Array.isArray(p.pos) && p.pos.length >= 3) {
          const dz = p.pos[2] - localZ;
          if (dz > 95) hTag = " ▲";
          else if (dz < -95) hTag = " ▼";
        }
        html +=
          '<div class="pitem ' + cls + '">' +
            '<div class="prow">' +
              '<span class="pname">' + escapeHtml(p.name || "Player") + hTag + '</span>' +
              '<span>' + hp + ' HP</span>' +
            '</div>' +
            '<div class="hpbar"><div class="hpfill" style="width:' + hp + '%;background:' + fill + '"></div></div>' +
          '</div>';
      }
      plistEl.innerHTML = html;
    }

    function applyIncoming(msg) {
      if (!msg || typeof msg !== "object") return;
      if (msg.mapBounds) mapBounds = msg.mapBounds;
      if (typeof msg.packets === "number") {
        totalPackets = msg.packets;
        pktsEl.textContent = String(totalPackets);
      }
      if (msg.state) {
        current = msg.state;
        const aliveKeys = new Set();
        const players = current.players || [];
        for (let i = 0; i < players.length; i++) {
          const p = players[i];
          if (!Array.isArray(p.pos) || p.pos.length < 2) continue;
          const key = (p.self ? "self:" : (p.enemy ? "en:" : "tm:")) + String(p.name || i);
          aliveKeys.add(key);
          const prev = smoothPlayers.get(key);
          if (prev) {
            prev.tx = p.pos[0];
            prev.ty = p.pos[1];
            prev.tz = p.pos[2] || 0;
            prev.tyaw = p.yaw || 0;
            prev.meta = p;
          } else {
            smoothPlayers.set(key, {
              x: p.pos[0],
              y: p.pos[1],
              z: p.pos[2] || 0,
              yaw: p.yaw || 0,
              tx: p.pos[0],
              ty: p.pos[1],
              tz: p.pos[2] || 0,
              tyaw: p.yaw || 0,
              meta: p,
            });
          }
        }
        for (const k of smoothPlayers.keys()) {
          if (!aliveKeys.has(k)) smoothPlayers.delete(k);
        }
        ensureMapImage(getActiveMapKey());
        updatePlayerList();
      }
      if (msg.updatedAt) lastTs = msg.updatedAt;
    }

    function renderFrame(nowMs) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const gameMap = normalizeMapName(current.map);
      const mapKey = getActiveMapKey();
      const matched = Boolean(gameMap && mapBounds[gameMap]);
      mapEl.textContent = (gameMap || "-") + (matched ? "" : (gameMap ? " (авто)" : ""));

      const flipY = getActiveFlipY();
      if (manualFlipY === null) {
        flipBtn.textContent = flipY ? "Ось Y: инверт." : "Ось Y: норм.";
      }

      const mapImg = mapKey ? ensureMapImage(mapKey) : null;
      const pad = mapKey ? 0 : 34;

      if (showMapBg && mapImg) {
        ctx.save();
        ctx.globalAlpha = 0.92;
        ctx.drawImage(mapImg, pad, pad, canvas.width - pad * 2, canvas.height - pad * 2);
        ctx.restore();
      }

      ctx.strokeStyle = (showMapBg && mapImg) ? "rgba(255, 255, 255, 0.06)" : "#162033";
      ctx.lineWidth = 1;
      for (let i = 0; i <= 8; i++) {
        const g = (canvas.width / 8) * i;
        ctx.beginPath(); ctx.moveTo(g, 0); ctx.lineTo(g, canvas.height); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, g); ctx.lineTo(canvas.width, g); ctx.stroke();
      }

      if (!showMapBg || !mapImg) {
        ctx.strokeStyle = "#22324f";
        ctx.beginPath();
        ctx.moveTo(canvas.width / 2, 0); ctx.lineTo(canvas.width / 2, canvas.height);
        ctx.moveTo(0, canvas.height / 2); ctx.lineTo(canvas.width, canvas.height / 2);
        ctx.stroke();
      }

      const b = computeSquareBounds(current);
      const localZ = Array.isArray(current.local_p) && current.local_p.length >= 3 ? current.local_p[2] : null;

      for (const sp of smoothPlayers.values()) {
        sp.x += (sp.tx - sp.x) * 0.25;
        sp.y += (sp.ty - sp.y) * 0.25;
        sp.z += (sp.tz - sp.z) * 0.25;
        sp.yaw = lerpAngle(sp.yaw, sp.tyaw, 0.25);

        const p = sp.meta;
        const [cx, cy] = toCanvas(sp.x, sp.y, b, flipY, pad);
        const rad = ((flipY ? sp.yaw : -sp.yaw) * Math.PI) / 180;

        if (showCones) {
          ctx.fillStyle = p.self
            ? "rgba(79, 247, 168, 0.18)"
            : (p.enemy ? "rgba(255, 87, 115, 0.18)" : "rgba(72, 184, 255, 0.16)");
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, 42, rad - 0.36, rad + 0.36);
          ctx.closePath();
          ctx.fill();
        }

        ctx.strokeStyle = p.self
          ? "rgba(79, 247, 168, 0.9)"
          : (p.enemy ? "rgba(255, 87, 115, 0.9)" : "rgba(72, 184, 255, 0.85)");
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(rad) * 24, cy + Math.sin(rad) * 24);
        ctx.stroke();

        const r = p.self ? 7.5 : 6.5;
        ctx.fillStyle = p.self ? "#4ff7a8" : (p.enemy ? "#ff5773" : "#48b8ff");
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#090d14";
        ctx.lineWidth = 1.8;
        ctx.stroke();

        if (!p.self && localZ !== null) {
          const dz = sp.z - localZ;
          if (dz > 95 || dz < -95) {
            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 10px system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.fillText(dz > 0 ? "▲" : "▼", cx + 12, cy + 4);
          }
        }

        if (showNames) {
          const label = String(p.name || "Player") + " [" + String(p.hp ?? 0) + "]";
          ctx.font = "12px system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.fillStyle = "rgba(9, 13, 20, 0.82)";
          const tw = ctx.measureText(label).width;
          ctx.fillRect(cx - tw / 2 - 4, cy - 26, tw + 8, 16);
          ctx.fillStyle = "#e6eefb";
          ctx.fillText(label, cx, cy - 14);
        }
      }

      if (Array.isArray(current.bomb) && current.bomb.length >= 2) {
        const [bx, by] = toCanvas(current.bomb[0], current.bomb[1], b, flipY, pad);
        const pulse = 9 + Math.sin(nowMs / 180) * 4;
        ctx.strokeStyle = "rgba(255, 196, 61, 0.75)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(bx, by, pulse, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = "#ffc43d";
        ctx.beginPath();
        ctx.arc(bx, by, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = "bold 12px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("C4", bx, by - 12);
      }

      requestAnimationFrame(renderFrame);
    }

    setInterval(() => {
      if (!lastTs) {
        ageEl.textContent = "нет данных";
        ageEl.className = "warn";
        return;
      }
      const diff = Date.now() - lastTs;
      ageEl.textContent = (diff / 1000).toFixed(1) + " сек.";
      ageEl.className = diff < 2500 ? "ok" : "warn";
    }, 200);

    async function pollState() {
      if (sseConnected) return;
      try {
        const resp = await fetch("/state", { cache: "no-store" });
        if (resp.ok) {
          const msg = await resp.json();
          applyIncoming(msg);
          if (!sseConnected) {
            connEl.textContent = "HTTP: онлайн";
            connEl.className = "pill ok";
          }
        }
      } catch (_) {}
    }

    setInterval(pollState, 400);
    pollState();

    if (typeof EventSource !== "undefined") {
      const es = new EventSource("/events");
      es.onopen = () => {
        sseConnected = true;
        connEl.textContent = "SSE: онлайн";
        connEl.className = "pill ok";
      };
      es.onerror = () => {
        sseConnected = false;
        connEl.textContent = "HTTP-резерв...";
        connEl.className = "pill warn";
      };
      es.onmessage = (ev) => {
        try {
          applyIncoming(JSON.parse(ev.data));
        } catch (_) {}
      };
    }

    requestAnimationFrame(renderFrame);
  </script>
</body>
</html>`;

function renderHtmlPage() {
  return HTML_TEMPLATE.replace("__MAP_BOUNDS_JSON__", JSON.stringify(MAP_BOUNDS));
}

function setCors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Radar-Token");
}

const server = http.createServer(async (req, res) => {
  setCors(res);

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const pathname = (req.url || "/").split("?")[0];

  if (req.method === "GET" && pathname === "/") {
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    });
    res.end(renderHtmlPage());
    return;
  }

  if (req.method === "GET" && pathname === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end('{"ok":true}');
    return;
  }

  if (req.method === "GET" && pathname === "/state") {
    res.writeHead(200, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    });
    res.end(makeEnvelope());
    return;
  }

  if (req.method === "GET" && pathname.startsWith("/map/")) {
    const rawName = decodeURIComponent(pathname.slice(5)).toLowerCase().trim();
    const safeName = rawName.replace(/[^a-z0-9_]/g, "");
    if (!safeName || !MAP_BOUNDS[safeName]) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Map not found");
      return;
    }
    const imgData = await resolveMapImage(safeName);
    if (!imgData) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Map image unavailable");
      return;
    }
    res.writeHead(200, {
      "Content-Type": imgData.contentType,
      "Cache-Control": "public, max-age=86400",
    });
    res.end(imgData.buf);
    return;
  }

  if (req.method === "GET" && pathname === "/events") {
    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no",
    });
    if (typeof res.flushHeaders === "function") res.flushHeaders();
    res.write(": connected\n\n");
    res.write("data: " + makeEnvelope() + "\n\n");
    clients.add(res);
    req.on("close", () => clients.delete(res));
    return;
  }

  if (req.method === "POST" && pathname === "/radar") {
    if (TOKEN) {
      const hdrTok = String(req.headers["x-radar-token"] || "").trim();
      const auth = String(req.headers["authorization"] || "").trim();
      if (hdrTok !== TOKEN && auth !== "Bearer " + TOKEN) {
        res.writeHead(401, { "Content-Type": "application/json" });
        res.end('{"error":"unauthorized"}');
        return;
      }
    }

    let raw = "";
    let tooLarge = false;
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 256 * 1024) {
        tooLarge = true;
        req.destroy();
      }
    });
    req.on("end", () => {
      if (tooLarge) return;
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
          packetCount += 1;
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

server.listen(PORT, "0.0.0.0", () => {
  console.log("CS2 Web Radar server listening on port", PORT);
});
