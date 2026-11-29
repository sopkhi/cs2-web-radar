const http = require("http");

const PORT = Number(process.env.PORT) || 8787;
const TOKEN = (process.env.RADAR_TOKEN || "").trim();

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
    .pitem.self { border-left: 3px solid
