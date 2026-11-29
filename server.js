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
  bomb_left: null,
  bomb_defusing: false,
  bomb_planted_at: 0,
  nades: [],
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
        headers: { "User-Agent": "cs2-web-radar/2.0" },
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
  <title>CS2 Tactical Radar</title>
  <style>
    * { box-sizing: border-box; font-family: Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif; }
    body {
      margin: 0;
      background: radial-gradient(circle at 50% 0%, #141e33 0%, #080b11 68%);
      color: #e6eefb;
      min-height: 100vh;
      padding: 14px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
    }
    .bar {
      width: 100%;
      max-width: 1220px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 12px;
      padding: 10px 14px;
      background: rgba(14, 19, 30, 0.94);
      border: 1px solid #24314c;
      border-radius: 12px;
      box-shadow: 0 8px 28px rgba(0, 0, 0, 0.35);
      font-size: 13px;
    }
    .brand {
      font-weight: 800;
      letter-spacing: 0.08em;
      color: #48e5ff;
      text-shadow: 0 0 12px rgba(72, 229, 255, 0.4);
    }
    .sep { width: 1px; height: 18px; background: #263350; }
    select, button {
      background: #161f33;
      color: #e6eefb;
      border: 1px solid #2d3d5e;
      border-radius: 7px;
      padding: 5px 10px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: border-color 0.15s, background 0.15s, color 0.15s;
    }
    select:hover, button:hover {
      background: #1e2a44;
      border-color: #48e5ff;
    }
    button.active {
      border-color: #48e5ff;
      color: #48e5ff;
      background: rgba(72, 229, 255, 0.1);
    }
    .pill {
      padding: 3px 9px;
      border-radius: 999px;
      background: #141d2f;
      border: 1px solid #2a3958;
      font-weight: 600;
      font-size: 11px;
      letter-spacing: 0.02em;
    }
    .ok { color: #4ff7a8; border-color: rgba(79, 247, 168, 0.4); }
    .warn { color: #ffca57; border-color: rgba(255, 202, 87, 0.4); }
    .err { color: #ff647c; border-color: rgba(255, 100, 124, 0.4); }
    .c4bar-wrap {
      width: 100%;
      max-width: 1220px;
      display: none;
      align-items: center;
      gap: 12px;
      padding: 9px 14px;
      background: rgba(34, 21, 14, 0.92);
      border: 1px solid rgba(255, 184, 56, 0.55);
      border-radius: 10px;
      box-shadow: 0 0 22px rgba(255, 174, 43, 0.18);
    }
    .c4bar-wrap.show { display: flex; }
    .c4-tag {
      font-weight: 800;
      font-size: 12px;
      letter-spacing: 0.06em;
      color: #ffca57;
      white-space: nowrap;
    }
    .c4-track {
      flex: 1;
      height: 8px;
      background: #231813;
      border-radius: 999px;
      overflow: hidden;
    }
    .c4-fill {
      height: 100%;
      width: 100%;
      background: linear-gradient(90deg, #ff5773, #ffb838);
      transition: width 0.1s linear;
    }
    .c4-time {
      font-weight: 800;
      font-size: 14px;
      min-width: 58px;
      text-align: right;
      color: #fff;
    }
    .layout {
      width: 100%;
      max-width: 1220px;
      display: grid;
      grid-template-columns: minmax(0, 1fr) 360px;
      gap: 14px;
      align-items: start;
    }
    @media (max-width: 1020px) {
      .layout { grid-template-columns: 1fr; }
    }
    .stage {
      position: relative;
      background: rgba(11, 15, 24, 0.96);
      border: 1px solid #24314c;
      border-radius: 14px;
      padding: 10px;
      display: flex;
      justify-content: center;
      box-shadow: 0 14px 36px rgba(0, 0, 0, 0.42);
      overflow: hidden;
    }
    canvas {
      width: 100%;
      max-width: 800px;
      height: auto;
      aspect-ratio: 1 / 1;
      display: block;
      background: #0b0f19;
      border-radius: 10px;
      cursor: grab;
      touch-action: none;
    }
    canvas:active { cursor: grabbing; }
    .stage-hint {
      position: absolute;
      left: 18px;
      bottom: 18px;
      padding: 4px 8px;
      border-radius: 6px;
      background: rgba(9, 13, 21, 0.72);
      border: 1px solid rgba(56, 76, 114, 0.45);
      font-size: 11px;
      color: #8ea4c9;
      pointer-events: none;
    }
    .sidebar {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .scorecard {
      background: rgba(14, 19, 30, 0.94);
      border: 1px solid #24314c;
      border-radius: 12px;
      padding: 10px 14px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .sc-side {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .sc-side.right { align-items: flex-end; }
    .sc-label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.08em; color: #8398bd; }
    .sc-num { font-size: 20px; font-weight: 800; line-height: 1.1; }
    .sc-ally { color: #48b8ff; }
    .sc-enemy { color: #ff5773; }
    .sc-bank { font-size: 11px; font-weight: 700; color: #67f2b0; }
    .sc-vs { font-size: 12px; font-weight: 800; color: #617496; letter-spacing: 0.1em; }
    .team-box {
      background: rgba(14, 19, 30, 0.94);
      border: 1px solid #24314c;
      border-radius: 12px;
      padding: 10px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .team-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #8fa6cc;
      padding: 0 2px;
    }
    .team-head .buy-badge {
      padding: 2px 7px;
      border-radius: 999px;
      font-size: 10px;
      background: #172136;
      border: 1px solid #2c3e61;
      color: #cfdcf2;
    }
    .plist {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .pitem {
      background: #101624;
      border: 1px solid #202c44;
      border-radius: 9px;
      padding: 7px 9px;
      display: flex;
      flex-direction: column;
      gap: 5px;
      font-size: 12px;
      transition: opacity 0.15s;
    }
    .pitem.enemy { border-left: 3px solid #ff5773; }
    .pitem.team { border-left: 3px solid #48b8ff; }
    .pitem.self { border-left: 3px solid #4ff7a8; background: rgba(20, 40, 38, 0.55); }
    .pitem.dead { opacity: 0.42; filter: grayscale(0.65); }
    .prow {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 6px;
    }
    .p-id-wrap {
      display: flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
    }
    .pnum {
      width: 18px;
      height: 18px;
      border-radius: 50%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 10px;
      font-weight: 800;
      color: #080c14;
      flex-shrink: 0;
    }
    .pnum.self { background: #4ff7a8; }
    .pnum.team { background: #48b8ff; }
    .pnum.enemy { background: #ff5773; }
    .pnum.dead { background: #485670; color: #c7d2e6; }
    .pname {
      font-weight: 700;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .pmoney {
      font-weight: 700;
      font-size: 11px;
      color: #6ef7b2;
      white-space: nowrap;
    }
    .pmoney.hidden { color: #7e92b5; font-weight: 600; }
    .pmeta {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      font-size: 11px;
    }
    .badges {
      display: flex;
      align-items: center;
      gap: 4px;
      flex-wrap: wrap;
    }
    .wtag {
      padding: 1px 6px;
      border-radius: 5px;
      background: #1b253b;
      border: 1px solid #304166;
      color: #dbe8ff;
      font-weight: 700;
      font-size: 10px;
    }
    .wtag.awp {
      background: rgba(255, 198, 66, 0.16);
      border-color: rgba(255, 198, 66, 0.65);
      color: #ffd36b;
    }
    .gtag {
      padding: 1px 5px;
      border-radius: 4px;
      background: #152034;
      color: #9cb4db;
      font-weight: 700;
      font-size: 10px;
    }
    .gtag.kit { color: #48e5ff; background: rgba(72, 229, 255, 0.12); }
    .gtag.c4 { color: #ffca57; background: rgba(255, 202, 87, 0.16); }
    .hpnum { font-weight: 700; font-size: 11px; color: #dce7fa; white-space: nowrap; }
    .hpbar {
      width: 100%;
      height: 4px;
      background: #1b2438;
      border-radius: 999px;
      overflow: hidden;
    }
    .hpfill {
      height: 100%;
      border-radius: 999px;
      transition: width 0.14s linear;
    }
    .empty {
      color: #6c80a3;
      font-size: 12px;
      padding: 6px 2px;
    }
  </style>
</head>
<body>
  <div class="bar">
    <span class="brand">CS2 RADAR</span>
    <span class="sep"></span>
    <span>Карта: <strong id="map">-</strong></span>
    <select id="mapProfile">
      <option value="auto">Авто (по игре)</option>
      <option value="fit">Авто-масштаб</option>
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
    <select id="labelMode">
      <option value="hltv">Метки: HLTV (1-5)</option>
      <option value="weapon">Метки: Оружие</option>
      <option value="name">Метки: Ники</option>
      <option value="off">Метки: Выкл.</option>
    </select>
    <button id="followBtn" type="button">За мной</button>
    <button id="trailBtn" type="button" class="active">Следы</button>
    <button id="coneBtn" type="button" class="active">Конусы</button>
    <button id="bgBtn" type="button" class="active">Карта</button>
    <button id="flipBtn" type="button">Ось Y</button>
    <button id="uploadBtn" type="button">PNG</button>
    <input id="fileInput" type="file" accept="image/png,image/jpeg,image/webp" hidden />
    <span class="pill warn" id="imgStat">Фон: -</span>
    <span class="pill warn" id="age">нет данных</span>
    <span class="pill warn" id="conn">Подключение...</span>
  </div>

  <div class="c4bar-wrap" id="c4Bar">
    <span class="c4-tag" id="c4Tag">C4 УСТАНОВЛЕНА</span>
    <div class="c4-track"><div class="c4-fill" id="c4Fill"></div></div>
    <span class="c4-time" id="c4Time">40.0s</span>
  </div>

  <div class="layout">
    <div class="stage">
      <canvas id="radar" width="800" height="800"></canvas>
      <div class="stage-hint" id="zoomHint">Колесо: зум · ЛКМ: сдвиг · 2x клик: сброс</div>
    </div>

    <div class="sidebar">
      <div class="scorecard">
        <div class="sc-side">
          <span class="sc-label">Союзники</span>
          <span class="sc-num sc-ally" id="allyAlive">0</span>
          <span class="sc-bank" id="allyBank">$0</span>
        </div>
        <span class="sc-vs">ALIVE</span>
        <div class="sc-side right">
          <span class="sc-label">Противники</span>
          <span class="sc-num sc-enemy" id="enemyAlive">0</span>
          <span class="sc-bank" id="enemyBank">Бай: -</span>
        </div>
      </div>

      <div class="team-box">
        <div class="team-head">
          <span>Противники</span>
          <span class="buy-badge" id="enemyBuy">-</span>
        </div>
        <div class="plist" id="enemyList">
          <div class="empty">Ожидание данных...</div>
        </div>
      </div>

      <div class="team-box">
        <div class="team-head">
          <span>Союзники</span>
          <span class="buy-badge" id="allyBuy">-</span>
        </div>
        <div class="plist" id="allyList">
          <div class="empty">Ожидание данных...</div>
        </div>
      </div>
    </div>
  </div>

  <script>
    const canvas = document.getElementById("radar");
    const ctx = canvas.getContext("2d");
    const mapEl = document.getElementById("map");
    const profileEl = document.getElementById("mapProfile");
    const labelModeEl = document.getElementById("labelMode");
    const followBtn = document.getElementById("followBtn");
    const trailBtn = document.getElementById("trailBtn");
    const coneBtn = document.getElementById("coneBtn");
    const bgBtn = document.getElementById("bgBtn");
    const flipBtn = document.getElementById("flipBtn");
    const uploadBtn = document.getElementById("uploadBtn");
    const fileInput = document.getElementById("fileInput");
    const imgStatEl = document.getElementById("imgStat");
    const ageEl = document.getElementById("age");
    const connEl = document.getElementById("conn");
    const zoomHintEl = document.getElementById("zoomHint");
    const allyAliveEl = document.getElementById("allyAlive");
    const enemyAliveEl = document.getElementById("enemyAlive");
    const allyBankEl = document.getElementById("allyBank");
    const enemyBankEl = document.getElementById("enemyBank");
    const allyBuyEl = document.getElementById("allyBuy");
    const enemyBuyEl = document.getElementById("enemyBuy");
    const allyListEl = document.getElementById("allyList");
    const enemyListEl = document.getElementById("enemyList");
    const c4BarEl = document.getElementById("c4Bar");
    const c4TagEl = document.getElementById("c4Tag");
    const c4FillEl = document.getElementById("c4Fill");
    const c4TimeEl = document.getElementById("c4Time");

    let mapBounds = __MAP_BOUNDS_JSON__;
    let current = { map: "-", players: [], bomb: null, bomb_left: null, bomb_defusing: false, bomb_planted_at: 0, nades: [], local_p: null, yaw: 0 };
    let lastTs = 0;
    let manualFlipY = null;
    let showCones = true;
    let showTrails = true;
    let showMapBg = true;
    let followLocal = false;
    let sseConnected = false;

    let camZoom = 1;
    let camPanX = 0;
    let camPanY = 0;
    let dragging = false;
    let dragStartX = 0;
    let dragStartY = 0;

    const smoothPlayers = new Map();
    const trails = new Map();
    const loadedImages = new Map();
    const slotMap = new Map();

    const RIFLES = new Set(["AK-47", "M4A4", "M4A1-S", "AWP", "SG 553", "AUG", "FAMAS", "Galil", "SSG 08", "SCAR-20", "G3SG1"]);
    const SMGS = new Set(["MP9", "MAC-10", "UMP-45", "P90", "MP7", "MP5-SD", "Bizon", "XM1014", "MAG-7", "Nova", "Sawed-Off"]);
    const SNIPERS = new Set(["AWP", "SSG 08", "SCAR-20", "G3SG1"]);

    followBtn.addEventListener("click", () => {
      followLocal = !followLocal;
      followBtn.classList.toggle("active", followLocal);
      if (followLocal && camZoom < 1.35) camZoom = 1.65;
      if (!followLocal) { camZoom = 1; camPanX = 0; camPanY = 0; }
      updateHint();
    });

    trailBtn.addEventListener("click", () => {
      showTrails = !showTrails;
      trailBtn.classList.toggle("active", showTrails);
      if (!showTrails) trails.clear();
    });

    coneBtn.addEventListener("click", () => {
      showCones = !showCones;
      coneBtn.classList.toggle("active", showCones);
    });

    bgBtn.addEventListener("click", () => {
      showMapBg = !showMapBg;
      bgBtn.classList.toggle("active", showMapBg);
    });

    flipBtn.addEventListener("click", () => {
      const curFlip = manualFlipY !== null ? manualFlipY : getActiveFlipY();
      manualFlipY = !curFlip;
      flipBtn.classList.toggle("active", manualFlipY);
    });

    uploadBtn.addEventListener("click", () => fileInput.click());

    fileInput.addEventListener("change", () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      const mapKey = getActiveMapKey();
      if (!mapKey) return;
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || "");
        if (!dataUrl) return;
        try { localStorage.setItem("radar_bg_" + mapKey, dataUrl); } catch (_) {}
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
      flipBtn.classList.toggle("active", getActiveFlipY());
      ensureMapImage(getActiveMapKey());
    });

    canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.14 : 0.88;
      camZoom = Math.max(1, Math.min(4, camZoom * factor));
      if (camZoom === 1) { camPanX = 0; camPanY = 0; }
      updateHint();
    }, { passive: false });

    canvas.addEventListener("pointerdown", (e) => {
      if (followLocal) return;
      dragging = true;
      dragStartX = e.clientX - camPanX;
      dragStartY = e.clientY - camPanY;
      canvas.setPointerCapture(e.pointerId);
    });

    canvas.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const limit = (canvas.width * (camZoom - 1)) * 0.55;
      camPanX = Math.max(-limit, Math.min(limit, e.clientX - dragStartX));
      camPanY = Math.max(-limit, Math.min(limit, e.clientY - dragStartY));
    });

    canvas.addEventListener("pointerup", () => { dragging = false; });

    canvas.addEventListener("dblclick", () => {
      camZoom = 1;
      camPanX = 0;
      camPanY = 0;
      followLocal = false;
      followBtn.classList.remove("active");
      updateHint();
    });

    function updateHint() {
      zoomHintEl.textContent = followLocal
        ? "Режим: за игроком (" + camZoom.toFixed(1) + "x) · 2x клик: сброс"
        : "Зум: " + camZoom.toFixed(1) + "x · Колесо: масштаб · ЛКМ: сдвиг";
    }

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
        imgStatEl.textContent = "Фон: нет";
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
      try { saved = localStorage.getItem("radar_bg_" + mapKey); } catch (_) {}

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
        if (p.alive !== false && Array.isArray(p.pos) && p.pos.length >= 2) pts.push([p.pos[0], p.pos[1]]);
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

    function estimateBuy(players) {
      let rifles = 0;
      let smgs = 0;
      let armorCnt = 0;
      let alive = 0;
      for (const p of players) {
        if (p.alive === false) continue;
        alive += 1;
        const w = String(p.weapon || "");
        if (RIFLES.has(w)) rifles += 1;
        else if (SMGS.has(w)) smgs += 1;
        if ((p.armor || 0) > 0) armorCnt += 1;
      }
      if (!alive) return "-";
      if (rifles >= 3 || (rifles >= 2 && armorCnt >= 3)) return "ФУЛЛ-БАЙ";
      if (rifles >= 1 || smgs >= 2 || armorCnt >= 3) return "ФОРС";
      return "ЭКО / ПИСТ.";
    }

    function assignSlots(players) {
      const allies = [];
      const enemies = [];
      for (let i = 0; i < players.length; i++) {
        const p = players[i];
        const key = (p.self ? "self:" : (p.enemy ? "en:" : "tm:")) + String(p.name || i);
        p._key = key;
        if (p.enemy) enemies.push(p);
        else allies.push(p);
      }
      allies.sort((a, b) => (a.self ? -1 : (b.self ? 1 : String(a.name).localeCompare(String(b.name)))));
      enemies.sort((a, b) => String(a.name).localeCompare(String(b.name)));

      allies.forEach((p, idx) => { p._num = idx + 1; slotMap.set(p._key, p._num); });
      enemies.forEach((p, idx) => { p._num = idx + 1; slotMap.set(p._key, p._num); });
      return { allies, enemies };
    }

    function renderTeamCards(list, targetEl, localZ) {
      if (!list.length) {
        targetEl.innerHTML = '<div class="empty">Нет игроков</div>';
        return;
      }
      const sorted = list.slice().sort((a, b) => {
        const da = a.alive === false ? 1 : 0;
        const db = b.alive === false ? 1 : 0;
        if (da !== db) return da - db;
        return (a._num || 0) - (b._num || 0);
      });

      let html = "";
      for (const p of sorted) {
        const alive = p.alive !== false;
        const cls = p.self ? "self" : (p.enemy ? "enemy" : "team");
        const hp = alive ? Math.max(0, Math.min(100, Number(p.hp) || 0)) : 0;
        const fill = p.self ? "#4ff7a8" : (p.enemy ? "#ff5773" : "#48b8ff");

        let hTag = "";
        if (alive && !p.self && localZ !== null && Array.isArray(p.pos) && p.pos.length >= 3) {
          const dz = p.pos[2] - localZ;
          if (dz > 95) hTag = " ▲";
          else if (dz < -95) hTag = " ▼";
        }

        const hasMoney = typeof p.money === "number" && (p.money > 0 || !p.enemy);
        const moneyHtml = hasMoney
          ? '<span class="pmoney">$' + p.money + '</span>'
          : '<span class="pmoney hidden">скрыто</span>';

        const w = String(p.weapon || "");
        const wCls = SNIPERS.has(w) ? "wtag awp" : "wtag";
        let badges = "";
        if (alive && w) badges += '<span class="' + wCls + '">' + escapeHtml(w) + '</span>';
        if (alive && (p.armor || 0) > 0) {
          badges += '<span class="gtag">' + (p.helmet ? "KH" : "K") + '</span>';
        }
        if (alive && p.kit) badges += '<span class="gtag kit">KIT</span>';
        if (alive && p.c4) badges += '<span class="gtag c4">C4</span>';
        if (!alive) badges += '<span class="gtag">DEAD</span>';

        html +=
          '<div class="pitem ' + cls + (alive ? "" : " dead") + '">' +
            '<div class="prow">' +
              '<div class="p-id-wrap">' +
                '<span class="pnum ' + (alive ? cls : "dead") + '">' + (alive ? p._num : "✕") + '</span>' +
                '<span class="pname">' + escapeHtml(p.name || "Player") + hTag + '</span>' +
              '</div>' +
              moneyHtml +
            '</div>' +
            '<div class="pmeta">' +
              '<div class="badges">' + badges + '</div>' +
              '<span class="hpnum">' + (alive ? (hp + " HP") : "0 HP") + '</span>' +
            '</div>' +
            '<div class="hpbar"><div class="hpfill" style="width:' + hp + '%;background:' + fill + '"></div></div>' +
          '</div>';
      }
      targetEl.innerHTML = html;
    }

    function updateSidebar() {
      const players = current.players || [];
      const { allies, enemies } = assignSlots(players);

      const aAlive = allies.filter((p) => p.alive !== false).length;
      const eAlive = enemies.filter((p) => p.alive !== false).length;
      allyAliveEl.textContent = String(aAlive);
      enemyAliveEl.textContent = String(eAlive);

      const aBank = allies.reduce((acc, p) => acc + (typeof p.money === "number" ? p.money : 0), 0);
      const eMoneyKnown = enemies.some((p) => typeof p.money === "number" && p.money > 0);
      const eBank = enemies.reduce((acc, p) => acc + (typeof p.money === "number" ? p.money : 0), 0);

      allyBankEl.textContent = "$" + aBank.toLocaleString("en-US");
      const aBuy = estimateBuy(allies);
      const eBuy = estimateBuy(enemies);
      allyBuyEl.textContent = aBuy;
      enemyBuyEl.textContent = eBuy;
      enemyBankEl.textContent = eMoneyKnown ? ("$" + eBank.toLocaleString("en-US")) : ("Бай: " + eBuy);

      const localZ = Array.isArray(current.local_p) && current.local_p.length >= 3 ? current.local_p[2] : null;
      renderTeamCards(enemies, enemyListEl, localZ);
      renderTeamCards(allies, allyListEl, localZ);
    }

    function applyIncoming(msg) {
      if (!msg || typeof msg !== "object") return;
      if (msg.mapBounds) mapBounds = msg.mapBounds;
      if (msg.state) {
        current = msg.state;
        const players = current.players || [];
        assignSlots(players);

        const aliveKeys = new Set();
        for (let i = 0; i < players.length; i++) {
          const p = players[i];
          if (p.alive === false || !Array.isArray(p.pos) || p.pos.length < 2) continue;
          const key = p._key;
          aliveKeys.add(key);
          const prev = smoothPlayers.get(key);
          if (prev) {
            const dist = Math.hypot(p.pos[0] - prev.tx, p.pos[1] - prev.ty);
            if (dist > 700) {
              prev.x = p.pos[0];
              prev.y = p.pos[1];
              trails.delete(key);
            }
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

          if (showTrails) {
            let tr = trails.get(key);
            if (!tr) { tr = []; trails.set(key, tr); }
            const last = tr[tr.length - 1];
            if (!last || Math.hypot(p.pos[0] - last[0], p.pos[1] - last[1]) > 22) {
              tr.push([p.pos[0], p.pos[1], Date.now()]);
              if (tr.length > 20) tr.shift();
            }
          }
        }

        for (const k of smoothPlayers.keys()) {
          if (!aliveKeys.has(k)) {
            smoothPlayers.delete(k);
            trails.delete(k);
          }
        }
        ensureMapImage(getActiveMapKey());
        updateSidebar();
      }
      if (msg.updatedAt) lastTs = msg.updatedAt;
    }

    function updateBombBanner() {
      if (!Array.isArray(current.bomb) || current.bomb.length < 2) {
        c4BarEl.classList.remove("show");
        return;
      }
      c4BarEl.classList.add("show");
      let left = null;
      if (typeof current.bomb_left === "number" && current.bomb_left >= 0) {
        const elapsed = lastTs ? (Date.now() - lastTs) / 1000 : 0;
        left = Math.max(0, current.bomb_left - elapsed);
      } else if (current.bomb_planted_at) {
        left = Math.max(0, 40 - (Date.now() - current.bomb_planted_at) / 1000);
      }

      if (left !== null) {
        c4TimeEl.textContent = left.toFixed(1) + "s";
        const pct = Math.max(0, Math.min(100, (left / 40) * 100));
        c4FillEl.style.width = pct + "%";
        if (left <= 5) c4FillEl.style.background = "#ff3b5c";
        else if (left <= 10) c4FillEl.style.background = "#ff8a3d";
        else c4FillEl.style.background = "linear-gradient(90deg, #ff5773, #ffb838)";
      } else {
        c4TimeEl.textContent = "C4";
        c4FillEl.style.width = "100%";
      }
      c4TagEl.textContent = current.bomb_defusing ? "C4: ИДЁТ ДЕФЬЮЗ!" : "C4 УСТАНОВЛЕНА";
    }

    function renderFrame(nowMs) {
      updateBombBanner();
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const gameMap = normalizeMapName(current.map);
      const mapKey = getActiveMapKey();
      const matched = Boolean(gameMap && mapBounds[gameMap]);
      mapEl.textContent = (gameMap || "-") + (matched ? "" : (gameMap ? " (авто)" : ""));

      const flipY = getActiveFlipY();
      const mapImg = mapKey ? ensureMapImage(mapKey) : null;
      const pad = mapKey ? 0 : 34;
      const b = computeSquareBounds(current);

      let selfSp = null;
      for (const sp of smoothPlayers.values()) {
        sp.x += (sp.tx - sp.x) * 0.24;
        sp.y += (sp.ty - sp.y) * 0.24;
        sp.z += (sp.tz - sp.z) * 0.24;
        sp.yaw = lerpAngle(sp.yaw, sp.tyaw, 0.24);
        if (sp.meta && sp.meta.self) selfSp = sp;
      }

      let camRot = 0;
      ctx.save();
      if (followLocal && selfSp) {
        const [sx, sy] = toCanvas(selfSp.x, selfSp.y, b, flipY, pad);
        const selfRad = ((flipY ? selfSp.yaw : -selfSp.yaw) * Math.PI) / 180;
        camRot = -Math.PI / 2 - selfRad;
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.scale(camZoom, camZoom);
        ctx.rotate(camRot);
        ctx.translate(-sx, -sy);
      } else if (camZoom !== 1 || camPanX !== 0 || camPanY !== 0) {
        ctx.translate(canvas.width / 2 + camPanX, canvas.height / 2 + camPanY);
        ctx.scale(camZoom, camZoom);
        ctx.translate(-canvas.width / 2, -canvas.height / 2);
      }

      if (showMapBg && mapImg) {
        ctx.save();
        ctx.globalAlpha = 0.92;
        ctx.drawImage(mapImg, pad, pad, canvas.width - pad * 2, canvas.height - pad * 2);
        ctx.restore();
      }

      ctx.strokeStyle = (showMapBg && mapImg) ? "rgba(255, 255, 255, 0.05)" : "#151f33";
      ctx.lineWidth = 1 / camZoom;
      for (let i = 0; i <= 8; i++) {
        const g = (canvas.width / 8) * i;
        ctx.beginPath(); ctx.moveTo(g, 0); ctx.lineTo(g, canvas.height); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, g); ctx.lineTo(canvas.width, g); ctx.stroke();
      }

      const nades = current.nades || [];
      for (const nd of nades) {
        if (!Array.isArray(nd.pos) || nd.pos.length < 2) continue;
        const [nx, ny] = toCanvas(nd.pos[0], nd.pos[1], b, flipY, pad);
        if (nd.type === "smoke") {
          ctx.fillStyle = "rgba(182, 200, 224, 0.32)";
          ctx.strokeStyle = "rgba(216, 232, 255, 0.7)";
          ctx.lineWidth = 1.5 / camZoom;
          ctx.beginPath();
          ctx.arc(nx, ny, 22, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (nd.type === "fire") {
          ctx.fillStyle = "rgba(255, 96, 36, 0.34)";
          ctx.strokeStyle = "rgba(255, 168, 56, 0.85)";
          ctx.lineWidth = 1.5 / camZoom;
          ctx.beginPath();
          ctx.arc(nx, ny, 19, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      if (showTrails) {
        const cutoff = Date.now() - 4500;
        for (const [key, pts] of trails.entries()) {
          while (pts.length && pts[0][2] < cutoff) pts.shift();
          if (pts.length < 2) continue;
          const sp = smoothPlayers.get(key);
          if (!sp) continue;
          const p = sp.meta;
          const rgb = p.self ? "79, 247, 168" : (p.enemy ? "255, 87, 115" : "72, 184, 255");
          for (let i = 1; i < pts.length; i++) {
            const alpha = (i / pts.length) * 0.45;
            const [x1, y1] = toCanvas(pts[i - 1][0], pts[i - 1][1], b, flipY, pad);
            const [x2, y2] = toCanvas(pts[i][0], pts[i][1], b, flipY, pad);
            ctx.strokeStyle = "rgba(" + rgb + ", " + alpha.toFixed(2) + ")";
            ctx.lineWidth = 2.2 / camZoom;
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
          }
        }
      }

      const localZ = Array.isArray(current.local_p) && current.local_p.length >= 3 ? current.local_p[2] : null;
      const mode = labelModeEl.value;
      const invZ = 1 / Math.sqrt(camZoom);

      for (const sp of smoothPlayers.values()) {
        const p = sp.meta;
        const [cx, cy] = toCanvas(sp.x, sp.y, b, flipY, pad);
        const rad = ((flipY ? sp.yaw : -sp.yaw) * Math.PI) / 180;
        const w = String(p.weapon || "");
        const isSniper = SNIPERS.has(w);

        if (showCones) {
          ctx.fillStyle = p.self
            ? "rgba(79, 247, 168, 0.17)"
            : (p.enemy ? "rgba(255, 87, 115, 0.17)" : "rgba(72, 184, 255, 0.15)");
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, 42 * invZ, rad - 0.34, rad + 0.34);
          ctx.closePath();
          ctx.fill();
        }

        ctx.strokeStyle = p.self
          ? "rgba(79, 247, 168, 0.92)"
          : (p.enemy ? "rgba(255, 87, 115, 0.92)" : "rgba(72, 184, 255, 0.88)");
        ctx.lineWidth = 2.2 * invZ;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(rad) * 20 * invZ, cy + Math.sin(rad) * 20 * invZ);
        ctx.stroke();

        const r = (p.self ? 10 : 9) * invZ;

        if (p.flashed) {
          ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
          ctx.lineWidth = 2.5 * invZ;
          ctx.beginPath();
          ctx.arc(cx, cy, r + 4 * invZ, 0, Math.PI * 2);
          ctx.stroke();
        } else if (isSniper) {
          ctx.strokeStyle = "#ffd36b";
          ctx.lineWidth = 2.2 * invZ;
          ctx.beginPath();
          ctx.arc(cx, cy, r + 3 * invZ, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = p.self ? "#4ff7a8" : (p.enemy ? "#ff5773" : "#48b8ff");
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#080c14";
        ctx.lineWidth = 1.8 * invZ;
        ctx.stroke();

        if (p.c4) {
          ctx.fillStyle = "#ffca57";
          ctx.beginPath();
          ctx.arc(cx + r * 0.75, cy - r * 0.75, 3.6 * invZ, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.save();
        ctx.translate(cx, cy);
        if (camRot !== 0) ctx.rotate(-camRot);

        const num = slotMap.get(p._key) || "";
        if (mode === "hltv" || mode === "weapon") {
          ctx.fillStyle = "#070b12";
          ctx.font = "800 " + (10 * invZ).toFixed(1) + "px Inter, system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(String(num), 0, 0.5 * invZ);
        }

        if (!p.self && localZ !== null) {
          const dz = sp.z - localZ;
          if (dz > 95 || dz < -95) {
            ctx.fillStyle = "#ffffff";
            ctx.font = "800 " + (10 * invZ).toFixed(1) + "px Inter, system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(dz > 0 ? "▲" : "▼", 14 * invZ, 0);
          }
        }

        let tagText = "";
        if (mode === "name") tagText = String(p.name || "Player") + " [" + String(p.hp ?? 0) + "]";
        else if (mode === "weapon" && w) tagText = w;
        else if (mode === "hltv" && isSniper) tagText = w;

        if (tagText) {
          const fs = 10.5 * invZ;
          ctx.font = "700 " + fs.toFixed(1) + "px Inter, system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "alphabetic";
          const tw = ctx.measureText(tagText).width;
          const bh = 15 * invZ;
          const by = -r - 5 * invZ;
          ctx.fillStyle = "rgba(8, 12, 20, 0.84)";
          ctx.fillRect(-tw / 2 - 4 * invZ, by - bh + 3 * invZ, tw + 8 * invZ, bh);
          ctx.fillStyle = isSniper && mode !== "name" ? "#ffd36b" : "#eaf2ff";
          ctx.fillText(tagText, 0, by);
        }

        ctx.restore();
      }

      if (Array.isArray(current.bomb) && current.bomb.length >= 2) {
        const [bx, by] = toCanvas(current.bomb[0], current.bomb[1], b, flipY, pad);
        const pulse = (10 + Math.sin(nowMs / 160) * 5) * invZ;
        ctx.strokeStyle = current.bomb_defusing ? "rgba(72, 229, 255, 0.9)" : "rgba(255, 196, 61, 0.85)";
        ctx.lineWidth = 2.2 * invZ;
        ctx.beginPath();
        ctx.arc(bx, by, pulse, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = current.bomb_defusing ? "#48e5ff" : "#ffc43d";
        ctx.beginPath();
        ctx.arc(bx, by, 6.5 * invZ, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(bx, by);
        if (camRot !== 0) ctx.rotate(-camRot);
        ctx.fillStyle = "#ffc43d";
        ctx.font = "800 " + (11 * invZ).toFixed(1) + "px Inter, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("C4", 0, -12 * invZ);
        ctx.restore();
      }

      ctx.restore();
      requestAnimationFrame(renderFrame);
    }

    setInterval(() => {
      if (!lastTs) {
        ageEl.textContent = "нет данных";
        ageEl.className = "pill warn";
        return;
      }
      const diff = Date.now() - lastTs;
      ageEl.textContent = (diff / 1000).toFixed(1) + "с";
      ageEl.className = diff < 2500 ? "pill ok" : "pill warn";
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
        try { applyIncoming(JSON.parse(ev.data)); } catch (_) {}
      };
    }

    updateHint();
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
          const prevBomb = latest.bomb;
          const nextBomb = Array.isArray(parsed.bomb) ? parsed.bomb : (parsed.bomb === null ? null : latest.bomb);
          let plantedAt = latest.bomb_planted_at || 0;
          if (nextBomb && !prevBomb) {
            plantedAt = Date.now();
          } else if (!nextBomb) {
            plantedAt = 0;
          }

          latest = {
            map: typeof parsed.map === "string" ? parsed.map : latest.map,
            time: typeof parsed.time === "number" ? parsed.time : latest.time,
            uid: parsed.uid ?? latest.uid,
            local_p: Array.isArray(parsed.local_p) ? parsed.local_p : latest.local_p,
            yaw: typeof parsed.yaw === "number" ? parsed.yaw : latest.yaw,
            players: Array.isArray(parsed.players) ? parsed.players : latest.players,
            bomb: nextBomb,
            bomb_left: typeof parsed.bomb_left === "number" ? parsed.bomb_left : (nextBomb ? null : null),
            bomb_defusing: Boolean(parsed.bomb_defusing),
            bomb_planted_at: plantedAt,
            nades: Array.isArray(parsed.nades) ? parsed.nades : [],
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
