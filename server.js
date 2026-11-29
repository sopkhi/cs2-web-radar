const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");

const PORT = Number(process.env.PORT) || 8787;
const TOKEN = (process.env.RADAR_TOKEN || "").trim();
const STEAM_API_KEY = (process.env.STEAM_API_KEY || "").trim();
const MAPS_DIR = path.join(__dirname, "maps");

const MAP_BOUNDS = {
  de_mirage: {
    minX: -3230, maxX: 1890, minY: -3407, maxY: 1713, flipY: false,
    sites: { A: [-520, -1950], B: [-2020, 320] },
    callouts: [
      ["Т-спавн", "T Spawn", 1220, -120], ["КТ-спавн", "CT Spawn", -1660, -1960], ["Мид", "Mid", -480, -320],
      ["Окно", "Window", -1070, -700], ["Коннектор", "Connector", -640, -1080], ["Шорт", "Short", -1250, -250],
      ["Яма", "Ramp", 120, -1720], ["Палас", "Palace", 380, -2250], ["Джунгли", "Jungle", -1050, -1480],
      ["Лестница", "Stairs", -780, -1460], ["Апарты", "Apts", -1150, 740], ["Кухня", "Market", -1960, -760],
      ["Андер", "Underpass", -780, 120],
    ],
  },
  de_dust2: {
    minX: -2476, maxX: 2030, minY: -1267, maxY: 3239, flipY: false,
    sites: { A: [1150, 2520], B: [-1580, 2550] },
    callouts: [
      ["Т-спавн", "T Spawn", -420, -760], ["КТ-спавн", "CT Spawn", 120, 2240], ["Мид", "Mid", -380, 1180],
      ["Лонг", "Long", 1180, 960], ["Яма", "Pit", 1420, 420], ["Шорт", "Short", 340, 1520],
      ["Тёмка", "Upper Tuns", -1420, 1220], ["Нижняя", "Lower Tuns", -780, 1340], ["Кар", "Car", 1580, 1860],
      ["Гусь", "Goose", 1160, 2980],
    ],
  },
  de_inferno: {
    minX: -2087, maxX: 2931, minY: -1148, maxY: 3870, flipY: false,
    sites: { A: [2040, 420], B: [480, 2680] },
    callouts: [
      ["Т-спавн", "T Spawn", -1480, 380], ["КТ-спавн", "CT Spawn", 2320, 2060], ["Банан", "Banana", 420, 1680],
      ["Мид", "Mid", 760, 460], ["Апарты", "Apts", 1480, -240], ["Пит", "Pit", 2420, -80],
      ["Библиотека", "Library", 2520, 1080], ["Бойлер", "Boiler", 1420, 460], ["Арка", "Arch", 1840, 1360],
      ["Ковры", "Coffins", 1040, 2980],
    ],
  },
  de_nuke: {
    minX: -3453, maxX: 3715, minY: -4281, maxY: 2887, flipY: false, lowerZ: -495,
    sites: { A: [640, -960], B: [640, -960] },
    callouts: [
      ["Т-спавн", "T Spawn", -1920, -1080], ["КТ-спавн", "CT Spawn", 2480, -480], ["Улица", "Outside", 280, -2060],
      ["Рампа", "Ramp", 860, 280], ["Хат", "Hut", 220, -840], ["Скрипучка", "Squeaky", 320, -1240],
      ["Секрет", "Secret", 1480, -2040], ["Вент", "Vent", 780, -480],
    ],
  },
  de_overpass: {
    minX: -4831, maxX: 494, minY: -3544, maxY: 1781, flipY: false,
    sites: { A: [-2320, 740], B: [-1060, 120] },
    callouts: [
      ["Т-спавн", "T Spawn", -1420, -2880], ["КТ-спавн", "CT Spawn", -2320, 1180], ["Лонг", "Long", -3460, -460],
      ["Туалеты", "Toilets", -2540, -320], ["Коннектор", "Connector", -2120, -1180], ["Монстр", "Monster", -680, -680],
      ["Вода", "Water", -1240, -960], ["Шорт", "Short", -1380, -320], ["Хэвен", "Heaven", -1260, 560],
      ["Банк", "Bank", -2980, 960],
    ],
  },
  de_ancient: {
    minX: -2953, maxX: 2167, minY: -2956, maxY: 2164, flipY: false,
    sites: { A: [-1440, 800], B: [900, 620] },
    callouts: [
      ["Т-спавн", "T Spawn", -420, -2280], ["КТ-спавн", "CT Spawn", -220, 1740], ["Мид", "Mid", -280, -320],
      ["Пончик", "Donut", -780, 180], ["Кейв", "Cave", 380, 260], ["Храм", "Temple", -1180, 1460],
      ["Мейн", "Main", -1680, -180], ["Рампа", "Ramp", 1040, -380],
    ],
  },
  de_anubis: {
    minX: -2796, maxX: 2549, minY: -2017, maxY: 3328, flipY: false,
    sites: { A: [1100, 1520], B: [-1460, 1020] },
    callouts: [
      ["Т-спавн", "T Spawn", -240, -1420], ["КТ-спавн", "CT Spawn", -260, 2380], ["Мид", "Mid", -180, 720],
      ["Вода", "Canal", 420, 140], ["Коннектор", "Connector", -780, 460], ["Мейн", "Main", 1220, 480],
      ["Пэлас", "Palace", -1680, 180], ["Темпл", "Temple", -880, 1680],
    ],
  },
  de_vertigo: {
    minX: -3168, maxX: 928, minY: -2334, maxY: 1762, flipY: false, lowerZ: 11700,
    sites: { A: [-1260, -960], B: [-2060, 360] },
    callouts: [
      ["Т-спавн", "T Spawn", -1320, -1420], ["КТ-спавн", "CT Spawn", -1120, 860], ["Рампа", "Ramp", -620, -1240],
      ["Мид", "Mid", -1240, -80], ["Шорт", "Short", -480, -540], ["Хэвен", "Heaven", -1040, -320],
    ],
  },
  de_train: {
    minX: -2308, maxX: 1872, minY: -2102, maxY: 2078, flipY: false,
    sites: { A: [520, -240], B: [-280, -1420] },
    callouts: [
      ["Т-спавн", "T Spawn", -1580, 1180], ["КТ-спавн", "CT Spawn", 1220, -1260], ["Иви", "Ivy", 1080, 740],
      ["Попдог", "Popdog", -480, 120], ["Мейн", "Main", -280, 620], ["Коннектор", "Connector", 680, -1040],
    ],
  },
  de_cache: {
    minX: -2000, maxX: 3632, minY: -2382, maxY: 3250, flipY: false,
    sites: { A: [140, 1480], B: [120, -1250] },
    callouts: [
      ["Т-спавн", "T Spawn", 2720, 120], ["КТ-спавн", "CT Spawn", -1180, 240], ["Мид", "Mid", 580, 180],
      ["Мейн", "Main", 880, 1420], ["Вент", "Vent", 420, -480], ["Квад", "Quad", -180, 1860],
    ],
  },
  cs_office: { minX: -1838, maxX: 2360, minY: -2340, maxY: 1858, flipY: false },
  cs_italy:  { minX: -2647, maxX: 2063, minY: -2118, maxY: 2592, flipY: false },
};

const REMOTE_MAP_SOURCES = [
  (m, lower) => "https://raw.githubusercontent.com/ghostcap-gaming/cs2-map-images/main/cs2/radars/" + m + (lower ? "_lower" : "") + "_radar_psd.png",
  (m, lower) => "https://raw.githubusercontent.com/akiver/cs-demo-manager/main/static/images/maps/cs2/" + m + (lower ? "/radar_lower.png" : "/radar.png"),
  (m, lower) => "https://cdn.jsdelivr.net/gh/akiver/cs-demo-manager@main/static/images/maps/cs2/" + m + (lower ? "/radar_lower.png" : "/radar.png"),
  (m, lower) => "https://raw.githubusercontent.com/boltgolt/boltobserv/master/src/maps/" + m + (lower ? "/radar_lower.png" : "/radar.png"),
  (m, lower) => "https://cdn.jsdelivr.net/gh/boltgolt/boltobserv@master/src/maps/" + m + (lower ? "/radar_lower.png" : "/radar.png"),
  (m, lower) => "https://raw.githubusercontent.com/pnxenopoulos/awpy/main/awpy/data/map/" + m + (lower ? "_lower.png" : ".png"),
  (m, lower) => "https://raw.githubusercontent.com/akiver/cs-demo-manager/main/static/images/maps/csgo/" + m + (lower ? "/radar_lower.png" : "/radar.png"),
];

const mapCache = new Map();
const mapInFlight = new Map();
const avatarCache = new Map();
const avatarInFlight = new Map();
const rooms = new Map();

let renderedHtmlCache = "";
let killSeq = 1;

function sanitizeRoom(raw) {
  const s = String(raw || "").toLowerCase().trim().replace(/[^a-z0-9_-]/g, "").slice(0, 24);
  return s || "public";
}

function getRoom(roomId) {
  const id = sanitizeRoom(roomId);
  let r = rooms.get(id);
  if (!r) {
    r = {
      id,
      latest: {
        map: "-",
        time: 0,
        uid: 0,
        local_team: 0,
        local_p: null,
        yaw: 0,
        players: [],
        bomb: null,
        bomb_dropped: null,
        bomb_left: null,
        bomb_defusing: false,
        bomb_planted_at: 0,
        score_ct: null,
        score_t: null,
        round_num: null,
        round_left: null,
        freezetime: false,bomb: null,
        bomb_dropped: null,
        bomb_left: null,
        bomb_defusing: false,
        bomb_defuse_left: null,
        bomb_can_defuse: null,
        bomb_planting: null,
        bomb_planted_at: 0,
        score_ct: null,
        score_t: null,
        round_num: null,
        round_left: null,
        freezetime: false,
        nades: [],
        dropped_weapons: [],
        shots_ev: [],
        round_reset_at: 0,
        killfeed: [],
        viewers: 0,
      },
      lastUpdateAt: 0,
      lastActiveAt: Date.now(),
      packetCount: 0,
      clients: new Set(),
      nadeTracker: new Map(),
      prevPlayers: new Map(),
      killfeed: [],
      seenKillIds: new Set(),
      prevRoundNum: null,
      prevFreezetime: false,
      prevRoundResetAt: 0,
        nades: [],
        killfeed: [],
        viewers: 0,
      },
      lastUpdateAt: 0,
      lastActiveAt: Date.now(),
      packetCount: 0,
      clients: new Set(),
      nadeTracker: new Map(),
      prevPlayers: new Map(),
      killfeed: [],
      prevRoundNum: null,
      prevFreezetime: false,
      cachedTickJson: "",
      cachedFullJson: "",
      cachedSseFrame: "",
    };
    rebuildRoomCache(r);
    rooms.set(id, r);
  }
  r.lastActiveAt = Date.now();
  return r;
}

function rebuildRoomCache(r) {
  r.latest.viewers = r.clients.size;
  r.latest.killfeed = r.killfeed;
  r.cachedTickJson = JSON.stringify({
    room: r.id,
    state: r.latest,
    updatedAt: r.lastUpdateAt,
    packets: r.packetCount,
  });
  r.cachedFullJson = JSON.stringify({
    room: r.id,
    state: r.latest,
    updatedAt: r.lastUpdateAt,
    packets: r.packetCount,
    mapBounds: MAP_BOUNDS,
  });
  r.cachedSseFrame = "data: " + r.cachedTickJson + "\n\n";
}

function broadcastRoom(r) {
  if (!r.clients.size) return;
  for (const res of r.clients) {
    if (res.destroyed || res.writableEnded) {
      r.clients.delete(res);
      continue;
    }
    try {
      res.write(r.cachedSseFrame);
    } catch (_) {
      r.clients.delete(res);
    }
  }
}

setInterval(() => {
  const now = Date.now();
  for (const [id, r] of rooms.entries()) {
    for (const res of r.clients) {
      if (res.destroyed || res.writableEnded) {
        r.clients.delete(res);
        continue;
      }
      try {
        res.write(": ping\n\n");
      } catch (_) {
        r.clients.delete(res);
      }
    }
    if (id !== "public" && r.clients.size === 0 && (now - r.lastActiveAt) > 1800000) {
      rooms.delete(id);
    }
  }
}, 15000);

function pickNumber() {
  for (let i = 0; i < arguments.length; i++) {
    const v = arguments[i];
    if (typeof v === "number" && Number.isFinite(v)) return v;
  }
  return null;
}

function pickPos() {
  for (let i = 0; i < arguments.length; i++) {
    const v = arguments[i];
    if (Array.isArray(v) && v.length >= 2) return v;
    if (v && typeof v === "object" && typeof v.x === "number" && typeof v.y === "number") {
      return [v.x, v.y, typeof v.z === "number" ? v.z : 0];
    }
  }
  return null;
}

function normalizeNadeType(raw) {
  if (typeof raw === "number") {
    if (raw === 45) return "smoke";
    if (raw === 44) return "he";
    if (raw === 43) return "flash";
    if (raw === 46) return "molotov";
    if (raw === 48) return "incendiary";
    if (raw === 47) return "decoy";
    return "unknown";
  }
  const s = String(raw || "").toLowerCase().trim();
  if (!s) return "unknown";
  if (s.includes("smoke") || s === "sm" || s === "smk") return "smoke";
  if (s.includes("inferno") || s.includes("fire") || s.includes("burn")) return "fire";
  if (s.includes("molotov") || s.includes("molo") || s === "ml") return "molotov";
  if (s.includes("inc") || s === "in") return "incendiary";
  if (s.includes("flash") || s === "fl") return "flash";
  if (s.includes("decoy") || s === "dc") return "decoy";
  if (s.includes("he") || s.includes("frag") || s.includes("explos")) return "he";
  return "unknown";
}

function processRoomNades(r, parsed) {
  const now = Date.now();
  const out = [];
  const rawList = Array.isArray(parsed.nades)
    ? parsed.nades
    : (Array.isArray(parsed.grenades) ? parsed.grenades : (Array.isArray(parsed.projectiles) ? parsed.projectiles : []));

  const items = [];
  for (let i = 0; i < rawList.length; i++) {
    const nd = rawList[i];
    if (!nd || typeof nd !== "object") continue;
    const pos = pickPos(nd.pos, nd.origin, nd);
    if (!pos) continue;

    const rawType = nd.type ?? nd.kind ?? nd.nade_type ?? nd.name ?? nd.class ?? nd.classname ?? nd.weapon ?? nd.item_id;
    const rawStr = String(rawType || "").toLowerCase();
    const type = normalizeNadeType(rawType);

    let flying;
    if (
      nd.popped === true || nd.active === true || nd.detonated === true ||
      nd.did_smoke === true || nd.bloomed === true || nd.is_active === true ||
      nd.state === "active" || nd.state === "popped" || nd.state === "cloud" || nd.state === "smoke" ||
      rawStr.includes("cloud") || rawStr.includes("active") || rawStr.includes("pop") || rawStr.includes("effect")
    ) {
      flying = false;
    } else if (typeof nd.flying === "boolean") {
      flying = nd.flying;
    } else if (typeof nd.in_air === "boolean") {
      flying = nd.in_air;
    } else if (type === "smoke" || type === "fire") {
      flying = false;
    } else {
      flying = true;
    }

    items.push({
      id: nd.items.push({
      id: nd.id ?? nd.ent_id ?? nd.index ?? null,
      type,
      pos,
      flying,
      radius: pickNumber(nd.radius),
      time_left: pickNumber(nd.time_left, nd.left, nd.duration_left),
      points: Array.isArray(nd.points) ? nd.points.slice(0, 32) : null,
    });id ?? nd.ent_id ?? nd.index ?? null,
      type,
      pos,
      flying,
      radius: pickNumber(nd.radius),
      time_left: pickNumber(nd.time_left, nd.left, nd.duration_left),
    });
  }

  if (Array.isArray(parsed.smokes)) {
    for (let i = 0; i < parsed.smokes.length; i++) {
      const s = parsed.smokes[i];
      const pos = pickPos(s && s.pos, s && s.origin, s);
      if (!pos) continue;
      items.push({
        id: (s && (s.id ?? s.ent_id)) ?? null,
        type: "smoke",
        pos,
        flying: false,
        radius: pickNumber(s && s.radius),
        time_left: pickNumber(s && s.time_left, s && s.left),
      });
    }
  }

  const fireArr = Array.isArray(parsed.fires) ? parsed.fires : (Array.isArray(parsed.infernos) ? parsed.infernos : null);
  if (fireArr) {
    for (let i = 0; i < fireArr.length; i++) {
      const f = fireArr[i];
      const pos = pickPos(f && f.pos, f && f.origin, f);
      if (!pos) continue;
      items.push({
        id: (f && (f.id ?? f.ent_id)) ?? null,
        type: "fire",
        pos,
        flying: false,
        radius: pickNumber(f && f.radius),
        time_left: pickNumber(f && f.time_left, f && f.left),
      });
    }
  }

  const matchedKeys = new Set();

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const isZoneType = it.type === "smoke" || it.type === "fire" || ((it.type === "molotov" || it.type === "incendiary") && !it.flying);
    let trackKey = null;
    let tr = null;

    if (isZoneType) {
      const bucket = it.type === "smoke" ? "smoke" : "fire";
      if (it.id !== null) {
        const directKey = bucket + ":id:" + String(it.id);
        if (r.nadeTracker.has(directKey)) {
          trackKey = directKey;
          tr = r.nadeTracker.get(directKey);
        }
      }
      if (!tr) {
        let bestDist = 140;
        for (const [k, cand] of r.nadeTracker.entries()) {
          if (cand.bucket !== bucket || matchedKeys.has(k)) continue;
          const d = Math.hypot(it.pos[0] - cand.x, it.pos[1] - cand.y);
          if (d < bestDist) {
            bestDist = d;
            trackKey = k;
            tr = cand;
          }
        }
      }

      if (!tr) {
        trackKey = bucket + ":" + (it.id !== null ? ("id:" + String(it.id)) : (now + "_" + i));
        const dur = bucket === "smoke" ? 18.0 : 7.0;
        tr = {
          bucket,
          x: it.pos[0],
          y: it.pos[1],
          movedAt: now,
          lastSeenAt: now,
          poppedAt: it.flying ? 0 : now,
          duration: dur,
        };
        r.nadeTracker.set(trackKey, tr);
      } else {
        const d = Math.hypot(it.pos[0] - tr.x, it.pos[1] - tr.y);
        if (d >= 10) {
          tr.x = it.pos[0];
          tr.y = it.pos[1];
          tr.movedAt = now;
        }
        tr.lastSeenAt = now;
        if (!it.flying && !tr.poppedAt) {
          tr.poppedAt = now;
        } else if (bucket === "smoke" && !tr.poppedAt && (now - tr.movedAt) >= 450) {
          tr.poppedAt = now;
        }
      }

      matchedKeys.add(trackKey);
      const isPopped = Boolean(tr.poppedAt);
      const finalFlying = isPopped ? false : it.flying;
      let timeLeft = it.time_left;
      if (isPopped && timeLeft === null) {
        timeLeft = Math.max(0, Math.round((tr.duration - (now - tr.poppedAt) / 1000) * 10) / 10);
      }

      out.push({
        id: it.id ?? trackKey,
        type: it.type,
        pos: it.pos,out.push({
        id: it.id ?? trackKey,
        type: it.type,
        pos: it.pos,
        flying: finalFlying,
        radius: it.radius,
        time_left: timeLeft,
        duration: tr.duration,
        points: it.points || null,
      });
        flying: finalFlying,
        radius: it.radius,
        time_left: timeLeft,
        duration: tr.duration,
      });
    } else {
      out.push({
        id: it.id ?? (it.type + ":" + i),
        type: it.type,
        pos: it.pos,
        flying: it.flying,
        radius: it.radius,
        time_left: it.time_left,
        duration: null,
      });
    }
  }

  for (const [k, tr] of r.nadeTracker.entries()) {
    if ((now - tr.lastSeenAt) > 1600) {
      r.nadeTracker.delete(k);
    }
  }

  return out;
}

function updateRoomKillfeed(r, players) {function mergeRoomEventKills(r, killsEv) {
  if (!Array.isArray(killsEv) || !killsEv.length) return;
  const now = Date.now();
  for (let i = killsEv.length - 1; i >= 0; i--) {
    const k = killsEv[i];
    if (!k || typeof k !== "object" || !k.victim) continue;
    const eid = "ev:" + String(k.id ?? (String(k.killer || "") + ":" + String(k.victim) + ":" + String(k.at || "")));
    if (r.seenKillIds.has(eid)) continue;
    r.seenKillIds.add(eid);
    if (r.seenKillIds.size > 200) {
      const first = r.seenKillIds.values().next().value;
      if (first) r.seenKillIds.delete(first);
    }
    const vName = String(k.victim);
    r.killfeed = r.killfeed.filter((ex) => !(ex.victim === vName && !ex.fromEvent && (now - ex.at) < 4000));
    r.killfeed.unshift({
      id: killSeq++,
      fromEvent: true,
      killer: String(k.killer || ""),
      killerTeam: typeof k.killer_team === "number" ? k.killer_team : 0,
      killerEnemy: false,
      victim: vName,
      victimTeam: typeof k.victim_team === "number" ? k.victim_team : 0,
      victimEnemy: false,
      weapon: String(k.weapon || ""),
      headshot: Boolean(k.headshot),
      penetrated: Boolean(k.penetrated),
      noscope: Boolean(k.noscope),
      thrusmoke: Boolean(k.thrusmoke),
      at: now,
    });
  }
  r.killfeed = r.killfeed.filter((k) => (now - k.at) < 16000).slice(0, 6);
}

function updateRoomKillfeed(r, players) {
  const now = Date.now();
  const victims = [];
  const killers = [];
  let respawns = 0;

  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    if (!p || typeof p !== "object") continue;
    const key = (p.self ? "self:" : (p.enemy ? "en:" : "tm:")) + String(p.name || i);
    const alive = p.alive !== false;
    const kills = typeof p.kills === "number" ? p.kills : null;
    const prev = r.prevPlayers.get(key);

    if (prev) {
      if (prev.alive && !alive) {
        victims.push({
          name: String(p.name || "Player"),
          team: typeof p.team === "number" ? p.team : 0,
          enemy: Boolean(p.enemy),
        });
      } else if (!prev.alive && alive) {
        respawns += 1;
      }

      if (kills !== null && prev.kills !== null && kills > prev.kills) {
        const diff = Math.min(3, kills - prev.kills);
        const w = String(p.weapon || (Array.isArray(p.weapons) && p.weapons[0]) || "");
        for (let c = 0; c < diff; c++) {
          killers.push({
            name: String(p.name || "Player"),
            team: typeof p.team === "number" ? p.team : 0,
            enemy: Boolean(p.enemy),
            weapon: w,
          });
        }
      }
    }

    r.prevPlayers.set(key, {
      alive,
      kills,
      name: String(p.name || "Player"),
    });
  }

  if (respawns >= 3) {
    r.killfeed = [];
    return;
  }

  if (victims.length > 0 && victims.length <= 5) {
    for (let i = 0; i < victimif (victims.length > 0 && victims.length <= 5) {
    for (let i = 0; i < victims.length; i++) {
      const v = victims[i];
      if (r.killfeed.some((ex) => ex.fromEvent && ex.victim === v.name && (now - ex.at) < 3500)) {
        continue;
      }
      let killer = null;s.length; i++) {
      const v = victims[i];
      let killer = null;
      for (let j = 0; j < killers.length; j++) {
        if (killers[j] && killers[j].name !== v.name && (killers[j].team === 0 || v.team === 0 || killers[j].team !== v.team)) {
          killer = killers[j];
          killers[j] = null;
          break;
        }
      }
      r.killfeed.unshift({
        id: killSeq++,
        killer: killer ? killer.name : "",
        killerTeam: killer ? killer.team : 0,
        killerEnemy: killer ? killer.enemy : false,
        victim: v.name,
        victimTeam: v.team,
        victimEnemy: v.enemy,
        weapon: killer ? killer.weapon : "",
        at: now,
      });
    }
  }

  r.killfeed = r.killfeed.filter((k) => (now - k.at) < 16000).slice(0, 6);
}

function fetchBinary(url, redirectsLeft) {
  return new Promise((resolve) => {
    const mod = url.startsWith("https://") ? https : http;
    const req = mod.get(
      url,
      {
        headers: { "User-Agent": "cs2-web-radar/5.2" },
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
          if (total > 10 * 1024 * 1024) {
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

function readLocalMap(cacheKey) {
  const exts = [
    [".png", "image/png"],
    [".jpg", "image/jpeg"],
    [".jpeg", "image/jpeg"],
    [".webp", "image/webp"],
  ];
  for (const [ext, ct] of exts) {
    const filePath = path.join(MAPS_DIR, cacheKey + ext);
    try {
      if (fs.existsSync(filePath)) {
        return { buf: fs.readFileSync(filePath), contentType: ct };
      }
    } catch (_) {}
  }
  return null;
}

async function resolveMapImage(baseMap, isLower) {
  const cacheKey = isLower ? (baseMap + "_lower") : baseMap;
  const local = readLocalMap(cacheKey);
  if (local) return local;

  const cached = mapCache.get(cacheKey);
  if (cached) {
    if (cached.ok) return cached.data;
    if (Date.now() - cached.at < 300000) return null;
  }

  if (mapInFlight.has(cacheKey)) {
    return mapInFlight.get(cacheKey);
  }

  const job = (async () => {
    for (const makeUrl of REMOTE_MAP_SOURCES) {
      const result = await fetchBinary(makeUrl(baseMap, isLower), 3);
      if (result) {
        mapCache.set(cacheKey, { ok: true, data: result, at: Date.now() });
        return result;
      }
    }
    mapCache.set(cacheKey, { ok: false, data: null, at: Date.now() });
    return null;
  })();

 mapInFlight.set(cacheKey, job);
  try {
    return await job;
  } finally {
    mapInFlight.delete(cacheKey);
  }
}

function fetchText(url, redirectsLeft) {
  return new Promise((resolve) => {
    const mod = url.startsWith("https://") ? https : http;
    const req = mod.get(
      url,
      {
        headers: { "User-Agent": "cs2-web-radar/5.3" },
        timeout: 6000,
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
          resolve(fetchText(nextUrl, redirectsLeft - 1));
          return;
        }
        if (res.statusCode !== 200) {
          res.resume();
          resolve("");
          return;
        }
        const chunks = [];
        let total = 0;
        res.on("data", (c) => {
          total += c.length;
          if (total > 512 * 1024) {
            req.destroy();
            resolve("");
            return;
          }
          chunks.push(c);
        });
        res.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
      }
    );
    req.on("timeout", () => {
      req.destroy();
      resolve("");
    });
    req.on("error", () => resolve(""));
  });
}

function extractXmlTag(xml, tag) {
  const re = new RegExp("<" + tag + ">\\s*(?:<!\\[CDATA\\[)?([^<\\]]+)(?:\\]\\]>)?\\s*</" + tag + ">", "i");
  const m = xml.match(re);
  return m ? m[1].trim() : "";
}

async function findAvatarUrl(steamId) {
  if (STEAM_API_KEY) {
    const apiUrl = "https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v0002/?key=" +
      encodeURIComponent(STEAM_API_KEY) + "&steamids=" + steamId;
    const raw = await fetchText(apiUrl, 2);
    if (raw) {
      try {
        const data = JSON.parse(raw);
        const p = data && data.response && data.response.players && data.response.players[0];
        if (p) {
          const u = p.avatarfull || p.avatarmedium || p.avatar || "";
          if (u.startsWith("http")) return u;
        }
      } catch (_) {}
    }
  }

  const xml = await fetchText("https://steamcommunity.com/profiles/" + steamId + "/?xml=1", 3);
  if (xml) {
    const u = extractXmlTag(xml, "avatarFull") || extractXmlTag(xml, "avatarMedium") || extractXmlTag(xml, "avatarIcon");
    if (u.startsWith("http")) return u;
  }

  return "";
}

async function resolveAvatarImage(steamId) {
  const cached = avatarCache.get(steamId);
  if (cached) {
    const ttl = cached.ok ? 21600000 : 300000;
    if (Date.now() - cached.at < ttl) return cached.data;
  }

  if (avatarInFlight.has(steamId)) {
    return avatarInFlight.get(steamId);
  }

  const job = (async () => {
    const imgUrl = await findAvatarUrl(steamId);
    const result = imgUrl ? await fetchBinary(imgUrl, 3) : null;
    if (avatarCache.size > 400) {
      const oldestKey = avatarCache.keys().next().value;
      if (oldestKey) avatarCache.delete(oldestKey);
    }
    avatarCache.set(steamId, { ok: Boolean(result), data: result, at: Date.now() });
    return result;
  })();

  avatarInFlight.set(steamId, job);
  try {
    return await job;
  } finally {
    avatarInFlight.delete(steamId);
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
      background: radial-gradient(circle at 50% 0%, #131f35 0%, #070a10 70%);
      color: #e6eefb;
      min-height: 100vh;
      padding: 12px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
    }
    body.clean-mode {
      padding: 6px;
      background: #06090f;
      overflow: hidden;
      height: 100vh;
      justify-content: center;
    }
    body.clean-mode .bar,
    body.clean-mode .tune-bar,
    body.clean-mode .room-bar,
    body.clean-mode .sidebar {
      display: none !important;
    }
    body.clean-mode .layout {
      max-width: 100%;
      width: 100%;
      height: calc(100vh - 12px);
      grid-template-columns: 1fr;
      align-items: center;
      justify-items: center;
    }
    body.clean-mode .stage {
      width: 100%;
      height: 100%;
      max-height: calc(100vh - 12px);
      padding: 4px;
      align-items: center;
      border-radius: 10px;
    }
    body.clean-mode canvas {
      max-width: min(calc(100vw - 24px), calc(100vh - 24px));
      max-height: calc(100vh - 24px);
      width: auto;
      height: 100%;
    }
    body.clean-mode .c4bar-wrap.show {
      position: fixed;
      top: 12px;
      left: 50%;
      transform: translateX(-50%);
      width: min(560px, calc(100vw - 24px));
      z-index: 30;
    }
    .bar, .tune-bar, .room-bar {
      width: 100%;
      max-width: 1280px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 10px;
      padding: 9px 14px;
      background: rgba(13, 18, 29, 0.94);
      border: 1px solid #24324e;
      border-radius: 12px;
      box-shadow: 0 8px 28px rgba(0, 0, 0, 0.35);
      font-size: 12px;
    }
    .tune-bar, .room-bar { display: none; padding: 8px 14px; gap: 10px 14px; }
    .tune-bar.show, .room-bar.show { display: flex; }
    .tune-item {
      display: flex;
      align-items: center;
      gap: 6px;
      color: #a9bde0;
      font-size: 12px;
      font-weight: 600;
    }
    .tune-item input[type="range"] {
      width: 90px;
      accent-color: #48e5ff;
      cursor: pointer;
    }
    .room-input {
      background: #0d1422;
      color: #e6eefb;
      border: 1px solid #2d3d5e;
      border-radius: 7px;
      padding: 5px 9px;
      font-size: 12px;
      font-weight: 700;
      width: 140px;
      outline: none;
    }
    .room-input:focus { border-color: #48e5ff; }
    .room-hint { color: #8ea5cc; font-size: 11px; }
    .brand {
      font-weight: 800;
      letter-spacing: 0.08em;
      color: #48e5ff;
      text-shadow: 0 0 12px rgba(72, 229, 255, 0.45);
      font-size: 13px;
    }
    .sep { width: 1px; height: 18px; background: #263350; }
    select, button {
      background: #161f33;
      color: #e6eefb;
      border: 1px solid #2d3d5e;
      border-radius: 7px;
      padding: 5px 9px;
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
      background: rgba(72, 229, 255, 0.12);
    }
    .pill {
      padding: 3px 9px;
      border-radius: 999px;
      background: #141d2f;
      border: 1px solid #2a3958;
      font-weight: 600;
      font-size: 11px;
    }
    .ok { color: #4ff7a8; border-color: rgba(79, 247, 168, 0.4); }
    .warn { color: #ffca57; border-color: rgba(255, 202, 87, 0.4); }
    .err { color: #ff647c; border-color: rgba(255, 100, 124, 0.4); }
    .c4bar-wrap {
      width: 100%;
      max-width: 1280px;
      display: none;
      align-items: center;
      gap: 12px;
      padding: 8px 14px;
      background: rgba(34, 21, 14, 0.94);
      border: 1px solid rgba(255, 184, 56, 0.6);
      border-radius: 10px;
      box-shadow: 0 0 22px rgba(255, 174, 43, 0.2);
    }
    .c4bar-wrap.show { display: flex; }
    .c4-tag { font-weight: 800; font-size: 12px.c4bar-wrap.show { display: flex; }
    .c4bar-wrap.defuse-ok { border-color: rgba(79, 247, 168, 0.78); background: rgba(12, 34, 28, 0.94); }
    .c4bar-wrap.defuse-no { border-color: rgba(255, 87, 115, 0.82); background: rgba(38, 14, 20, 0.94); }
    .c4bar-wrap.planting { border-color: rgba(255, 202, 87, 0.72); background: rgba(34, 26, 12, 0.94); }
    .c4-tag { font-weight: 800; font-size: 12px; letter-spacing: 0.06em; color: #ffca57; white-space: nowrap; }
    .c4-tracks { flex: 1; display: flex; flex-direction: column; gap: 4px; }
    .c4-track { width: 100%; height: 8px; background: #231813; border-radius: 999px; overflow: hidden; }
    .c4-fill { height: 100%; width: 100%; background: linear-gradient(90deg, #ff5773, #ffb838); transition: width 0.1s linear; }
    .c4-def-track { width: 100%; height: 6px; background: #141e2e; border-radius: 999px; overflow: hidden; display: none; }
    .c4-def-track.show { display: block; }
    .c4-def-fill { height: 100%; width: 0%; background: #4ff7a8; transition: width 0.1s linear; }
    .c4-def-badge { display: none; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 800; white-space: nowrap; }
    .c4-def-badge.show { display: inline-block; }
    .c4-def-badge.ok { background: rgba(79, 247, 168, 0.18); color: #4ff7a8; border: 1px solid rgba(79, 247, 168, 0.55); }
    .c4-def-badge.no { background: rgba(255, 87, 115, 0.2); color: #ff6b84; border: 1px solid rgba(255, 87, 115, 0.6); }
    .c4-time { font-weight: 800; font-size: 14px; min-width: 58px; text-align: right; color: #fff; }; letter-spacing: 0.06em; color: #ffca57; white-space: nowrap; }
    .c4-track { flex: 1; height: 8px; background: #231813; border-radius: 999px; overflow: hidden; }
    .c4-fill { height: 100%; width: 100%; background: linear-gradient(90deg, #ff5773, #ffb838); transition: width 0.1s linear; }
    .c4-time { font-weight: 800; font-size: 14px; min-width: 58px; text-align: right; color: #fff; }
    .layout {
      width: 100%;
      max-width: 1280px;
      display: grid;
      grid-template-columns: minmax(0, 1fr) 395px;
      gap: 12px;
      align-items: start;
    }
    @media (max-width: 1060px) {
      .layout { grid-template-columns: 1fr; }
    }
    .stage {
      position: relative;
      background: rgba(10, 14, 22, 0.98);
      border: 1px solid #24324e;
      border-radius: 14px;
      padding: 8px;
      display: flex;
      justify-content: center;
      box-shadow: 0 14px 36px rgba(0, 0, 0, 0.48);
      overflow: hidden;
    }
    canvas {
      width: 100%;
      max-width: 840px;
      height: auto;
      aspect-ratio: 1 / 1;
      display: block;
      background: #090d16;
      border-radius: 10px;
      cursor: grab;
      touch-action: none;
    }
    canvas:active { cursor: grabbing; }
    .stage-hint {
      position: absolute;
      left: 16px;
      bottom: 16px;
      padding: 4px 8px;
      border-radius: 6px;
      background: rgba(8, 12, 20, 0.78);
      border: 1px solid rgba(56, 76, 114, 0.48);
      font-size: 11px;
      color: #93abd1;
      pointer-events: none;
    }
    .clean-hud {
      display: none;
      position: absolute;
      left: 16px;
      top: 16px;
      padding: 6px 11px;
      border-radius: 9px;
      background: rgba(9, 13, 22, 0.84);
      border: 1px solid rgba(72, 229, 255, 0.35);
      align-items: center;
      gap: 10px;
      font-size: 12px;
      font-weight: 800;
      z-index: 20;
      pointer-events: none;
    }
    body.clean-mode .clean-hud { display: flex; }
    .clean-actions {
      display: none;
      position: absolute;
      right: 16px;
      bottom: 16px;
      gap: 6px;
      z-index: 25;
    }
    body.clean-mode .clean-actions { display: flex; }
    .killfeed {
      position: absolute;
      top: 14px;
      right: 14px;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 5px;
      pointer-events: none;
      z-index: 18;
      max-width: 310px;
    }
    .kf-row {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 9px;
      border-radius: 7px;
      background: rgba(9, 13, 22, 0.84);
      border: 1px solid rgba(56, 76, 114, 0.6);
      font-size: 11px;
      font-weight: 700;
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35);
      white-space: nowrap;
    }
    .kf-ct { color: #63bdff; }
    .kf-t { color: #f7c052; }
    .kf-en { color: #ff6b84; }
    .kf-wep {
      padding: 1px 5px;
      border-radius: 4px;
      background: #1b263d;
      color: #dbe8ff;
      font-size: 10px;
      font-weight: 800;
    }
    .kf-skull { color: #ff6b84; font-weight: 900; }
    .sidebar {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .match-box {
      background: rgba(13, 18, 29, 0.96);
      border: 1px solid #24324e;
      border-radius: 12px;
      padding: 10px 14px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .match-top {
      display: grid;
      grid-template-columns: 1fr auto 1fr;
      align-items: center;
      gap: 8px;
    }
    .m-score { font-size: 26px; font-weight: 900; line-height: 1; letter-spacing: -0.02em; }
    .m-score.ct { color: #5eb8ff; text-align: left; }
    .m-score.t { color: #f5b947; text-align: right; }
    .m-center { display: flex; flex-direction: column; align-items: center; gap: 2px; }
    .m-clock {
      font-size: 17px;
      font-weight: 800;
      padding: 3px 10px;
      border-radius: 7px;
      background: #141d30;
      border: 1px solid #2a3a5c;
      color: #f0f6ff;
      font-variant-numeric: tabular-nums;
    }
    .m-clock.freeze { color: #6be7ff; border-color: rgba(107, 231, 255, 0.55); background: rgba(72, 229, 255, 0.12); }
    .m-clock.low { color: #ff647c; border-color: rgba(255, 100, 124, 0.55); }
    .m-round { font-size: 10px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #7d93ba; }
    .scorecard {
      display: grid;
      grid-template-columns: 1fr auto 1fr;
      align-items: center;
      gap: 8px;
      padding-top: 8px;
      border-top: 1px solid #1e2a42;
    }
    .sc-side { display: flex; flex-direction: column; gap: 2px; }
    .sc-side.right { align-items: flex-end; text-align: right; }
    .sc-label { font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; }
    .sc-label.ct { color: #5eb8ff; }
    .sc-label.t { color: #f5b947; }
    .sc-num { font-size: 16px; font-weight: 800; line-height: 1.1; }
    .sc-ct { color: #5eb8ff; }
    .sc-t { color: #f5b947; }
    .sc-bank { font-size: 11px; font-weight: 700; color: #67f2b0; }
    .sc-vs { font-size: 10px; font-weight: 800; color: #617496; letter-spacing: 0.1em; text-align: center; }
    .team-box {
      background: rgba(13, 18, 29, 0.94);
      border: 1px solid #24324e;
      border-radius: 12px;
      padding: 10px;
      display: flex;
      flex-direction: column;
      gap: 7px;
    }
    .team-box.ct { border-top: 2px solid #4fa8ff; }
    .team-box.t { border-top: 2px solid #f5b544; }
    .team-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 11px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      padding: 0 2px;
    }
    .team-head.ct { color: #6cc0ff; }
    .team-head.t { color: #f7c259; }
    .buy-badge {
      padding: 2px 7px;
      border-radius: 999px;
      font-size: 10px;
      background: #172136;
      border: 1px solid #2c3e61;
      color: #d4e2f7;
    }
    .plist { display: flex; flex-direction: column; gap: 6px; }
    .pitem {
      background: #0f1523;
      border: 1px solid #1f2b42;
      border-radius: 9px;
      padding: 7px 9px;
      display: flex;
      flex-direction: column;
      gap: 5px;
      font-size: 12px;
      cursor: pointer;
      transition: border-color 0.14s, background 0.14s, opacity 0.14s;
    }
    .pitem:hover { border-color: #48e5ff; background: #141d30; }
    .pitem.pinned { border-color: #48e5ff; box-shadow: 0 0 0 1px rgba(72, 229, 255, 0.45); }
    .pitem.ct { border-left: 3px solid #4fa8ff; }
    .pitem.t { border-left: 3px solid #f5b544; }
    .pitem.enemy-mode { border-left: 3px solid #ff5773; }
    .pitem.self { border-left: 3px solid #4ff7a8; background: rgba(19, 39, 37, 0.52); }
    .pitem.dead { opacity: 0.4; filter: grayscale(0.6); }
    .prow { display: flex; justify-content: space-between; align-items: center; gap: 6px; }
    .p-id-wrap { display: flex; align-items: center; gap: 6px; min-width: 0; }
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
    .pnum.ct { background: #4fa8ff; }
    .pnum.t { background: #f5b544; }
    .pnum.enemy-mode { background: #ff5773; }
    .pnum.self { background: #4ff7a8; }
    .pnum.dead { background: #485670; color: #c7d2e6; }
    .p-av-wrap {
      position: relative;
      width: 24px;
      height: 24px;
      flex-shrink: 0;
    }
    .p-av {
      width: 24px;
      height: 24px;
      border-radius: 50%;
      object-fit: cover;
      display: block;
      background: #0b101b;
      border: 2px solid #4fa8ff;
    }
    .p-av.ct { border-color: #4fa8ff; }
    .p-av.t { border-color: #f5b544; }
    .p-av.enemy-mode { border-color: #ff5773; }
    .p-av.self { border-color: #4ff7a8; }
    .p-av.dead { border-color: #485670; }
    .p-av-badge {
      position: absolute;
      right: -3px;
      bottom: -3px;
      width: 13px;
      height: 13px;
      border-radius: 50%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 8px;
      font-weight: 900;
      color: #070b12;
      border: 1.5px solid #0b101b;
    }
    .p-av-badge.ct { background: #4fa8ff; }
    .p-av-badge.t { background: #f5b544; }
    .p-av-badge.enemy-mode { background: #ff5773; }
    .p-av-badge.self { background: #4ff7a8; }
    .p-av-badge.dead { background: #485670; color: #c7d2e6; }
    .pname { font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .kda { font-size: 10px; color: #8297bc; font-weight: 600; flex-shrink: 0; }
    .pmoney { font-weight: 800; font-size: 11px; color: #6ef7b2; white-space: nowrap; }
    .pmoney.est { color: #c7b47c; font-weight: 700; }
    .pmoney.hidden { color: #7e92b5; font-weight: 600; }
    .pmeta { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 11px; }
    .badges { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
    .wtag {
      padding: 1px 6px;
      border-radius: 5px;
      background: #1a243a;
      border: 1px solid #2e4066;
      color: #cad9f5;
      font-weight: 700;
      font-size: 10px;
    }
    .wtag.held { background: rgba(72, 229, 255, 0.14); border-color: rgba(72, 229, 255, 0.6); color: #e9f9ff; }
    .wtag.awp { background: rgba(255, 198, 66, 0.18); border-color: rgba(255, 198, 66, 0.72); color: #ffd36b; }
    .gtag { padding: 1px 5px; border-radius: 4px; background: #152034; color: #9cb4db; font-weight: 700; font-size: 10px; }
    .gtag.kit { color: #48e5ff; background: rgba(72, 229, 255, 0.14); }
    .gtag.c4 { color: #ffca57; background: rgba(255, 202, 87, 0.18); }
    .gtag.scope { color: #ff7891; background: rgba(255, 87, 115, 0.18); }
    .gtag.reload { color: #ffca57; background: rgba(255, 184, 56, 0.18); }
    .gtag.flash { color: #ffffff; background: rgba(255, 255, 255, 0.22); }
    .gtag.duck { color: #9cd4ff; background: rgba(94, 184, 255, 0.15); }
    .gtag.plant { color: #ffd66b; background: rgba(255, 198, 66, 0.22); }
    .gtag.walk { color: #9ab3d8; background: rgba(148, 163, 184, 0.14); }
    .gtag.air { color: #7dd3fc; background: rgba(125, 211, 252, 0.16); }
    .gtag.clip { color: #a7f3d0; background: rgba(79, 247, 168, 0.12); }
    .gtag.clip-low { color: #ff8096; background: rgba(255, 87, 115, 0.22); }
    .kf-flag { padding: 1px 4px; border-radius: 3px; font-size: 9px; font-weight: 900; background: rgba(255, 202, 87, 0.2); color: #ffd36b; }
    .kf-hs { background: rgba(255, 87, 115, 0.24); color: #ff7891; }
    .hpnum { font-weight: 700; font-size: 11px; color: #dce7fa; white-space: nowrap; }
    .hpbar { width: 100%; height: 4px; background: #1b2438; border-radius: 999px; overflow: hidden; }
    .hpfill { height: 100%; border-radius: 999px; transition: width 0.14s linear; }
    .empty { color: #6c80a3; font-size: 12px; padding: 6px 2px; }
  </style>
</head>
<body>
  <div class="bar">
    <span class="brand">CS2 RADAR</span>
    <span class="sep"></span>
    <span><span id="mapLbl">Карта:</span> <strong id="map">-</strong></span>
    <select id="mapProfile">
      <option value="auto" id="optMapAuto">Авто (по игре)</option>
      <option value="fit" id="optMapFit">Авто-масштаб</option>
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
      <option value="hltv" id="optLblHltv">Метки: HLTV (1-5)</option>
      <option value="weapon" id="optLblWeapon">Метки: Оружие</option>
      <option value="name" id="optLblName">Метки: Ники</option>
      <option value="off" id="optLblOff">Метки: Выкл.</option>
    </select>
    <button id="colorBtn" type="button" class="active">CT/T</button>
    <button id="floorBtn" type="button" style="display:none">Этаж: Авто</button>
    <button id="calloutsBtn" type="button" class="active">Позиции</button>
    <button id="sitesBtn" type="button" class="active">A/B</button>
    <button id="followBtn" type="button">За мной</button>
    <button id="trailBtn" type="button" class="active">Следы</button>
    <button id="coneBtn" type="button" class="active">Конусы</button>
    <button id="avatarBtn" type="button" class="active">Аватарки</button>
    <button id="soundBtn" type="button">Звук: Выкл</button>
    <button id="cleanBtn" type="button">Чистый</button>
    <button id="roomBtn" type="button">Комната: public</button>
    <button id="tuneBtn" type="button">Карта ⚙</button>
    <button id="uploadBtn" type="button">PNG</button>
    <button id="langBtn" type="button" class="active">RU</button>
    <input id="fileInput" type="file" accept="image/png,image/jpeg,image/webp" hidden />
    <span class="pill ok" id="viewersPill">👁 1</span>
    <span class="pill warn" id="imgStat">Фон: -</span>
    <span class="pill warn" id="age">нет данных</span>
    <span class="pill warn" id="conn">Подключение...</span>
  </div>

  <div class="room-bar" id="roomBar">
    <span class="tune-item"><span id="roomCodeLbl">Код комнаты:</span>
      <input class="room-input" id="roomInput" type="text" maxlength="24" placeholder="public" />
    </span>
    <button id="roomJoinBtn" type="button">Перейти</button>
    <button id="roomNewBtn" type="button">Новая приватная</button>
    <button id="copyShareBtn" type="button">Ссылка друзьям</button>
    <button id="copyLuaBtn" type="button">URL для Lua</button>
    <span class="room-hint" id="roomStatus"></span>
  </div>

  <div class="tune-bar" id="tuneBar">
    <label class="tune-item"><span id="lblBright">Яркость</span> <input id="brightSlider" type="range" min="40" max="150" value="95" /></label>
    <label class="tune-item"><span id="lblContrast">Контраст</span> <input id="contrastSlider" type="range" min="70" max="160" value="112" /></label>
    <label class="tune-item"><span id="lblSize">Размер иконок</span> <input id="sizeSlider" type="range" min="70" max="145" value="100" /></label>
    <label class="tune-item"><span id="lblOffX">Сдвиг X</span> <input id="offXSlider" type="range" min="-60" max="60" value="0" /></label>
    <label class="tune-item"><span id="lblOffY">Сдвиг Y</span> <input id="offYSlider" type="range" min="-60" max="60" value="0" /></label>
    <button id="bgBtn" type="button" class="active">Фон карты</button>
    <button id="flipBtn" type="button">Инверт Y</button>
    <button id="kfBtn" type="button" class="active">Киллфид</button>
    <button id="resetTuneBtn" type="button">Сброс</button>
  </div>

  <div class="c4bar-wrap" id="c4Bar">
    <span class="c4-t<button id="kfBtn" type="button" class="active">Киллфид</button>
    <button id="noiseBtn" type="button" class="active">Шум шагов</button>
    <button id="dropsBtn" type="button" class="active">Дроп пушек</button>
    <button id="resetTuneBtn" type="button">Сброс</button>
  </div>

  <div class="c4bar-wrap" id="c4Bar">
    <span class="c4-tag" id="c4Tag">C4 УСТАНОВЛЕНА</span>
    <div class="c4-tracks">
      <div class="c4-track"><div class="c4-fill" id="c4Fill"></div></div>
      <div class="c4-def-track" id="c4DefTrack"><div class="c4-def-fill" id="c4DefFill"></div></div>
    </div>
    <span class="c4-def-badge" id="c4DefBadge"></span>
    <span class="c4-time" id="c4Time">40.0s</span>
  </div>ag" id="c4Tag">C4 УСТАНОВЛЕНА</span>
    <div class="c4-track"><div class="c4-fill" id="c4Fill"></div></div>
    <span class="c4-time" id="c4Time">40.0s</span>
  </div>

  <div class="layout">
    <div class="stage">
      <canvas id="radar" width="840" height="840"></canvas>
      <div class="clean-hud" id="cleanHud">
        <span class="kf-ct" id="chScoreCt">-</span>
        <span>:</span>
        <span class="kf-t" id="chScoreT">-</span>
        <span class="sep"></span>
        <span id="chClock">--:--</span>
        <span class="sep"></span>
        <span id="chAlive">0v0</span>
      </div>
      <div class="killfeed" id="killfeed"></div>
      <div class="stage-hint" id="zoomHint"></div>
      <div class="clean-actions">
        <button id="fsBtn" type="button">Полный экран</button>
        <button id="exitCleanBtn" type="button">Выход</button>
      </div>
    </div>

    <div class="sidebar">
      <div class="match-box">
        <div class="match-top">
          <div class="m-score ct" id="scoreCt">-</div>
          <div class="m-center">
            <div class="m-clock" id="roundClock">--:--</div>
            <div class="m-round" id="roundLabel">РАУНД -</div>
          </div>
          <div class="m-score t" id="scoreT">-</div>
        </div>
        <div class="scorecard">
          <div class="sc-side">
            <span class="sc-label ct" id="leftTitle">СПЕЦНАЗ (CT)</span>
            <span class="sc-num sc-ct" id="ctAlive">0</span>
            <span class="sc-bank" id="ctBank">$0</span>
          </div>
          <span class="sc-vs">VS</span>
          <div class="sc-side right">
            <span class="sc-label t" id="rightTitle">ТЕРРОРИСТЫ (T)</span>
            <span class="sc-num sc-t" id="tAlive">0</span>
            <span class="sc-bank" id="tBank">$0</span>
          </div>
        </div>
      </div>

      <div class="team-box ct">
        <div class="team-head ct">
          <span id="ctHead">СПЕЦНАЗ (CT)</span>
          <span class="buy-badge" id="ctBuy">-</span>
        </div>
        <div class="plist" id="ctList">
          <div class="empty">Ожидание данных...</div>
        </div>
      </div>

      <div class="team-box t">
        <div class="team-head t">
          <span id="tHead">ТЕРРОРИСТЫ (T)</span>
          <span class="buy-badge" id="tBuy">-</span>
        </div>
        <div class="plist" id="tList">
          <div class="empty">Ожидание данных...</div>
        </div>
      </div>
    </div>
  </div>

  <script>
    const I18N = {
      ru: {
        mapLbl: "Карта:",
        optMapAuto: "Авто (по игре)",
        optMapFit: "Авто-масштаб",
        optLblHltv: "Метки: HLTV (1-5)",
        optLblWeapon: "Метки: Оружие",
        optLblName: "Метки: Ники",
        optLblOff: "Метки: Выкл.",
        colorCt: "CT/T",
        colorEnemy: "Враги",
        floorAuto: "Этаж: Авто",
        floorUpper: "Этаж: Верх",
        floorLower: "Этаж: Низ",
        callouts: "Позиции",
        follow: "За мной",
        trails: "Следы",
        cones: "Конусы",
        avatars: "Аватарки",
        soundOn: "Звук: Вкл",
        soundOff: "Звук: Выкл",
        clean: "Чистый",
        roomPrefix: "Комната: ",
        tune: "Карта ⚙",
        roomCodeLbl: "Код комнаты:",
        roomJoin: "Перейти",
        roomNew: "Новая приватная",
        copyShare: "Ссылка друзьям",
        copyLua: "URL для Lua",
        copied: "Скопировано",
        shareLbl: "ссылка",
        luaUrlLbl: "Lua URL",
        lblBright: "Яркость",
        lblContrast: "Контраст",
        lblSize: "Размер иконок",
        lblOffX: "Сдвиг X",
        lblOffY: "Сдвиг Y",
        bgBtn: "Фон карты",
        flipBtn: "Инверт Y",
        kfBtn: "Киллфид",
        reset: "Сброс",
        fsBtn: "ПолkfBtn: "Киллфид",
        noiseBtn: "Шум шагов",
        dropsBtn: "Дроп пушек",
        reset: "Сброс",
        fsBtn: "Полный экран",
        exitClean: "Выход",
        c4Planted: "C4 УСТАНОВЛЕНА",
        c4Defusing: "C4: ИДЁТ ДЕФЬЮЗ!",
        c4Planting: "УСТАНОВКА C4",
        c4DefOk: "УСПЕЕТ",
        c4DefNo: "НЕ УСПЕЕТ",ный экран",
        exitClean: "Выход",
        c4Planted: "C4 УСТАНОВЛЕНА",
        c4Defusing: "C4: ИДЁТ ДЕФЬЮЗ!",
        teamCt: "СПЕЦНАЗ (CT)",
        teamT: "ТЕРРОРИСТЫ (T)",
        teamAllies: "СОЮЗНИКИ",
        teamEnemies: "ПРОТИВНИКИ",
        aliveSuffix: " живых",
        noPlayers: "Нет игроков",
        waiting: "Ожидание данных...",
        noData: "нет данных",
        secSuffix: "с",
        bgNone: "Фон: нет",
        bgLoad: "Фон: загрузка...",
        bgOk: "Фон: ",
        bgErr: "Фон: не найден",
        connInit: "Подключение...",
        connSse: "SSE: онлайн",
        connHttp: "HTTP: онлайн",
        connFallback: "HTTP-резерв...",
        roundWord: "РАУНД",
        buyPhase: "ЗАКУП",
        matchWord: "МАТЧ",
        fullBuy: "ФУЛЛ-БАЙ",
        forceBuy: "ФОРС",
        ecoBuy: "ЭКО / ПИСТ.",
        eqSuffix: " экв.",
        eqTitle: "Сервер скрывает баланс врагов; показана цена экипировки",
        autoTag: " (авто)",
        hintFollow: "Режим: за игроком ({z}x) · 2x клик: сброс · C: чистый",
        hintFree: "Зум: {z}x · Колесо: масштаб · C: чистый режим",
      },
      en: {
        mapLbl: "Map:",
        optMapAuto: "Auto (in-game)",
        optMapFit: "Auto-fit",
        optLblHltv: "Labels: HLTV (1-5)",
        optLblWeapon: "Labels: Weapon",
        optLblName: "Labels: Names",
        optLblOff: "Labels: Off",
        colorCt: "CT/T",
        colorEnemy: "Enemy",
        floorAuto: "Floor: Auto",
        floorUpper: "Floor: Upper",
        floorLower: "Floor: Lower",
        callouts: "Callouts",
        follow: "Follow",
        trails: "Trails",
        cones: "FOV",
        avatars: "Avatars",
        soundOn: "Sound: On",
        soundOff: "Sound: Off",
        clean: "Clean",
        roomPrefix: "Room: ",
        tune: "Map ⚙",
        roomCodeLbl: "Room code:",
        roomJoin: "Join",
        roomNew: "New private",
        copyShare: "Share link",
        copyLua: "Lua URL",
        copied: "Copied",
        shareLbl: "link",
        luaUrlLbl: "Lua URL",
        lblBright: "Brightness",
        lblContrast: "Contrast",
        lblSize: "Icon size",
        lblOffX: "Offset X",
        lblOffY: "Offset Y",
        bgBtn: "Map BG",
        flipBtn: "Flip Y",
        kfBtn: "Killfeed",
        reset: "Reset",
        fsBtn:kfBtn: "Killfeed",
        noiseBtn: "Footsteps",
        dropsBtn: "Drops",
        reset: "Reset",
        fsBtn: "Fullscreen",
        exitClean: "Exit",
        c4Planted: "C4 PLANTED",
        c4Defusing: "C4: DEFUSING!",
        c4Planting: "PLANTING C4",
        c4DefOk: "IN TIME",
        c4DefNo: "NO TIME", "Fullscreen",
        exitClean: "Exit",
        c4Planted: "C4 PLANTED",
        c4Defusing: "C4: DEFUSING!",
        teamCt: "COUNTER-TERRORISTS",
        teamT: "TERRORISTS",
        teamAllies: "TEAMMATES",
        teamEnemies: "ENEMIES",
        aliveSuffix: " alive",
        noPlayers: "No players",
        waiting: "Waiting for data...",
        noData: "no data",
        secSuffix: "s",
        bgNone: "BG: none",
        bgLoad: "BG: loading...",
        bgOk: "BG: ",
        bgErr: "BG: not found",
        connInit: "Connecting...",
        connSse: "SSE: online",
        connHttp: "HTTP: online",
        connFallback: "HTTP fallback...",
        roundWord: "ROUND",
        buyPhase: "BUY TIME",
        matchWord: "MATCH",
        fullBuy: "FULL BUY",
        forceBuy: "FORCE",
        ecoBuy: "ECO / PISTOL",
        eqSuffix: " eq.",
        eqTitle: "Enemy cash is hidden by server; showing equipment value",
        autoTag: " (auto)",
        hintFollow: "Mode: follow ({z}x) · 2x click: reset · C: clean",
        hintFree: "Zoom: {z}x · Wheel: zoom · C: clean mode",
      },
    };

    const canvas = document.getElementById("radar");
    const ctx = canvas.getContext("2d", { alpha: false });
    const mapLblEl = document.getElementById("mapLbl");
    const mapEl = document.getElementById("map");
    const profileEl = document.getElementById("mapProfile");
    const labelModeEl = document.getElementById("labelMode");
    const optMapAuto = document.getElementById("optMapAuto");
    const optMapFit = document.getElementById("optMapFit");
    const optLblHltv = document.getElementById("optLblHltv");
    const optLblWeapon = document.getElementById("optLblWeapon");
    const optLblName = document.getElementById("optLblName");
    const optLblOff = document.getElementById("optLblOff");
    const colorBtn = document.getElementById("colorBtn");
    const floorBtn = document.getElementById("floorBtn");
    const calloutsBtn = document.getElementById("calloutsBtn");
    const sitesBtn = document.getElementById("sitesBtn");
    const followBtn = document.getElementById("followBtn");
    const trailBtn = document.getElementById("trailBtn");
    const coneBtn = document.getElementById("coneBtn");
    const avatarBtn = document.getElementById("avatarBtn");
    const soundBtn = document.getElementById("soundBtn");
    const cleanBtn = document.getElementById("cleanBtn");
    const exitCleanBtn = document.getElementById("exitCleanBtn");
    const fsBtn = document.getElementById("fsBtn");
    const roomBtn = document.getElementById("roomBtn");
    const roomBar = document.getElementById("roomBar");
    const roomCodeLbl = document.getElementById("roomCodeLbl");
    const roomInput = document.getElementById("roomInput");
    const roomJoinBtn = document.getElementById("roomJoinBtn");
    const roomNewBtn = document.getElementById("roomNewBtn");
    const copyShareBtn = document.getElementById("copyShareBtn");
    const copyLuaBtn = document.getElementById("copyLuaBtn");
    const roomStatusEl = document.getElementById("roomStatus");
    const langBtn = document.getElementById("langBtn");
    const viewersPill = document.getElementById("viewersPill");
    const tuneBtn = document.getElementById("tuneBtn");
    const tuneBar = document.getElementById("tuneBar");
    const lblBright = document.getElementById("lblBright");
    const lblContrast = document.getElementById("lblContrast");
    const lblSize = document.getElementById("lblSize");
    const lblOffX = document.getElementById("lblOffX");
    const lblOffY = document.getElementById("lblOffY");
    const bgBtn = document.getElementById("bgBtn");
    const flipBtn = document.getElementById("flipBtn");
    const kfBtn = document.getElementById("kfBtn");
    const resetTuneBtn = document.geconst kfBtn = document.getElementById("kfBtn");
    const noiseBtn = document.getElementById("noiseBtn");
    const dropsBtn = document.getElementById("dropsBtn");
    const resetTuneBtn = document.getElementById("resetTuneBtn");tElementById("resetTuneBtn");
    const brightSlider = document.getElementById("brightSlider");
    const contrastSlider = document.getElementById("contrastSlider");
    const sizeSlider = document.getElementById("sizeSlider");
    const offXSlider = document.getElementById("offXSlider");
    const offYSlider = document.getElementById("offYSlider");
    const uploadBtn = document.getElementById("uploadBtn");
    const fileInput = document.getElementById("fileInput");
    const imgStatEl = document.getElementById("imgStat");
    const ageEl = document.getElementById("age");
    const connEl = document.getElementById("conn");
    const zoomHintEl = document.getElementById("zoomHint");
    const scoreCtEl = document.getElementById("scoreCt");
    const scoreTEl = document.getElementById("scoreT");
    const roundClockEl = document.getElementById("roundClock");
    const roundLabelEl = document.getElementById("roundLabel");
    const chScoreCtEl = document.getElementById("chScoreCt");
    const chScoreTEl = document.getElementById("chScoreT");
    const chClockEl = document.getElementById("chClock");
    const chAliveEl = document.getElementById("chAlive");
    const killfeedEl = document.getElementById("killfeed");
    const ctAliveEl = document.getElementById("ctAlive");
    const tAliveEl = document.getElementById("tAlive");
    const ctBankEl = document.getElementById("ctBank");
    const tBankEl = document.getElementById("tBank");
    const ctBuyEl = document.getElementById("ctBuy");
    const tBuyEl = document.getElementById("tBuy");
    const ctListEl = document.getElementById("ctList");
    const tListEl = document.getElementById("tList");
    const leftTitleEl = document.getElementById("leftTitle");
    const rightTitleEl = document.getElementById("rightTitle");
    const ctHeadEl = document.getElementById("ctHead");
    const tHeadEl = document.getElementById("tHead");
    const c4BarEl = document.getElementById("c4Bar");
    const c4TagEl = document.getElementById("c4Tag");
    const c4FillEl = document.geconst c4BarEl = document.getElementById("c4Bar");
    const c4TagEl = document.getElementById("c4Tag");
    const c4FillEl = document.getElementById("c4Fill");
    const c4DefTrackEl = document.getElementById("c4DefTrack");
    const c4DefFillEl = document.getElementById("c4DefFill");
    const c4DefBadgeEl = document.getElementById("c4DefBadge");
    const c4TimeEl = document.getElementById("c4Time");tElementById("c4Fill");
    const c4TimeEl = document.getElementById("c4Time");

    let mapBounds = __MAP_BOUNDS_JSON__;

    function getInitialLang() {
      const sp = new URLSearchParams(window.location.search);
      const q = (sp.get("lang") || "").toLowerCase();
      if (q === "en" || q === "ru") return q;
      try {
        const saved = localStorage.getItem("cs2_radar_lang");
        if (saved === "en" || saved === "ru") return saved;
      } catch (_) {}
      const langs = Array.isArray(navigator.languages) && navigator.languages.length
        ? navigator.languages
        : [navigator.language || navigator.userLanguage || ""];
      for (let i = 0; i < langs.length; i++) {
        const code = String(langs[i] || "").toLowerCase();
        if (code.startsWith("ru")) return "ru";
        if (code.startsWith("en")) return "en";
      }
      return "en";
    }
    let currentLang = getInitialLang();
    function tr(key) {
      return (I18N[currentLang] && I18N[currentLang][key]) || I18N.ru[key] || key;
    }

    function getInitialRoom() {
      const sp = new URLSearchParams(window.location.search);
      const r = (sp.get("room") || "").toLowerCase().trim().replace(/[^a-z0-9_-]/g, "").slice(0, 24);
      return r || "public";
    }
    let currentRoom = getInitialRoom();

    function emptyState() {
      return {
        map: "-",
        local_team: 0,
        players: [],
        bomb: null,
        bomb_dropped: null,
        bomb_left: null,
        bomb_defusing: false,
        bomb_planted_at: 0,
        score_ct: null,
        score_t: null,
        round_num:bomb: null,
        bomb_dropped: null,
        bomb_left: null,
        bomb_defusing: false,
        bomb_defuse_left: null,
        bomb_can_defuse: null,
        bomb_planting: null,
        bomb_planted_at: 0,
        score_ct: null,
        score_t: null,
        round_num: null,
        round_left: null,
        freezetime: false,
        nades: [],
        dropped_weapons: [],
        shots_ev: [],
        round_reset_at: 0,
        killfeed: [], null,
        round_left: null,
        freezetime: false,
        nades: [],
        killfeed: [],
        viewers: 1,
        local_p: null,
        yaw: 0,
      };
    }

    let current = emptyState();
    let activeEs = null;

    let lastTs = 0;
    let lastFrameMs = 0;
    let manualFlipY = null;
    let showCones = true;
    let showAvatars = true;
    let showTrails = true;
    let showMapBg = true;
    let showSites = true;
    let showCallouts = true;
    let showKillfeelet showKillfeed = true;
    let showNoise = true;
    let showDrops = true;
    let prevRoundResetAt = 0;d = true;
    let soundEnabled = false;
    let cleanMode = false;
    let followLocal = false;
    let ctColorsMode = true;
    let floorMode = "auto";
    let sseConnected = false;
    let connState = "init";
    let pinnedKey = null;
    let prevRoundNum = null;
    let prevFreezetime = false;
    let lastCtHtml = "";
    let lastTHtml = "";
    let lastKfSig = "";

    let audioCtx = null;
    let prevBombPlanted = false;
    let prevBombDefusing = false;
    let c4Warn10Fired = false;
    let c4Warn5Fired = false;
    let lastProxAlertAt = 0;

    let camZoom = 1;
    let camPanX = 0;
    let camPanY = 0;
    let dragging = false;
    let dragStartX = 0;
    let dragStartY = 0;

    const smoothPlayers = new Map();
    const trails = new Map();
    const nadeTrails = new Map();
    const smokeMotion = new Map();
    const deathMarks = new Map();
    const prevAlive = new Map();
    const loadedImages = new Map();
    const loaconst loadedAvatars = new Map();
    const slotMap = new Map();
    const shotFlashes = [];
    const seenShotSigs = new Set();dedAvatars = new Map();
    const slotMap = new Map();

    const LOGICAL_SIZE = 840;
    const bgCanvas = document.createElement("canvas");
    bgCanvas.width = LOGICAL_SIZE;
    bgCanvas.height = LOGICAL_SIZE;
    const bgCtx = bgCanvas.getContext("2d", { alpha: false });
    let bgCacheSig = "";

    const WEAPON_PRICE = {
      "AWP": 4750, "AK-47": 2700, "M4A4": 3100, "M4A1-S": 2900, "SG 553": 3000,
      "AUG": 3300, "FAMAS": 2050, "Galil": 1800, "SSG 08": 1700, "SCAR-20": 5000,
      "G3SG1": 5000, "MP9": 1250, "MAC-10": 1050, "UMP-45": 1200, "P90": 2350,
      "MP7": 1500, "MP5-SD": 1500, "Bizon": 1400, "XM1014": 2000, "MAG-7": 1300,
      "Nova": 1050, "Sawed-Off": 1100, "M249": 5200, "Negev": 1700,
      "Deagle": 700, "R8": 600, "Five-SeveN": 500, "Tec-9": 500, "CZ75": 500,
      "P250": 300, "Dualies": 300, "USP-S": 200, "P2000": 200, "Glock": 200,
      "Zeus": 200, "HE": 300, "Flash": 200, "Smoke": 300, "Molotov": 400,
      "Incendiary": 500, "Decoy": 50
    };
    const RIFLES = new Set(["AK-47", "M4A4", "M4A1-S", "AWP", "SG 553", "AUG", "FAMAS", "Galil", "SSG 08", "SCAR-20", "G3SG1"]);
    const SMGS = new Set(["MP9", "MAC-10", "UMP-45", "P90", "MP7", "MP5-SD", "Bizon", "XM1014", "MAG-7", "Nova", "Sawed-Off"]);
    const SNIPERS = new Set(["AWP", "SSG 08", "SCAR-20", "G3SG1"]);

    const NADE_STYLE = {
      he:         { fill: "#ff5c5c", stroke: "#ffd0d0", tag: "HE" },
      flash:      { fill: "#f2f7ff", stroke: "#7dd3fc", tag: "FL" },
      smoke:      { fill: "#b8cae3", stroke: "#e2eeff", tag: "SM" },
      molotov:    { fill: "#ff8c38", stroke: "#ffe08a", tag: "ML" },
      inc:        { fill: "#ff8c38", stroke: "#ffe08a", tag: "IN" },
      incendiary: { fill: "#ff8c38", stroke: "#ffe08a", tag: "IN" },
      decoy:      { fill: "#9ca3af", stroke: "#e5e7eb", tag: "DC" },
      unknown:    { fill: "#94a3b8", stroke: "#cbd5e1", tag: "GR" },
    };

    function renderConnBadge() {
      if (connState === "sse") {
        connEl.textContent = tr("connSse");
        connEl.className = "pill ok";
      } else if (connState === "http") {
        connEl.textContent = tr("connHttp");
        connEl.className = "pill ok";
      } else if (connState === "fallback") {
        connEl.textContent = tr("connFallback");
        connEl.className = "pill warn";
      } else {
        connEl.textContent = tr("connInit");
        connEl.className = "pill warn";
      }
    }

    function applyLanguageUi() {
      document.documentElement.lang = currentLang;
      langBtn.textContent = currentLang.toUpperCase();
      mapLblEl.textContent = tr("mapLbl");
      optMapAuto.textContent = tr("optMapAuto");
      optMapFit.textContent = tr("optMapFit");
      optLblHltv.textContent = tr("optLblHltv");
      optLblWeapon.textContent = tr("optLblWeapon");
      optLblName.textContent = tr("optLblName");
      optLblOff.textContent = tr("optLblOff");
      colorBtn.textContent = ctColorsMode ? tr("colorCt") : tr("colorEnemy");
      floorBtn.textContent = floorMode === "auto" ? tr("floorAuto") : (floorMode === "lower" ? tr("floorLower") : tr("floorUpper"));
      calloutsBtn.textContent = tr("callouts");
      followBtn.textContent = tr("follow");
      trailBtn.textContent = tr("trails");
      coneBtn.textContent = tr("cones");
      avatarBtn.textContent = tr("avatars");
      soundBtn.textContent = soundEnabled ? tr("soundOn") : tr("soundOff");
      cleanBtn.textContent = tr("clean");
      tuneBtn.textContent = tr("tune");
      roomCodeLbl.textContent = tr("roomCodeLbl");
      roomJoinBtn.textContent = tr("roomJoin");
      roomNewBtn.textContent = tr("roomNew");
      copyShareBtn.textContent = tr("copyShare");
      copyLuaBtn.textContent = tr("copyLua");
      lblBright.textContent = tr("lblBright");
      lblContrast.textContent = tr("lblContrast");
      lblSize.textContent = tr("lblSize");
      lblOffX.textContent = tr("lblOffX");
      lblOffY.textContent = tr("lblOffY");
      bgBtn.textContent = tr("bgBtn");
      flipBtn.textContent = tr("flipBtn");
      kfBtn.textContkfBtn.textContent = tr("kfBtn");
      noiseBtn.textContent = tr("noiseBtn");
      dropsBtn.textContent = tr("dropsBtn");ent = tr("kfBtn");
      resetTuneBtn.textContent = tr("reset");
      fsBtn.textContent = tr("fsBtn");
      exitCleanBtn.textContent = tr("exitClean");

      lastCtHtml = "";
      lastTHtml = "";
      updateRoomUi();
      updateHint();
      renderConnBadge();
      const mk = getActiveMapKey();
      updateImgBadge(mk ? (isLowerActive(mk) ? (mk + "_lower") : mk) : "");
      updateMatchHeader();
      updateSidebar();
      updateBombBanner();
    }

    langBtn.addEventListener("click", () => {
      currentLang = currentLang === "ru" ? "en" : "ru";
      try { localStorage.setItem("cs2_radar_lang", currentLang); } catch (_) {}
      applyLanguageUi();
    });

    function playTone(freq, dur, vol, type, delay) {
      if (!soundEnabled) return;
      try {
        if (!audioCtx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return;
          audioCtx = new AC();
        }
        if (audioCtx.state === "suspended") audioCtx.resume();
        const t0 = audioCtx.currentTime + (delay || 0);
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type || "sine";
        osc.frequency.setValueAtTime(freq, t0);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.exponentialRampToValueAtTime(vol || 0.08, t0 + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.02);
      } catch (_) {}
    }

    function playAlert(kind) {
      if (!soundEnabled) return;
      if (kind === "plant") {
        playTone(880, 0.12, 0.09, "triangle", 0);
        playTone(660, 0.16, 0.09, "triangle", 0.14);
      } else if (kind === "defuse") {
        playTone(740, 0.1, 0.08, "sine", 0);
        playTone(1046, 0.14, 0.08, "sine", 0.11);
      } else if (kind === "c4_10") {
        playTone(980, 0.09, 0.07, "sine", 0);
      } else if (kind === "c4_5") {
        playTone(1180, 0.08, 0.09, "square", 0);
        playTone(1180, 0.08, 0.09, "square", 0.11);
      } else if (kind === "prox") {
        playTone(440, 0.09, 0.06, "triangle", 0);
      }
    }

    function classifyNadeType(raw) {
      const s = String(raw || "").toLowerCase().trim();
      if (!s) return "unknown";
      if (s.includes("smoke") || s === "sm" || s === "smk") return "smoke";
      if (s.includes("inferno") || s.includes("fire") || s.includes("burn")) return "fire";
      if (s.includes("molotov") || s.includes("molo") || s === "ml") return "molotov";
      if (s.includes("inc") || s === "in") return "incendiary";
      if (s.includes("flash") || s === "fl") return "flash";
      if (s.includes("decoy") || s === "dc") return "decoy";
      if (s.includes("he") || s.includes("frag") || s.includes("explos")) return "he";
      return "unknown";
    }

    function setupHiDpi() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(LOGICAL_SIZE * dpr);
      canvas.height = Math.round(LOGICAL_SIZE * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    setupHiDpi();
    window.addEventListener("resize", setupHiDpi);

    function rebuildBgLayer(mapImg, pad) {
      const sig = (showMapBg && mapImg ? mapImg.src : "none") + "|" + pad + "|" + brightSlider.value + "|" + contrastSlider.value;
      if (sig === bgCacheSig) return;
      bgCacheSig = sig;

      bgCtx.fillStyle = "#090d16";
      bgCtx.fillRect(0, 0, LOGICAL_SIZE, LOGICAL_SIZE);

      if (showMapBg && mapImg) {
        bgCtx.save();
        bgCtx.filter = "brightness(" + brightSlider.value + "%) contrast(" + contrastSlider.value + "%) saturate(1.1)";
        bgCtx.drawImage(mapImg, pad, pad, LOGICAL_SIZE - pad * 2, LOGICAL_SIZE - pad * 2);
        bgCtx.restore();
      }

      bgCtx.strokeStyle = (showMapBg && mapImg) ? "rgba(255, 255, 255, 0.045)" : "#151f33";
      bgCtx.lineWidth = 1;
      for (let i = 0; i <= 8; i++) {
        const g = (LOGICAL_SIZE / 8) * i;
        bgCtx.beginPath(); bgCtx.moveTo(g, 0); bgCtx.lineTo(g, LOGICAL_SIZE); bgCtx.stroke();
        bgCtx.beginPath(); bgCtx.moveTo(0, g); bgCtx.lineTo(LOGICAL_SIZE, g); bgCtx.stroke();
      }
    }

    function loadTune() {
      try {
        const raw = localStorage.getItem("cs2_radar_tune_v1");
        if (!raw) return;
        const t = JSON.parse(raw);
        if (t.bright) brightSlider.value = t.bright;
        if (t.contrast) contrastSlider.value = t.contrast;
        if (t.size) sizeSlider.value = t.size;
        if (typeof t.offX === "number") offXSlider.value = t.offX;
        if (typeof t.offY === "number") offYSlider.value = t.offY;
      } catch (_) {}
    }
    function saveTune() {
      bgCacheSig = "";
      try {
        localStorage.setItem("cs2_radar_tune_v1", JSON.stringify({
          bright: Number(brightSlider.value),
          contrast: Number(contrastSlider.value),
          size: Number(sizeSlider.value),
          offX: Number(offXSlider.value),
          offY: Number(offYSlider.value),
        }));
      } catch (_) {}
    }
    loadTune();

    for (const sl of [brightSlider, contrastSlider, sizeSlider, offXSlider, offYSlider]) {
      sl.addEventListener("input", saveTune);
    }

    resetTuneBtn.addEventListener("click", () => {
      brightSlider.value = 95;
      contrastSlider.value = 112;
      sizeSlider.value = 100;
      offXSlider.value = 0;
      offYSlider.value = 0;
      manualFlipY = null;
      flipBtn.classList.remove("active");
      saveTune();
    });

    function setCleanMode(on) {
      cleanMode = Boolean(on);
      document.body.classList.toggle("clean-mode", cleanMode);
      cleanBtn.classList.toggle("active", cleanMode);
    }

    cleanBtn.addEventListener("click", () => setCleanMode(!cleanMode));
    exitCleanBtn.addEventListener("click", () => {
      setCleanMode(false);
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    });
    fsBtn.addEventListener("click", () => {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {});
      } else if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    });

    window.addEventListener("keydown", (e) => {
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "SELECT")) return;
      if (e.key === "Escape" && cleanMode) setCleanMode(false);
      if ((e.key === "c" || e.key === "C" || e.key === "с" || e.key === "С") && !e.ctrlKey && !e.metaKey) {
        setCleanMode(!cleanMode);
      }
    });

    soundBtn.addEventListener("click", () => {
      soundEnabled = !soundEnabled;
      soundBtn.textContent = soundEnabled ? tr("soundOn") : tr("soundOff");
      soundBtn.classList.toggle("active", soundEnabled);
      if (soundEnabled) playTone(660, 0.07, 0.06, "sine", 0);
    });

    calloutsBtn.addEventListener("click", () => {
      showCallouts = !showCallouts;
      calloutsBtn.classList.toggle("active", showCallouts);
    });

    kfBtn.addEventListener("click", () => {
      showKillfeed = !kfBtn.addEventListener("click", () => {
      showKillfeed = !showKillfeed;
      kfBtn.classList.toggle("active", showKillfeed);
      if (!showKillfeed) {
        killfeedEl.innerHTML = "";
        lastKfSig = "";
      }
    });

    noiseBtn.addEventListener("click", () => {
      showNoise = !showNoise;
      noiseBtn.classList.toggle("active", showNoise);
    });

    dropsBtn.addEventListener("click", () => {
      showDrops = !showDrops;
      dropsBtn.classList.toggle("active", showDrops);
    });showKillfeed;
      kfBtn.classList.toggle("active", showKillfeed);
      if (!showKillfeed) {
        killfeedEl.innerHTML = "";
        lastKfSig = "";
      }
    });

    tuneBtn.addEventListener("click", () => {
      const open = tuneBar.classList.toggle("show");
      tuneBtn.classList.toggle("active", open);
    });

    roomBtn.addEventListener("click", () => {
      const open = roomBar.classList.toggle("show");
      roomBtn.classList.toggle("active", open);
      roomInput.value = currentRoom;
    });

    function updateRoomUi() {
      roomBtn.textContent = tr("roomPrefix") + currentRoom;
      roomInput.value = currentRoom;
      const base = window.location.origin;
      const qs = currentRoom === "public" ? "" : ("?room=" + encodeURIComponent(currentRoom));
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, "", "/" + qs);
      }
      roomStatusEl.textContent = "Lua POST: " + base + "/radar" + qs;
    }

    function switchRoom(nextRoom) {
      const clean = String(nextRoom || "").toLowerCase().trim().replace(/[^a-z0-9_-]/g, "").slice(0, 24) || "public";
      currentRoom = clean;
      current = emptyState();
      lastTs = 0;
      lastCtHtml = "";
      lastTHtml = "";
      lastKfSig = "";
      smoothPlayers.clear();
      trails.clear();
      nadeTrails.clear();
      smokeMotion.clear();
      deathMarks.clear();
      prevAlive.clear();
      prevBombPlanted = false;
      prevBombDefusing = false;
      updateRoomUi();
      updateMatchHeader();
      updateSidebar();
      connectStream();
      pollState();
    }

    roomJoinBtn.addEventListener("click", () => switchRoom(roomInput.value));
    roomInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") switchRoom(roomInput.value);
    });

    roomNewBtn.addEventListener("click", () => {
      const chars = "abcdefghjkmnpqrstuvwxyz23456789";
      let code = "";
      for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
      switchRoom(code);
    });

    async function copyText(text, label) {
      try {
        await navigator.clipboard.writeText(text);
        roomStatusEl.textContent = tr("copied") + " (" + label + "): " + text;
      } catch (_) {
        roomStatusEl.textContent = label + ": " + text;
      }
    }

    copyShareBtn.addEventListener("click", () => {
      const qs = currentRoom === "public" ? "" : ("?room=" + encodeURIComponent(currentRoom));
      copyText(window.location.origin + "/" + qs, tr("shareLbl"));
    });

    copyLuaBtn.addEventListener("click", () => {
      const qs = currentRoom === "public" ? "" : ("?room=" + encodeURIComponent(currentRoom));
      copyText(window.location.origin + "/radar" + qs, tr("luaUrlLbl"));
    });

    colorBtn.addEventListener("click", () => {
      ctColorsMode = !ctColorsMode;
      colorBtn.textContent = ctColorsMode ? tr("colorCt") : tr("colorEnemy");
      colorBtn.classList.toggle("active", ctColorsMode);
      lastCtHtml = "";
      lastTHtml = "";
      lastKfSig = "";
      updateSidebar();
    });

    floorBtn.addEventListener("click", () => {
      if (floorMode === "auto") floorMode = "upper";
      else if (floorMode === "upper") floorMode = "lower";
      else floorMode = "auto";
      bgCacheSig = "";
      floorBtn.textContent = floorMode === "auto" ? tr("floorAuto") : (floorMode === "lower" ? tr("floorLower") : tr("floorUpper"));
    });

    sitesBtn.addEventListener("click", () => {
      showSites = !showSites;
      sitesBtn.classList.toggle("active", showSites);
    });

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
      if (!showTrails) { trails.clear(); nadeTrails.clear(); }
    });

    coneBtn.addEventListener("click", () => {
      showCones = !showCones;
      coneBtn.classList.toggle("active", showCones);
    });

    avatarBtn.addEventListener("click", () => {
      showAvatars = !showAvatars;
      avatarBtn.classList.toggle("active", showAvatars);
      lastCtHtml = "";
      lastTHtml = "";
      updateSidebar();
    });

    function isValidSteamId(raw) {
      const s = String(raw || "").trim();
      if (s.length !== 17 || !s.startsWith("7656")) return false;
      for (let i = 0; i < s.length; i++) {
        const c = s.charCodeAt(i);
        if (c < 48 || c > 57) return false;
      }
      return true;
    }

    function ensureAvatarImage(steamId) {
      if (!isValidSteamId(steamId)) return null;
      const sid = String(steamId).trim();
      const existing = loadedAvatars.get(sid);
      if (existing) {
        return existing.status === "ok" ? existing.img : null;
      }
      const entry = { status: "loading", img: null };
      loadedAvatars.set(sid, entry);
      const img = new Image();
      img.onload = () => {
        entry.status = "ok";
        entry.img = img;
        lastCtHtml = "";
        lastTHtml = "";
        updateSidebar();
      };
      img.onerror = () => {
        entry.status = "err";
        entry.img = null;
      };
      img.src = "/avatar/" + sid;
      return null;
    }

    bgBtn.addEventListener("click", () => {
      showMapBg = !showMapBg;
      bgCacheSig = "";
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
      const imgKey = isLowerActive(mapKey) ? (mapKey + "_lower") : mapKey;
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || "");
        if (!dataUrl) return;
        try { localStorage.setItem("radar_bg_" + imgKey, dataUrl); } catch (_) {}
        const img = new Image();
        img.onload = () => {
          loadedImages.set(imgKey, { status: "ok", img });
          bgCacheSig = "";
          updateImgBadge(imgKey);
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
      fileInput.value = "";
    });

    profileEl.addEventListener("change", () => {
      manualFlipY = null;
      bgCacheSig = "";
      flipBtn.classList.toggle("active", getActiveFlipY());
      const mk = getActiveMapKey();
      ensureMapImage(mk, isLowerActive(mk));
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
      const limit = (LOGICAL_SIZE * (camZoom - 1)) * 0.55;
      camPanX = Math.max(-limit, Math.min(limit, e.clientX - dragStartX));
      camPanY = Math.max(-limit, Math.min(limit, e.clientY - dragStartY));
    });

    canvas.addEventListener("pointerup", () => { dragging = false; });

    canvas.addEventListener("dblclick", () => {
      camZoom = 1;
      camPanX = 0;
      camPanY = 0;
      followLocal = false;
      pinnedKey = null;
      followBtn.classList.remove("active");
      lastCtHtml = "";
      lastTHtml = "";
      updateSidebar();
      updateHint();
    });

    function updateHint() {
      const tpl = followLocal ? tr("hintFollow") : tr("hintFree");
      zoomHintEl.textContent = tpl.replace("{z}", camZoom.toFixed(1));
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

    function isLowerActive(mapKey) {
      const bObj = mapKey ? mapBounds[mapKey] : null;
      if (!bObj || typeof bObj.lowerZ !== "number") return false;
      if (floorMode === "lower") return true;
      if (floorMode === "upper") return false;
      const localZ = Array.isArray(current.local_p) && current.local_p.length >= 3 ? current.local_p[2] : null;
      return localZ !== null && localZ < bObj.lowerZ;
    }

    function getActiveFlipY() {
      if (manualFlipY !== null) return manualFlipY;
      const bObj = getActiveBoundsObj();
      return Boolean(bObj && bObj.flipY);
    }

    function updateImgBadge(imgKey) {
      if (!imgKey) {
        imgStatEl.textContent = tr("bgNone");
        imgStatEl.className = "pill warn";
        return;
      }
      const entry = loadedImages.get(imgKey);
      if (!entry || entry.status === "loading") {
        imgStatEl.textContent = tr("bgLoad");
        imgStatEl.className = "pill warn";
      } else if (entry.status === "ok") {
        imgStatEl.textContent = tr("bgOk") + imgKey;
        imgStatEl.className = "pill ok";
      } else {
        imgStatEl.textContent = tr("bgErr");
        imgStatEl.className = "pill err";
      }
    }

    function ensureMapImage(mapKey, lower) {
      if (!mapKey) {
        updateImgBadge("");
        return null;
      }
      const imgKey = lower ? (mapKey + "_lower") : mapKey;
      const existing = loadedImages.get(imgKey);
      if (existing) {
        updateImgBadge(imgKey);
        if (existing.status === "ok") return existing.img;
        if (lower && existing.status === "err") return ensureMapImage(mapKey, false);
        return null;
      }

      let saved = null;
      try { saved = localStorage.getItem("radar_bg_" + imgKey); } catch (_) {}

      const entry = { status: "loading", img: null };
      loadedImages.set(imgKey, entry);
      updateImgBadge(imgKey);

      const img = new Image();
      img.onload = () => {
        entry.status = "ok";
        entry.img = img;
        bgCacheSig = "";
        const curKey = getActiveMapKey();
        updateImgBadge(isLowerActive(curKey) ? (curKey + "_lower") : curKey);
      };
      img.onerror = () => {
        entry.status = "err";
        entry.img = null;
        const curKey = getActiveMapKey();
        updateImgBadge(isLowerActive(curKey) ? (curKey + "_lower") : curKey);
      };
      img.src = saved || ("/map/" + encodeURIComponent(imgKey));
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
      if (Array.isArray(data.bomb_dropped) && data.bomb_dropped.length >= 2) pts.push([data.bomb_dropped[0], data.bomb_dropped[1]]);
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
      const w = LOGICAL_SIZE - pad * 2;
      const h = LOGICAL_SIZE - pad * 2;
      const u = (x - b.minX) / (b.maxX - b.minX);
      const v = (y - b.minY) / (b.maxY - b.minY);
      const ox = Number(offXSlider.value) || 0;
      const oy = Number(offYSlider.value) || 0;
      const px = pad + u * w + ox;
      const py = (flipY ? (pad + v * h) : (LOGICAL_SIZE - pad - v * h)) + oy;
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

    function getPlayerWeapons(p) {
      const list = [];
      const seen = new Set();
      if (Array.isArray(p.weapons)) {
        for (const w of p.weapons) {
          const s = String(w || "").trim();
          if (s && s !== "Knife" && !seen.has(s)) {
            seen.add(s);
            list.push(s);
          }
        }
      }
      const act = String(p.weapon || "").trim();
      if (act && act !== "Knife" && !seen.has(act)) {
        seen.add(act);
        list.push(act);
      }
      if (!list.length && act) list.push(act);
      return list;
    }

    function calcEquipValue(p) {
      if (p.alive === false) return 0;
      let val = 0;
      for (const w of getPlayerWeapons(p)) {
        val += WEAPON_PRICE[w] || 0;
      }
      if ((p.armor || 0) > 0) val += p.helmet ? 1000 : 650;
      if (p.kit) val += 400;
      return val;
    }

    function estimateBuy(players) {
      let rifles = 0;
      let smgs = 0;
      let armorCnt = 0;
      let alive = 0;
      let totalEq = 0;
      for (const p of players) {
        if (p.alive === false) continue;
        alive += 1;
        totalEq += calcEquipValue(p);
        for (const w of getPlayerWeapons(p)) {
          if (RIFLES.has(w)) { rifles += 1; break; }
          if (SMGS.has(w)) { smgs += 1; break; }
        }
        if ((p.armor || 0) > 0) armorCnt += 1;
      }
      if (!alive) return "-";
      if (rifles >= 3 || (rifles >= 2 && armorCnt >= 3) || totalEq >= 18000) return tr("fullBuy");
      if (rifles >= 1 || smgs >= 2 || armorCnt >= 3 || totalEq >= 8500) return tr("forceBuy");
      return tr("ecoBuy");
    }

    function getPlayerColor(p) {
      if (!ctColorsMode) {
        if (p.self) return { fill: "#4ff7a8", rgb: "79, 247, 168", cls: "self" };
        if (p.enemy) return { fill: "#ff5773", rgb: "255, 87, 115", cls: "enemy-mode" };
        return { fill: "#4fa8ff", rgb: "79, 168, 255", cls: "ct" };
      }
      if (p.team === 3) return { fill: "#4fa8ff", rgb: "79, 168, 255", cls: p.self ? "self" : "ct" };
      if (p.team === 2) return { fill: "#f5b544", rgb: "245, 181, 68", cls: p.self ? "self" : "t" };
      if (p.self) return { fill: "#4ff7a8", rgb: "79, 247, 168", cls: "self" };
      if (p.enemy) return { fill: "#f5b544", rgb: "245, 181, 68", cls: "t" };
      return { fill: "#4fa8ff", rgb: "79, 168, 255", cls: "ct" };
    }

    function splitTeams(players) {
      const hasTeamNums = players.some((p) => p.team === 2 || p.team === 3);
      const ct = [];
      const t = [];
      for (let i = 0; i < players.length; i++) {
        const p = players[i];
        const key = (p.self ? "self:" : (p.enemy ? "en:" : "tm:")) + String(p.name || i);
        p._key = key;
        if (hasTeamNums) {
          if (p.team === 3) ct.push(p);
          else if (p.team === 2) t.push(p);
          else if (p.enemy) t.push(p);
          else ct.push(p);
        } else {
          if (p.enemy) t.push(p);
          else ct.push(p);
        }
      }
      const sorter = (a, b) => (a.self ? -1 : (b.self ? 1 : String(a.name).localeCompare(String(b.name))));
      ct.sort(sorter);
      t.sort(sorter);
      ct.forEach((p, idx) => { p._num = idx + 1; slotMap.set(p._key, p._num); });
      t.forEach((p, idx) => { p._num = idx + 1; slotMap.set(p._key, p._num); });
      return { ct, t, hasTeamNums };
    }

    function buildTeamHtml(list, localZ) {
      if (!list.length) return '<div class="empty">' + escapeHtml(lastTs ? tr("noPlayers") : tr("waiting")) + '</div>';
      const sorted = list.slice().sort((a, b) => {
        const da = a.alive === false ? 1 : 0;
        const db = b.alive === false ? 1 : 0;
        if (da !== db) return da - db;
        return (a._num || 0) - (b._num || 0);
      });

      let html = "";
      for (const p of sorted) {
        const alive = p.alive !== false;
        const col = getPlayerColor(p);
        const hp = alive ? Math.max(0, Math.min(100, Number(p.hp) || 0)) : 0;
        const activeW = String(p.weapon || "");
        const weapons = alive ? getPlayerWeapons(p) : [];
        const eqVal = calcEquipValue(p);

        let hTag = "";
        if (alive && !p.self && localZ !== null && Array.isArray(p.pos) && p.pos.length >= 3) {
          const dz = p.pos[2] - localZ;
          if (dz > 95) hTag = " ▲";
          else if (dz < -95) hTag = " ▼";
        }

        let moneyHtml = "";
        if (typeof p.money === "number" && (p.money > 0 || !p.enemy)) {
          moneyHtml = '<span class="pmoney">$' + p.money.toLocaleString("en-US") + '</span>';
        } else if (eqVal > 0) {
          moneyHtml = '<span class="pmoney est" title="' + escapeHtml(tr("eqTitle")) + '">~$' + eqVal.toLocaleString("en-US") + escapeHtml(tr("eqSuffix")) + '</span>';
        } else {
          moneyHtml = '<span class="pmoney hidden">$—</span>';
        }

        let kdaHtml = "";
        if (typeof p.kills === "number" && typeof p.deaths === "number") {
          kdaHtml = '<span class="kda">' + p.kills + '/' + p.deaths + '</span>';
        }

        let badges = "";
        for (const w of weapons) {
          const isSniper = SNIPERS.has(w);
          const isHeld = w === activeW;
          const wCls = isSniper ? "wtag awp" : (isHeld ? "wtag held" : "wtag");
          badges += '<span class="' + wCls + '">' + escapeHtml(w) + '</span>';
        }
        if (alive && (p.armor || 0) > 0) {
          badges += '<span class="gtag">' + (p.helmet ? "KH" : "K") + '</span>';
        }
        if (alive && p.kit) badges += '<span class="gtag kit">KIT</span>';
        if (alive && p.c4) badges += '<span class="gtag c4">C4</span>';
        if (alive && p.scoped) badges += '<span class="gif (alive && typeof p.clip === "number") {
          badges += '<span class="gtag ' + (p.clip <= 5 ? "clip-low" : "clip") + '">' + p.clip + '</span>';
        }
        if (alive && (p.armor || 0) > 0) {
          badges += '<span class="gtag">' + (p.helmet ? "KH" : "K") + '</span>';
        }
        if (alive && p.kit) badges += '<span class="gtag kit">KIT</span>';
        if (alive && p.c4) badges += '<span class="gtag c4">C4</span>';
        if (alive && p.planting) badges += '<span class="gtag plant">PLANT</span>';
        if (alive && p.scoped) badges += '<span class="gtag scope">ZOOM</span>';
        if (alive && p.reloading) badges += '<span class="gtag reload">RLD</span>';
        if (alive && (p.flashed || (typeof p.flash_left === "number" && p.flash_left > 0.2))) {
          const flTxt = (typeof p.flash_left === "number" && p.flash_left > 0.2) ? ("FLASH " + p.flash_left.toFixed(1) + "s") : "FLASH";
          badges += '<span class="gtag flash">' + flTxt + '</span>';
        }
        if (alive && p.walking) badges += '<span class="gtag walk">SHIFT</span>';
        if (alive && p.in_air) badges += '<span class="gtag air">AIR</span>';
        if (alive && (p.ducking || p.crouching)) badges += '<span class="gtag duck">DUCK</span>';
        if (!alive) badges += '<span class="gtag">DEAD</span>';tag scope">ZOOM</span>';
        if (alive && p.reloading) badges += '<span class="gtag reload">RLD</span>';
        if (alive && p.flashed) badges += '<span class="gtag flash">FLASH</span>';
        if (alive && (p.ducking || p.crouching)) badges += '<span class="gtag duck">DUCK</span>';
        if (!alive) badges += '<span class="gtag">DEAD</span>';

       const avReady = showAvatars && ensureAvatarImage(p.steam_id);
        const avCls = alive ? col.cls : "dead";
        const idIconHtml = avReady
          ? '<span class="p-av-wrap">' +
              '<img class="p-av ' + avCls + '" src="/avatar/' + escapeHtml(String(p.steam_id).trim()) + '" alt="" />' +
              '<span class="p-av-badge ' + avCls + '">' + (alive ? p._num : "✕") + '</span>' +
            '</span>'
          : '<span class="pnum ' + avCls + '">' + (alive ? p._num : "✕") + '</span>';

        const pinCls = (pinnedKey && pinnedKey === p._key) ? " pinned" : "";
        html +=
          '<div class="pitem ' + col.cls + (alive ? "" : " dead") + pinCls + '" data-key="' + escapeHtml(p._key) + '">' +
            '<div class="prow">' +
              '<div class="p-id-wrap">' +
                idIconHtml +
                '<span class="pname">' + escapeHtml(p.name || "Player") + hTag + '</span>' +
                kdaHtml +
              '</div>' +
              moneyHtml +
            '</div>' +
            '<div class="pmeta">' +
              '<div class="badges">' + badges + '</div>' +
              '<span class="hpnum">' + (alive ? (hp + " HP") : "0 HP") + '</span>' +
            '</div>' +
            '<div class="hpbar"><div class="hpfill" style="width:' + hp + '%;background:' + col.fill + '"></div></div>' +
          '</div>';
      }
      return html;
    }

    function onCardClick(ev) {
      const card = ev.target.closest(".pitem");
      if (!card) return;
      const key = card.getAttribute("data-key");
      pinnedKey = (pinnedKey === key) ? null : key;
      lastCtHtml = "";
      lastTHtml = "";
      updateSidebar();
    }
    ctListEl.addEventListener("click", onCardClick);
    tListEl.addEventListener("click", onCardClick);

    function formatTeamBank(teamList) {
      const hasKnown = teamList.some((p) => typeof p.money === "number" && (p.money > 0 || !p.enemy));
      if (hasKnown) {
        const sum = teamList.reduce((acc, p) => acc + (typeof p.money === "number" ? p.money : 0), 0);
        return "$" + sum.toLocaleString("en-US");
      }
      const eqSum = teamList.reduce((acc, p) => acc + calcEquipValue(p), 0);
      return eqSum > 0 ? ("~$" + eqSum.toLocaleString("en-US") + tr("eqSuffix")) : "$—";
    }

    function formatClock(sec) {
      if (typeof sec !== "number" || sec < 0) return "--:--";
      const s = Math.ceil(sec);
      const m = Math.floor(s / 60);
      const r = s % 60;
      return String(m) + ":" + (r < 10 ? "0" : "") + String(r);
    }

    function kfTeamClass(team, isEnemy) {
      if (!ctColorsMode) return isEnemy ? "kf-en" : "kf-ct";
      if (team === 3) return "kf-ct";
      if (team === 2) return "kf-t";
      return isEnemy ? "kf-t" : "kf-ct";
    }

    function updateKillfeedUi() {
      if (!showKillfeed) return;
      const list = Array.isArray(current.killfeed) ? current.killfeed : [];
      const now = Date.now();
      const recent = list.filter((k) => !k.at || (now - k.at) < 12000).slice(0, 5);
      const sig = recent.map((k) => k.id).join(",");
      if (sig === lastKfSig) return;
      lastKfSig = sig;
      if (!recent.length) {
        killfeedEl.innerHTML = "";
        return;
      }
      let html = "";
      for (const k of recent) {
        const vCls = kfTeamClass(k.victimTeam, k.victimEnemy);
        if (k.killer) {
          const kCls = kfTeamClass(k.killerTeam, k.killerEnemy);
          const wepHtml = k.weapon ? '<span class="kf-wep">' + escapeHtml(k.weapon) + '</span>' : '<span class="kf-skull">✕</span>';
          html += '<div class="kf-row">let html = "";
      for (const k of recent) {
        const vCls = kfTeamClass(k.victimTeam, k.victimEnemy);
        let flagsHtml = "";
        if (k.headshot) flagsHtml += '<span class="kf-flag kf-hs">HS</span>';
        if (k.penetrated) flagsHtml += '<span class="kf-flag">WB</span>';
        if (k.noscope) flagsHtml += '<span class="kf-flag">NS</span>';
        if (k.thrusmoke) flagsHtml += '<span class="kf-flag">SMK</span>';
        if (k.killer) {
          const kCls = kfTeamClass(k.killerTeam, k.killerEnemy);
          const wepHtml = k.weapon ? '<span class="kf-wep">' + escapeHtml(k.weapon) + '</span>' : '<span class="kf-skull">✕</span>';
          html += '<div class="kf-row"><span class="' + kCls + '">' + escapeHtml(k.killer) + '</span>' + wepHtml + flagsHtml + '<span class="' + vCls + '">' + escapeHtml(k.victim) + '</span></div>';
        } else {
          html += '<div class="kf-row"><span class="kf-skull">✕</span>' + flagsHtml + '<span class="' + vCls + '">' + escapeHtml(k.victim) + '</span></div>';
        }
      }<span class="' + kCls + '">' + escapeHtml(k.killer) + '</span>' + wepHtml + '<span class="' + vCls + '">' + escapeHtml(k.victim) + '</span></div>';
        } else {
          html += '<div class="kf-row"><span class="kf-skull">✕</span><span class="' + vCls + '">' + escapeHtml(k.victim) + '</span></div>';
        }
      }
      killfeedEl.innerHTML = html;
    }

    function updateMatchHeader() {
      const sCt = current.score_ct;
      const sT = current.score_t;
      const sCtTxt = (typeof sCt === "number") ? String(sCt) : "-";
      const sTTxt = (typeof sT === "number") ? String(sT) : "-";
      scoreCtEl.textContent = sCtTxt;
      scoreTEl.textContent = sTTxt;
      chScoreCtEl.textContent = sCtTxt;
      chScoreTEl.textContent = sTTxt;

      const rNum = typeof current.round_num === "number"
        ? current.round_num
        : ((typeof sCt === "number" && typeof sT === "number") ? (sCt + sT + 1) : null);

      if (current.freezetime) {
        roundLabelEl.textContent = rNum ? (tr("roundWord") + " " + rNum + " · " + tr("buyPhase")) : tr("buyPhase");
      } else {
        roundLabelEl.textContent = rNum ? (tr("roundWord") + " " + rNum) : tr("matchWord");
      }

      if (Array.isArray(current.bomb) && current.bomb.length >= 2) {
        roundClockEl.textContent = "C4";
        roundClockEl.className = "m-clock low";
        chClockEl.textContent = "C4";
        return;
      }

      if (typeof current.round_left === "number" && current.round_left >= 0) {
        const elapsed = lastTs ? (Date.now() - lastTs) / 1000 : 0;
        const left = Math.max(0, current.round_left - elapsed);
        const clk = formatClock(left);
        roundClockEl.textContent = clk;
        chClockEl.textContent = clk;
        if (current.freezetime) roundClockEl.className = "m-clock freeze";
        else if (left <= 10) roundClockEl.className = "m-clock low";
        else roundClockEl.className = "m-clock";
      } else {
        roundClockEl.textContent = "--:--";
        chClockEl.textContent = "--:--";
        roundClockEl.className = current.freezetime ? "m-clock freeze" : "m-clock";
      }
    }

    function updateSidebar() {
      const players = current.players || [];
      const { ct, t, hasTeamNums } = splitTeams(players);

      if (hasTeamNums) {
        leftTitleEl.textContent = tr("teamCt");
        rightTitleEl.textContent = tr("teamT");
        ctHeadEl.textContent = tr("teamCt");
        tHeadEl.textContent = tr("teamT");
      } else {
        leftTitleEl.textContent = tr("teamAllies");
        rightTitleEl.textContent = tr("teamEnemies");
        ctHeadEl.textContent = tr("teamAllies");
        tHeadEl.textContent = tr("teamEnemies");
      }

      const ctA = ct.filter((p) => p.alive !== false).length;
      const tA = t.filter((p) => p.alive !== false).length;
      ctAliveEl.textContent = String(ctA) + tr("aliveSuffix");
      tAliveEl.textContent = String(tA) + tr("aliveSuffix");
      chAliveEl.textContent = ctA + "v" + tA;
      ctBankEl.textContent = formatTeamBank(ct);
      tBankEl.textContent = formatTeamBank(t);
      ctBuyEl.textContent = estimateBuy(ct);
      tBuyEl.textContent = estimateBuy(t);

      const localZ = Array.isArray(current.local_p) && current.local_p.length >= 3 ? current.local_p[2] : null;
      const nextCtHtml = buildTeamHtml(ct, localZ);
      const nextTHtml = buildTeamHtml(t, localZ);
      if (nextCtHtml !== lastCtHtml) {
        lastCtHtml = nextCtHtml;
        ctListEl.innerHTML = nextCtHtml;
      }
      if (nextTHtml !== lastTHtml) {
        lastTHtml = nextTHtml;
        tListEl.innerHTML = nextTHtml;
      }
    }

    function updateNadeState(nades) {
      const now = Date.now();
      const activeIds = new Set();
      const activeSmokeIds = new Set();

      for (let i = 0; i < nades.length; i++) {
        const nd = nades[i];
        if (!Array.isArray(nd.pos) || nd.pos.length < 2) continue;
        const nt = classifyNadeType(nd.type);
        const nid = nd.id !== undefined ? String(nd.id) : (nt + ":" + i);

        if (nt === "smoke") {
          activeSmokeIds.add(nid);
          const prev = smokeMotion.get(nid);
          if (!prev) {
            smokeMotion.set(nid, { x: nd.pos[0], y: nd.pos[1], movedAt: now });
          } else {
            const d = Math.hypot(nd.pos[0] - prev.x, nd.pos[1] - prev.y);
            if (d >= 8) {
              prev.x = nd.pos[0];
              prev.y = nd.pos[1];
              prev.movedAt = now;
            }
          }
        }

        const isStillSmoke = nt === "smoke" && smokeMotion.has(nid) && (now - smokeMotion.get(nid).movedAt >= 450);
        const isFlying = (nt === "fire")
          ? false
          : (nt === "smoke" ? (Boolean(nd.flying) && !isStillSmoke) : (nd.flying !== false));

        if (!isFlying) continue;
        activeIds.add(nid);
        let trk = nadeTrails.get(nid);
        if (!trk) { trk = { type: nt, pts: [] }; nadeTrails.set(nid, trk); }
        trk.type = nt;
        const last = trk.pts[trk.pts.length - 1];
        if (!last || Math.hypot(nd.pos[0] - last[0], nd.pos[1] - last[1]) > 14) {
          trk.pts.push([nd.pos[0], nd.pos[1], now]);
          if (trk.pts.length > 26) trk.pts.shift();
        }
      }

      for (const k of smokeMotion.keys()) {
        if (!activeSmokeIds.has(k)) smokeMotion.delete(k);
      }

      for (const [k, trk] of nadeTrails.entries()) {
        while (trk.pts.length && now - trk.pts[0][2] > 2600) trk.pts.shift();
        if (!trk.pts.length && !activeIds.has(k)) nadeTrails.delete(k);
      }
    }

    function checkAudioTriggers(state) {
      if (!soundEnabled) return;
      const now = Date.now();
      const planted = Array.isArray(state.bomb) && state.bomb.length >= 2;
      if (planted && !prevBombPlanted) {
        c4Warn10Fired = false;
        c4Warn5Fired = false;
        playAlert("plant");
      } else if (!planted) {
        c4Warn10Fired = false;
        c4Warn5Fired = false;
      }
      prevBombPlanted = planted;

      const defusing = planted && Boolean(state.bomb_defusing);
      if (defusing && !prevBombDefusing) playAlert("defuse");
      prevBombDefusing = defusing;

      if (Array.isArray(state.local_p) && state.local_p.length >= 2 && (now - lastProxAlertAt) > 5000) {
        const players = state.players || [];
        for (const p of players) {
          if (!p.enemy || p.alive === false || !Array.isArray(p.pos) || p.pos.length < 2) continue;
          const d = Math.hypot(p.pos[0] - state.local_p[0], p.pos[1] - state.local_p[1]);
          if (d < 460) {
            lastProxAlertAt = now;
            playAlert("prox");
            break;
          }
        }
      }
    }

    function applyIncoming(msg) {
      if (!msg || typeof msg !== "object") return;
      if (msg.mapBounds) mapBounds = msg.mapBounds;
      if (msg.state) {
        const prevMap = current.map;
        current = msg.state;

        if (typeof current.viewers === "number") {
          viewersPill.textContent = "👁 " + Math.max(1, current.viewers);
        }

        const rNum = current.round_num;
        const newRound = (typeof rNum === "number" && prevRoundNum !== null && rNum !== prevRoundNum)
          || (Boolean(current.freezetime) && !prevFreezetime);
        prevRoundNum = typeof rNum === "number" ? rNum : prevRoundNum;
        prevFreezetime = Boolean(current.freezetime);
const rNum = current.round_num;
        const nextResetAt = typeof current.round_reset_at === "number" ? current.round_reset_at : 0;
        const resetTriggered = nextResetAt > 0 && nextResetAt !== prevRoundResetAt;
        if (nextResetAt > 0) prevRoundResetAt = nextResetAt;

        const newRound = (typeof rNum === "number" && prevRoundNum !== null && rNum !== prevRoundNum)
          || (Boolean(current.freezetime) && !prevFreezetime)
          || resetTriggered;
        prevRoundNum = typeof rNum === "number" ? rNum : prevRoundNum;
        prevFreezetime = Boolean(current.freezetime);

        if ((prevMap && current.map && prevMap !== current.map) || newRound) {
          deathMarks.clear();
          trails.clear();
          nadeTrails.clear();
          smokeMotion.clear();
          shotFlashes.length = 0;
          seenShotSigs.clear();
          if (prevMap !== current.map) {
            smoothPlayers.clear();
            bgCacheSig = "";
          }
        }

        if (Array.isArray(current.shots_ev) && current.shots_ev.length) {
          const nowS = Date.now();
          for (let i = 0; i < current.shots_ev.length; i++) {
            const sh = current.shots_ev[i];
            if (!sh || !Array.isArray(sh.pos) || sh.pos.length < 2) continue;
            const sig = String(sh.name || "") + ":" + String(sh.at || "");
            if (seenShotSigs.has(sig)) continue;
            seenShotSigs.add(sig);
            if (seenShotSigs.size > 120) {
              const first = seenShotSigs.values().next().value;
              if (first) seenShotSigs.delete(first);
            }
            shotFlashes.push({ x: sh.pos[0], y: sh.pos[1], yaw: Number(sh.yaw) || 0, at: nowS });
            if (shotFlashes.length > 24) shotFlashes.shift();
          }
        }
        if ((prevMap && current.map && prevMap !== current.map) || newRound) {
          deathMarks.clear();
          trails.clear();
          nadeTrails.clear();
          smokeMotion.clear();
          if (prevMap !== current.map) {
            smoothPlayers.clear();
            bgCacheSig = "";
          }
        }

        const players = current.players || [];
        splitTeams(players);

        let respawnCount = 0;
        const aliveKeys = new Set();

        for (let i = 0; i < players.length; i++) {
          const p = players[i];
          const key = p._key;
          const isAlive = p.alive !== false && Array.isArray(p.pos) && p.pos.length >= 2;
          const wasAlive = prevAlive.get(key);

          if (wasAlive === true && !isAlive) {
            const sp = smoothPlayers.get(key);
            if (sp) {
              deathMarks.set(key, { x: sp.x, y: sp.y, color: getPlayerColor(p).fill, at: Date.now() });
            }
          } else if (wasAlive === false && isAlive) {
            respawnCount += 1;
            deathMarks.delete(key);
          }
          prevAlive.set(key, isAlive);

          if (!isAlive) continue;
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
            let trk = trails.get(key);
            if (!trk) { trk = []; trails.set(key, trk); }
            const last = trk[trk.length - 1];
            if (!last || Math.hypot(p.pos[0] - last[0], p.pos[1] - last[1]) > 22) {
              trk.push([p.pos[0], p.pos[1], Date.now()]);
              if (trk.length > 22) trk.shift();
            }
          }
        }

        if (respawnCount >= 3) {
          deathMarks.clear();
          trails.clear();
          nadeTrails.clear();
          smokeMotion.clear();
        }

        for (const k of smoothPlayers.keys()) {
          if (!aliveKeys.has(k)) {
            smoothPlayers.delete(k);
            trails.delete(k);
          }
        }

        updateNadeState(current.nades || []);
        checkAudioTriggers(current);

        const mk = getActiveMapKey();
        const bObj = mk ? mapBounds[mk] : null;
        floorBtn.style.display = (bObj && typeof bObj.lowerZ === "number") ? "inline-block" : "none";
        ensureMapImage(mk, isLowerActive(mk));
        updateMatchHeader();
        updateSidebar();
        updateKillfeedUi();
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
      } else if (current.bomb_pfunction updateBombBanner() {
      const hasPlanted = Array.isArray(current.bomb) && current.bomb.length >= 2;
      const planting = !hasPlanted && current.bomb_planting && typeof current.bomb_planting === "object" ? current.bomb_planting : null;

      if (!hasPlanted && !planting) {
        c4BarEl.className = "c4bar-wrap";
        c4DefTrackEl.className = "c4-def-track";
        c4DefBadgeEl.className = "c4-def-badge";
        return;
      }

      if (planting) {
        c4BarEl.className = "c4bar-wrap show planting";
        c4DefTrackEl.className = "c4-def-track";
        c4DefBadgeEl.className = "c4-def-badge";
        const elapsed = lastTs ? (Date.now() - lastTs) / 1000 : 0;
        const pLeft = typeof planting.left === "number" ? Math.max(0, planting.left - elapsed) : null;
        c4TagEl.textContent = tr("c4Planting") + (planting.name ? (" (" + planting.name + ")") : "");
        c4TimeEl.textContent = pLeft !== null ? (pLeft.toFixed(1) + "s") : "PLANT";
        const pct = pLeft !== null ? Math.max(0, Math.min(100, ((3.1 - pLeft) / 3.1) * 100)) : 50;
        c4FillEl.style.width = pct + "%";
        c4FillEl.style.background = "linear-gradient(90deg, #ffca57, #ff8a3d)";
        return;
      }

      const elapsed = lastTs ? (Date.now() - lastTs) / 1000 : 0;
      let left = null;
      if (typeof current.bomb_left === "number" && current.bomb_left >= 0) {
        left = Math.max(0, current.bomb_left - elapsed);
      } else if (current.bomb_planted_at) {
        left = Math.max(0, 40 - (Date.now() - current.bomb_planted_at) / 1000);
      }

      let defLeft = null;
      if (current.bomb_defusing && typeof current.bomb_defuse_left === "number" && current.bomb_defuse_left >= 0) {
        defLeft = Math.max(0, current.bomb_defuse_left - elapsed);
      }

      let canDefuse = current.bomb_can_defuse;
      if (canDefuse === null && defLeft !== null && left !== null) {
        canDefuse = defLeft < left;
      }

      if (current.bomb_defusing) {
        c4BarEl.className = "c4bar-wrap show " + (canDefuse === false ? "defuse-no" : "defuse-ok");
      } else {
        c4BarEl.className = "c4bar-wrap show";
      }

      if (left !== null) {
        if (left <= 10 && !c4Warn10Fired) { c4Warn10Fired = true; playAlert("c4_10"); }
        if (left <= 5 && !c4Warn5Fired) { c4Warn5Fired = true; playAlert("c4_5"); }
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

      if (current.bomb_defusing && defLeft !== null) {
        const defBase = defLeft > 5.2 ? 10 : 5;
        const dPct = Math.max(0, Math.min(100, (defLeft / defBase) * 100));
        c4DefTrackEl.className = "c4-def-track show";
        c4DefFillEl.style.width = dPct + "%";
        c4DefFillEl.style.background = canDefuse === false ? "#ff5773" : "#4ff7a8";
        c4DefBadgeEl.className = "c4-def-badge show " + (canDefuse === false ? "no" : "ok");
        c4DefBadgeEl.textContent = (canDefuse === false ? tr("c4DefNo") : tr("c4DefOk")) + " " + defLeft.toFixed(1) + "s";
      } else {
        c4DefTrackEl.className = "c4-def-track";
        c4DefBadgeEl.className = "c4-def-badge";
      }

      c4TagEl.textContent = current.bomb_defusing ? tr("c4Defusing") : tr("c4Planted");
    }lanted_at) {
        left = Math.max(0, 40 - (Date.now() - current.bomb_planted_at) / 1000);
      }

      if (left !== null) {
        if (left <= 10 && !c4Warn10Fired) { c4Warn10Fired = true; playAlert("c4_10"); }
        if (left <= 5 && !c4Warn5Fired) { c4Warn5Fired = true; playAlert("c4_5"); }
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
      c4TagEl.textContent = current.bomb_defusing ? tr("c4Defusing") : tr("c4Planted");
    }

    function renderFrame(nowMs) {
      requestAnimationFrame(renderFrame);
      if (document.hidden) {
        lastFrameMs = nowMs;
        return;
      }

      const dt = lastFrameMs ? Math.min(0.1, (nowMs - lastFrameMs) / 1000) : 0.016;
      lastFrameMs = nowMs;
      const smoothFactor = 1 - Math.exp(-15 * dt);

      updateBombBanner();
      updateMatchHeader();

      const gameMap = normalizeMapName(current.map);
      const mapKey = getActiveMapKey();
      const matched = Boolean(gameMap && mapBounds[gameMap]);
      mapEl.textContent = (gameMap || "-") + (matched ? "" : (gameMap ? tr("autoTag") : ""));

      const flipY = getActiveFlipY();
      const lower = isLowerActive(mapKey);
      const mapImg = mapKey ? ensureMapImage(mapKey, lower) : null;
      const pad = mapKey ? 0 : 34;
      const b = computeSquareBounds(current);

      rebuildBgLayer(mapImg, pad);

      let selfSp = null;
      for (const sp of smoothPlayers.values()) {
        sp.x += (sp.tx - sp.x) * smoothFactor;
        sp.y += (sp.ty - sp.y) * smoothFactor;
        sp.z += (sp.tz - sp.z) * smoothFactor;
        sp.yaw = lerpAngle(sp.yaw, sp.tyaw, smoothFactor);
        if (sp.meta && sp.meta.self) selfSp = sp;
      }

      ctx.fillStyle = "#090d16";
      ctx.fillRect(0, 0, LOGICAL_SIZE, LOGICAL_SIZE);

      let camRot = 0;
      ctx.save();
      if (followLocal && selfSp) {
        const [sx, sy] = toCanvas(selfSp.x, selfSp.y, b, flipY, pad);
        const selfRad = ((flipY ? selfSp.yaw : -selfSp.yaw) * Math.PI) / 180;
        camRot = -Math.PI / 2 - selfRad;
        ctx.translate(LOGICAL_SIZE / 2, LOGICAL_SIZE / 2);
        ctx.scale(camZoom, camZoom);
        ctx.rotate(camRot);
        ctx.translate(-sx, -sy);
      } else if (camZoom !== 1 || camPanX !== 0 || camPanY !== 0) {
        ctx.translate(LOGICAL_SIZE / 2 + camPanX, LOGICAL_SIZE / 2 + camPanY);
        ctx.scale(camZoom, camZoom);
        ctx.translate(-LOGICAL_SIZE / 2, -LOGICAL_SIZE / 2);
      }

      ctx.drawImage(bgCanvas, 0, 0);

      const invZ = (1 / Math.sqrt(camZoom)) * (Number(sizeSlider.value) / 100);
      const worldToPx = (LOGICAL_SIZE - pad * 2) / Math.max(1, b.maxX - b.minX);
      const bObj = getActiveBoundsObj();

      if (showCallouts && bObj && Array.isArray(bObj.callouts)) {
        const fs = 10 * invZ;
        ctx.font = "700 " + fs.toFixed(1) + "px Inter, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const useEn = currentLang === "en";
        for (const item of bObj.callouts) {
          const label = item.length >= 4 ? (useEn ? item[1] : item[0]) : item[0];
          const wx = item.length >= 4 ? item[2] : item[1];
          const wy = item.length >= 4 ? item[3] : item[2];
          const [cx, cy] = toCanvas(wx, wy, b, flipY, pad);
          ctx.save();
          ctx.translate(cx, cy);
          if (camRot !== 0) ctx.rotate(-camRot);
          const tw = ctx.measureText(label).width;
          ctx.fillStyle = "rgba(8, 12, 20, 0.56)";
          ctx.fillRect(-tw / 2 - 4 * invZ, -7 * invZ, tw + 8 * invZ, 14 * invZ);
          ctx.fillStyle = "rgba(196, 214, 242, 0.78)";
          ctx.fillText(label, 0, 0.5 * invZ);
          ctx.restore();
        }
      }

      if (showSites && bObj && bObj.sites) {
        for (const [label, coords] of Object.entries(bObj.sites)) {
          if (mapKey === "de_nuke" && label === "B" && !lower) continue;
          if (mapKey === "de_nuke" && label === "A" && lower) continue;
          const [sx, sy] = toCanvas(coords[0], coords[1], b, flipY, pad);
          ctx.save();
          ctx.translate(sx, sy);
          if (camRot !== 0) ctx.rotate(-camRot);
          ctx.fillStyle = "rgba(255, 198, 66, 0.14)";
          ctx.strokeStyle = "rgba(255, 198, 66, 0.52)";
          ctx.lineWidth = 1.5 * invZ;
          ctx.beginPath();
          ctx.arc(0, 0, 15 * invZ, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "rgba(255, 214, 102, 0.9)";
          ctx.font = "800 " + (13 * invZ).toFixed(1) + "px Inter, system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(label, 0, 1 * invZ);
          ctx.restore();
        }
      }

      if (showTrails && nadeTrails.size) {
        const now = Date.now();
        for (const trk of nadeTrails.values()) {
          if (trk.pts.length < 2) continue;
          const st = NADE_STYLE[trk.type] || NADE_STYLE.unknown;
          ctx.save();
          ctx.setLineDash([4 * invZ, 4 * invZ]);
          ctx.strokeStyle = st.stroke;
          ctx.lineWidth = 1.8 / camZoom;
          ctx.globalAlpha = 0.72;
          ctx.beginPath();
          for (let i = 0; i < trk.pts.length; i++) {
            if (now - trk.pts[i][2] > 2600) continue;
            const [gx, gy] = toCanvas(trk.pts[i][0], trk.pts[i][1], b, flipY, pad);
            if (i === 0) ctx.moveTo(gx, gy);
            else ctx.lineTo(gx, gy);
          }
          ctx.stroke();
          ctx.restore();
        }
      }

      const nades = current.nades || [];
      const nowWall = Date.now();
      const elapsedSec = lastTs ? Math.max(0, (nowWall - lastTs) / 1000) : 0;

      for (let i = 0; i < nades.length; i++) {
        const nd = nades[i];
        if (!Array.isArray(nd.pos) || nd.pos.length < 2) continue;
        const [nx, ny] = toCanvas(nd.pos[0], nd.pos[1], b, flipY, pad);
        const nt = classifyNadeType(nd.type);
        const nid = nd.id !== undefined ? String(nd.id) : (nt + ":" + i);
        const isStillSmoke = nt === "smoke" && smokeMotion.has(nid) && (nowWall - smokeMotion.get(nid).movedAt >= 450);
        const isFlying = (nt === "fire")
          ? false
          : (nt === "smoke" ? (Boolean(nd.flying) && !isStillSmoke) : (nd.flying !== false));

        if (!isFlying && nt === "smoke") {
          const wr = (typeof nd.radius === "number" && nd.radius > 20) ? nd.radius : 155;
          const sr = Math.max(18, wr * worldToPx);
          const dur = (typeof nd.duration === "number" && nd.duration > 0) ? nd.duration : 18;
          const rem = typeof nd.time_left === "number" ? Math.max(0, nd.time_left - elapsedSec) : null;

          const grad = ctx.createRadialGradient(nx, ny, sr * 0.15, nx, ny, sr);
          grad.addColorStop(0, "rgba(218, 232, 250, 0.58)");
          grad.addColorStop(0.7, "rgba(184, 202, 226, 0.42)");
          grad.addColorStop(1, "rgba(148, 168, 196, 0.18)");
          ctx.fillStyle = grad;
          ctx.strokeStyle = "rgba(226, 238, 255, 0.35)";
          ctx.lineWidth = 1.5 / camZoom;
          ctx.beginPath();
          ctx.arc(nx, ny, sr, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          if (rem !== null) {
            const frac = Math.max(0, Math.min(1, rem / dur));
            ctx.strokeStyle = rem <= 3 ? "#ffca57" : "#dbeafe";
            ctx.lineWidth = 2.4 / camZoom;
            ctx.beginPath();
            ctx.arc(nx, ny, sr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
            ctx.stroke();
          }

          ctx.save();
          ctx.translate(nx, ny);
          if (camRot !== 0) ctx.rotate(-camRot);
          ctx.fillStyle = "rgba(240, 248, 255, 0.94)";
          ctx.font = "800 " + (9.5 * invZ).toFixed(1) + "px Inter, system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(rem !== null ? (Math.ceil(rem) + "s") : "SMOKE", 0, 0);
          ctx.restore();
        } else if (!isFlying && (nt === "fire" || nt === "molotov" || nt === "incendiary")) {
          const wr = (typeof nd.radius === "number" && nd.radius > 20) ? nd.radius : 135;
          const fr = Math.max(16, wr * worldToPx);
          const dur = (typeof nd.duration === "number" && nd.duration > 0) ? nd.duration : 7;
          const rem = typeof nd.time_left === "number" ? Math.max(0, nd.time_left - elapsedSec) : null;

          const grad = ctx.createRadialGradient(nx, ny, fr * 0.12, nx, ny, fr);
          grad.addColorStop(0, "rgba(255, 145, 42, 0.56)");
          grad.addColorStop(1, "rgba(255, 62, 24, 0.18)");
          ctx.fillStyle = grad;
          ctx.strokeStyle = "rgba(255, 174, 62, 0.4)";
          ctx.lineWidth = 1.5 / camZoom;
          ctx.beginPath();
          ctx.arc(nx, ny, fr, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke()} else if (!isFlying && (nt === "fire" || nt === "molotov" || nt === "incendiary")) {
          const dur = (typeof nd.duration === "number" && nd.duration > 0) ? nd.duration : 7;
          const rem = typeof nd.time_left === "number" ? Math.max(0, nd.time_left - elapsedSec) : null;

          if (Array.isArray(nd.points) && nd.points.length > 0) {
            const puffR = Math.max(8, 36 * worldToPx);
            ctx.save();
            for (let pi = 0; pi < nd.points.length; pi++) {
              const pt = nd.points[pi];
              if (!Array.isArray(pt) || pt.length < 2) continue;
              const [fx, fy] = toCanvas(pt[0], pt[1], b, flipY, pad);
              const fg = ctx.createRadialGradient(fx, fy, puffR * 0.15, fx, fy, puffR);
              fg.addColorStop(0, "rgba(255, 160, 48, 0.52)");
              fg.addColorStop(1, "rgba(255, 58, 22, 0.08)");
              ctx.fillStyle = fg;
              ctx.beginPath();
              ctx.arc(fx, fy, puffR, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          } else {
            const wr = (typeof nd.radius === "number" && nd.radius > 20) ? nd.radius : 135;
            const fr = Math.max(16, wr * worldToPx);
            const grad = ctx.createRadialGradient(nx, ny, fr * 0.12, nx, ny, fr);
            grad.addColorStop(0, "rgba(255, 145, 42, 0.56)");
            grad.addColorStop(1, "rgba(255, 62, 24, 0.18)");
            ctx.fillStyle = grad;
            ctx.strokeStyle = "rgba(255, 174, 62, 0.4)";
            ctx.lineWidth = 1.5 / camZoom;
            ctx.beginPath();
            ctx.arc(nx, ny, fr, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            if (rem !== null) {
              const frac = Math.max(0, Math.min(1, rem / dur));
              ctx.strokeStyle = "#ffb838";
              ctx.lineWidth = 2.4 / camZoom;
              ctx.beginPath();
              ctx.arc(nx, ny, fr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
              ctx.stroke();
            }
          }

          if (rem !== null) {
            ctx.save();
            ctx.translate(nx, ny);
            if (camRot !== 0) ctx.rotate(-camRot);
            ctx.fillStyle = "#fff1d6";
            ctx.font = "800 " + (9.5 * invZ).toFixed(1) + "px Inter, system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(rem.toFixed(1) + "s", 0, 0);
            ctx.restore();
          };

          if (rem !== null) {
            const frac = Math.max(0, Math.min(1, rem / dur));
            ctx.strokeStyle = "#ffb838";
            ctx.lineWidth = 2.4 / camZoom;
            ctx.beginPath();
            ctx.arc(nx, ny, fr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
            ctx.stroke();

            ctx.save();
            ctx.translate(nx, ny);
            if (camRot !== 0) ctx.rotate(-camRot);
            ctx.fillStyle = "#fff1d6";
            ctx.font = "800 " + (9.5 * invZ).toFixed(1) + "px Inter, system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(rem.toFixed(1) + "s", 0, 0);
            ctx.restore();
          }
        } else {
          const st = NADE_STYLE[nt] || NADE_STYLE.unknown;
          ctx.fillStyle = st.fill;
          ctx.strokeStyle = "#080c14";
          ctx.lineWidth = 1.5 * invZ;
          ctx.beginPath();
          ctx.arc(nx, ny, 5 * invZ, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.save();
          ctx.translate(nx, ny);
          if (camRot !== 0) ctx.rotate(-camRot);
          ctx.fillStyle = st.stroke;
          ctx.font = "800 " + (9 * invZ).toFixed(1) + "px Inter, system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(st.tag, 0, -8 * invZ);
          ctx.restore();
        }
      }

      for (const dm of deathMarks.values()) {
        const [dx, dy] = toCanvas(dm.x, dm.y, b, flipY, pad);
        const s = 5.5 * invZ;
        ctx.save();
        ctx.strokeStyle = dm.color;
        ctx.globalAlpha = 0.65;
        ctx.lineWidth = 2.2 * invZ;
        ctx.beginPath();
        ctx.moveTo(dx - s, dy - s); ctx.lineTo(dx + s, dy + s);
        ctx.moveTo(dx + s, dy - s); ctx.lineTo(dx - s, dy + s);
        ctx.stroke();
        ctx.restore();
      }

      if (showTrails) {
        const cutoff = Date.now() - 4500;
        for (const [key, pts] of trails.entries()) {
          while (pts.length && pts[0][2] < cutoff) pts.shift();
          if (pts.length < 2) continue;
          const sp = smoothPlayers.get(key);
          if (!sp) continue;
          const col = getPlayerColor(sp.meta);
          for (let i = 1; i < pts.length; i++) {
            const alpha = (i / pts.length) * 0.48;
            const [x1, y1] = toCanvas(pts[i - 1][0], pts[i - 1][1], b, flipY, pad);
            const [x2, y2] = toCanvas(pts[i][0], pts[i][1], b, flipY, pad);
            ctx.strokeStyle = "rgba(" + col.rgb + ", " + alpha.toFixed(2) + ")";
            ctx.lineWidth = 2.4 / camZoom;
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
          }
        }
      }

      const localZ = Array.isArray(cif (showDrops && Array.isArray(current.dropped_weapons) && current.dropped_weapons.length) {
        const fs = 8.8 * invZ;
        ctx.font = "800 " + fs.toFixed(1) + "px Inter, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        for (let i = 0; i < current.dropped_weapons.length; i++) {
          const dw = current.dropped_weapons[i];
          if (!dw || !Array.isArray(dw.pos) || dw.pos.length < 2) continue;
          const [wx, wy] = toCanvas(dw.pos[0], dw.pos[1], b, flipY, pad);
          const lbl = String(dw.name || "");
          if (!lbl) continue;
          const isGold = SNIPERS.has(lbl);
          ctx.save();
          ctx.translate(wx, wy);
          if (camRot !== 0) ctx.rotate(-camRot);
          const tw = ctx.measureText(lbl).width;
          ctx.fillStyle = "rgba(8, 12, 20, 0.78)";
          ctx.strokeStyle = isGold ? "rgba(255, 211, 107, 0.75)" : "rgba(130, 165, 220, 0.5)";
          ctx.lineWidth = 1.1 * invZ;
          ctx.fillRect(-tw / 2 - 4 * invZ, -6.5 * invZ, tw + 8 * invZ, 13 * invZ);
          ctx.strokeRect(-tw / 2 - 4 * invZ, -6.5 * invZ, tw + 8 * invZ, 13 * invZ);
          ctx.fillStyle = isGold ? "#ffd36b" : "#cddcf5";
          ctx.fillText(lbl, 0, 0.4 * invZ);
          ctx.restore();
        }
      }

      if (shotFlashes.length) {
        const nowS = Date.now();
        for (let i = shotFlashes.length - 1; i >= 0; i--) {
          const sf = shotFlashes[i];
          const age = nowS - sf.at;
          if (age > 340) {
            shotFlashes.splice(i, 1);
            continue;
          }
          const alpha = 1 - age / 340;
          const [sx, sy] = toCanvas(sf.x, sf.y, b, flipY, pad);
          const srad = ((flipY ? sf.yaw : -sf.yaw) * Math.PI) / 180;
          ctx.save();
          ctx.strokeStyle = "rgba(255, 232, 130, " + (alpha * 0.92).toFixed(2) + ")";
          ctx.lineWidth = (2.2 * alpha + 0.6) * invZ;
          ctx.beginPath();
          ctx.moveTo(sx + Math.cos(srad) * 10 * invZ, sy + Math.sin(srad) * 10 * invZ);
          ctx.lineTo(sx + Math.cos(srad) * 88 * invZ, sy + Math.sin(srad) * 88 * invZ);
          ctx.stroke();
          ctx.restore();
        }
      }urrent.local_p) && current.local_p.length >= 3 ? current.local_p[2] : null;
      const mode = labelModeEl.value;

      for (const sp of smoothPlayers.values()) {
        const p = sp.meta;
        const col = getPlayerColor(p);
        const [cx, cy] = toCanvas(sp.x, sp.y, b, flipY, pad);
        const rad = ((flipY ? sp.yaw : -sp.yaw) * Math.PI) / 180;
        const weapons = getPlayerWeapons(p);
        const primaryW = weapons[0] || String(p.weapon || "");
        const isSniper = SNIPERS.has(primaryW) || SNIPERS.has(String(p.weapon || ""));
        const isDuck = Boolean(p.ducking || p.crouching);
        const avImg = showAvatars ? ensureAvatarImage(p.steam_id) : null;
        const baseR = avImg ? (p.self ? 13.5 : (isDuck ? 11.2 : 12.5)) : (p.self ? 10.5 : (isDuck ? 8.2 : 9.5));
        const r = baseR * invZ;

        if (pinnedKey &&if (showNoise && p.noisy) {
          const pulseN = (20 + ((nowMs / 16) % 24)) * invZ;
          const alphaN = Math.max(0.08, 0.48 - ((pulseN / invZ - 20) / 24) * 0.4);
          ctx.save();
          ctx.strokeStyle = "rgba(" + col.rgb + ", " + alphaN.toFixed(2) + ")";
          ctx.lineWidth = 1.4 * invZ;
          ctx.setLineDash([4 * invZ, 4 * invZ]);
          ctx.beginPath();
          ctx.arc(cx, cy, r + pulseN * 0.65, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        if (p.hurt) {
          ctx.strokeStyle = "rgba(255, 59, 92, 0.95)";
          ctx.lineWidth = 3.2 * invZ;
          ctx.beginPath();
          ctx.arc(cx, cy, r + 6.5 * invZ, 0, Math.PI * 2);
          ctx.stroke();
        }

        if (p.planting) {
          const pr = r + (4 + Math.sin(nowMs / 120) * 3) * invZ;
          ctx.strokeStyle = "#ffca57";
          ctx.lineWidth = 2.6 * invZ;
          ctx.beginPath();
          ctx.arc(cx, cy, pr, 0, Math.PI * 2);
          ctx.stroke();
        } pinnedKey === p._key) {
          const pingR = r + (6 + ((nowMs / 18) % 18)) * invZ;
          ctx.strokeStyle = "rgba(72, 229, 255, 0.85)";
          ctx.lineWidth = 2.2 * invZ;
          ctx.beginPath();
          ctx.arc(cx, cy, pingR, 0, Math.PI * 2);
          ctx.stroke();
        }

        if (p.scoped) {
          ctx.save();
          ctx.strokeStyle = "rgba(255, 87, 115, 0.72)";
          ctx.lineWidth = 1.6 * invZ;
          ctx.setLineDash([5 * invZ, 4 * invZ]);
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(rad) * 145 * invZ, cy + Math.sin(rad) * 145 * invZ);
          ctx.stroke();
          ctx.restore();
        } else if (showCones) {
          ctx.fillStyle = "rgba(" + col.rgb + ", 0.17)";
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, 42 * invZ, rad - 0.34, rad + 0.34);
          ctx.closePath();
          ctx.fill();
        }

        const tipDist = r + 7.5 * invZ;
        const baseDist = r - 1.5 * invZ;
        ctx.fillStyle = col.fill;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(rad) * tipDist, cy + Math.sin(rad) * tipDist);
        ctx.lineTo(cx + Math.cos(rad - 0.45) * baseDist, cy + Math.sin(rad - 0.45) * baseDist);
        ctx.lineTo(cx + Math.cos(rad + 0.45) * baseDist, cy + Math.sin(rad + 0.45) * baseDist);
        ctx.closePath();
        ctx.fill();

        if (p.flashed) {
          ctx.strokeStyle = "rgba(255, 255, 255, 0.96)";
          ctx.lineWidth = 2.6 * invZ;
          ctx.beginPath();
          ctx.arc(cx, cy, r + 4.5 * invZ, 0, Math.PI * 2);
          ctx.stroke();
        } else if (p.reloading) {
          const rot = (nowMs / 240) % (Math.PI * 2);
          ctx.strokeStyle = "#ffca57";
          ctx.lineWidth = 2.4 * invZ;
          ctx.beginPath();
          ctx.arc(cx, cy, r + 4 * invZ, rot, rot + Math.PI * 1.25);
          ctx.stroke();
        } else if (isSniper) {
          ctx.strokeStyle = "#ffd36b";
          ctx.lineWidth = 2.2 * invZ;
          ctx.beginPath();
          ctx.arc(cx, cy, r + 3.5 * invZ, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = "#0a0f1a";
        ctx.beginPath();
        ctx.arc(cx, cy, r + (avImg ? 2.0 : 1.4) * invZ, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = col.fill;
        ctx.beginPath();
        ctx.arc(cx, cy, avImg ? (r + 0.6 * invZ) : (r * 0.84), 0, Math.PI * 2);
        ctx.fill();

        if (avImg) {
          const avR = r * 0.78;
          ctx.save();
          ctx.translate(cx, cy);
          if (camRot !== 0) ctx.rotate(-camRot);
          ctx.beginPath();
          ctx.arc(0, 0, avR, 0, Math.PI * 2);
          ctx.clip();
          ctx.drawImage(avImg, -avR, -avR, avR * 2, avR * 2);
          ctx.restore();
        }

        const hpFrac = Math.max(0, Math.min(1, (Number(p.hp) || 0) / 100));
        ctx.strokeStyle = p.self ? "#4ff7a8" : (hpFrac > 0.35 ? "#ffffff" : "#ff4d6d");
        ctx.lineWidth = (avImg ? 1.8 : 2.1) * invZ;
        ctx.beginPath();
        ctx.arc(cx, cy, r + (avImg ? 1.4 : 0.3) * invZ, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * hpFrac);
        ctx.stroke();

        if (p.c4) {
          ctx.fillStyle = "#ffca57";
          ctx.beginPath();
          ctx.arc(cx + r * 0.85, cy - r * 0.85, 3.8 * invZ, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.save();
        ctx.translate(cx, cy);
        if (camRot !== 0) ctx.rotate(-camRot);

        const num = slotMap.get(p._key) || "";
        if (mode !== "off") {
          if (avImg) {
            const bx = r * 0.72;
            const by = r * 0.72;
            ctx.fillStyle = "#070b12";
            ctx.beginPath();
            ctx.arc(bx, by, 5.5 * invZ, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = col.fill;
            ctx.beginPath();
            ctx.arc(bx, by, 4.6 * invZ, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#070b12";
            ctx.font = "900 " + (7.6 * invZ).toFixed(1) + "px Inter, system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(String(num), bx, by + 0.4 * invZ);
          } else {
            ctx.fillStyle = "#070b12";
            ctx.font = "800 " + (9.5 * invZ).toFixed(1) + "px Inter, system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(String(num), 0, 0.5 * invZ);
          }
        }

        if (!p.self && localZ !== null) {
          const dz = sp.z - localZ;
          if (dz > 95 || dz < -95) {
            ctx.fillStyle = "#ffffff";
            ctx.font = "800 " + (10 * invZ).toFixed(1) + "px Inter, system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(dz > 0 ? "▲" : "▼", 15 * invZ, 0);
          }
        }

        let tagText = "";
        if (mode === "name") tagText = String(p.name || "Player") + " [" + String(p.hp ?? 0) + "]";
        else if (mode === "weapon" && primaryW) tagText = primaryW;
        else if (mode === "hltv" && (isSniperlet tagText = "";
        const flLeft = typeof p.flash_left === "number" ? p.flash_left : 0;
        if (mode === "name") tagText = String(p.name || "Player") + " [" + String(p.hp ?? 0) + "]";
        else if (mode === "weapon" && primaryW) {
          tagText = primaryW + (typeof p.clip === "number" ? (" (" + p.clip + ")") : "");
        } else if (mode === "hltv") {
          if (p.planting) tagText = "PLANT";
          else if (flLeft > 0.2) tagText = "FL " + flLeft.toFixed(1) + "s";
          else if (p.reloading) tagText = "RLD";
          else if (isSniper || p.scoped) tagText = primaryW || "ZOOM";
        } || p.scoped || p.reloading)) {
          tagText = p.reloading ? "RLD" : (primaryW || "ZOOM");
        }

        if (tagText) {
          const fs = 10.5 * invZ;
          ctx.font = "700 " + fs.toFixed(1) + "px Inter, system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "alphabetic";
          const tw = ctx.measureText(tagText).width;
          const bh = 15 * invZ;
          const by = -r - 6 * invZ;
          ctx.fillStyle = "rgba(8, 12, 20, 0.86)";
          ctx.fillRect(-tw / 2 - 4 * invZ, by - bh + 3 * invZ, tw + 8 * invZ, bh);
          ctx.fillStyle = p.reloading ? "#ffca57" : (isSniper && mode !== "name" ? "#ffd36b" : "#eaf2ff");
          ctx.fillText(tagText, 0, by);
        }

        ctx.restore();
      }

      if (Array.isArray(current.bomb_dropped) && current.bomb_dropped.length >= 2 && !(Array.isArray(current.bomb) && current.bomb.length >= 2)) {
        const [dx, dy] = toCanvas(current.bomb_dropped[0], current.bomb_dropped[1], b, flipY, pad);
        const s = 7 * invZ;
        ctx.save();
        ctx.translate(dx, dy);
        ctx.fillStyle = "rgba(255, 196, 61, 0.22)";
        ctx.strokeStyle = "#ffc43d";
        ctx.lineWidth = 2 * invZ;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(s, 0);
        ctx.lineTo(0, s);
        ctx.lineTo(-s, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        if (camRot !== 0) ctx.rotate(-camRot);
        ctx.fillStyle = "#ffd66b";
        ctx.font = "800 " + (9.5 * invZ).toFixed(1) + "px Inter, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("C4 DROP", 0, -10 * invZ);
        ctx.restore();
      }

      if (Array.isArray(current.bomb) && current.bomb.length >= 2) {
        const [bx, by] = toCanvas(current.bomb[0], current.bomb[1], b, flipY, pad);
        const pulse = (10 + Math.sin(nowMs / 150) * 5) * invZ;
        ctx.strokeStyle = current.bomb_defusing ? "rgba(72, 229, 255, 0.92)" : "rgba(255, 196, 61, 0.88)";
        ctx.lineWidth = 2.4 * invZ;
        ctx.beginPath();
        ctx.arc(bx, by, pulse, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = current.bomb_defusing ? "#48e5ff" : "#ffc43d";
        ctx.beginPath();
        ctx.arc(bx, by, 6.5 * invZ, 0, Math.PI * 2);
        ctx.fill();if (current.bomb_planting && Array.isArray(current.bomb_planting.pos) && current.bomb_planting.pos.length >= 2 && !(Array.isArray(current.bomb) && current.bomb.length >= 2)) {
        const [px, py] = toCanvas(current.bomb_planting.pos[0], current.bomb_planting.pos[1], b, flipY, pad);
        const pulseP = (12 + Math.sin(nowMs / 110) * 5) * invZ;
        ctx.strokeStyle = "rgba(255, 202, 87, 0.92)";
        ctx.lineWidth = 2.4 * invZ;
        ctx.beginPath();
        ctx.arc(px, py, pulseP, 0, Math.PI * 2);
        ctx.stroke();

        ctx.save();
        ctx.translate(px, py);
        if (camRot !== 0) ctx.rotate(-camRot);
        ctx.fillStyle = "#ffd66b";
        ctx.font = "800 " + (10 * invZ).toFixed(1) + "px Inter, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("PLANTING", 0, -14 * invZ);
        ctx.restore();
      }

      if (Array.isArray(current.bomb) && current.bomb.length >= 2) {
        const [bx, by] = toCanvas(current.bomb[0], current.bomb[1], b, flipY, pad);
        const pulse = (10 + Math.sin(nowMs / 150) * 5) * invZ;
        let bCol = "#ffc43d";
        let bStroke = "rgba(255, 196, 61, 0.88)";
        if (current.bomb_defusing) {
          if (current.bomb_can_defuse === false) {
            bCol = "#ff5773";
            bStroke = "rgba(255, 87, 115, 0.95)";
          } else if (current.bomb_can_defuse === true) {
            bCol = "#4ff7a8";
            bStroke = "rgba(79, 247, 168, 0.95)";
          } else {
            bCol = "#48e5ff";
            bStroke = "rgba(72, 229, 255, 0.92)";
          }
        }
        ctx.strokeStyle = bStroke;
        ctx.lineWidth = 2.4 * invZ;
        ctx.beginPath();
        ctx.arc(bx, by, pulse, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = bCol;
        ctx.beginPath();
        ctx.arc(bx, by, 6.5 * invZ, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(bx, by);
        if (camRot !== 0) ctx.rotate(-camRot);
        ctx.fillStyle = bCol;
        ctx.font = "800 " + (11 * invZ).toFixed(1) + "px Inter, system-ui, sans-serif";
        ctx.textAlign = "center";
        let c4Lbl = "C4";
        if (current.bomb_defusing && typeof current.bomb_defuse_left === "number") {
          const dRem = Math.max(0, current.bomb_defuse_left - elapsedSec);
          c4Lbl = "DEF " + dRem.toFixed(1) + "s";
        }
        ctx.fillText(c4Lbl, 0, -12 * invZ);
        ctx.restore();
      }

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
    }

    setInterval(() => {
      updateKillfeedUi();
      if (!lastTs) {
        ageEl.textContent = tr("noData");
        ageEl.className = "pill warn";
        return;
      }
      const diff = Date.now() - lastTs;
      ageEl.textContent = (diff / 1000).toFixed(1) + tr("secSuffix");
      ageEl.className = diff < 2500 ? "pill ok" : "pill warn";
    }, 300);

    async function pollState() {
      if (sseConnected || document.hidden) return;
      try {
        const resp = await fetch("/state?room=" + encodeURIComponent(currentRoom), { cache: "no-store" });
        if (resp.ok) {
          const msg = await resp.json();
          applyIncoming(msg);
          if (!sseConnected) {
            connState = "http";
            renderConnBadge();
          }
        }
      } catch (_) {}
    }

    function connectStream() {
      if (activeEs) {
        try { activeEs.close(); } catch (_) {}
        activeEs = null;
      }
      sseConnected = false;
      connState = "init";
      renderConnBadge();
      if (typeof EventSource === "undefined") return;

      const es = new EventSource("/events?room=" + encodeURIComponent(currentRoom));
      activeEs = es;
      es.onopen = () => {
        if (activeEs !== es) return;
        sseConnected = true;
        connState = "sse";
        renderConnBadge();
      };
      es.onerror = () => {
        if (activeEs !== es) return;
        sseConnected = false;
        connState = "fallback";
        renderConnBadge();
      };
      es.onmessage = (ev) => {
        if (activeEs !== es) return;
        try { applyIncoming(JSON.parse(ev.data)); } catch (_) {}
      };
    }

    applyLanguageUi();
    setInterval(pollState, 400);
    connectStream();
    pollState();
    requestAnimationFrame(renderFrame);
  </script>
</body>
</html>`;

function renderHtmlPage() {
  if (!renderedHtmlCache) {
    renderedHtmlCache = HTML_TEMPLATE.replace("__MAP_BOUNDS_JSON__", JSON.stringify(MAP_BOUNDS));
  }
  return renderedHtmlCache;
}

function setCors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Radar-Token, X-Radar-Room");
}

function parseUrlParts(reqUrl) {
  try {
    const u = new URL(reqUrl || "/", "http://localhost");
    return { pathname: u.pathname, params: u.searchParams };
  } catch (_) {
    return { pathname: (reqUrl || "/").split("?")[0], params: new URLSearchParams() };
  }
}

const server = http.createServer(async (req, res) => {
  setCors(res);

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const { pathname, params } = parseUrlParts(req.url);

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
    res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
    return;
  }

  if (req.method === "GET" && pathname === "/state") {
    const r = getRoom(params.get("room") || req.headers["x-radar-room"]);
    res.writeHead(200, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    });
    res.end(r.cachedFullJson);
    return;
  }

  if (req.method === "GET" && pathname.startsWith("/map/")) {
    const rawName = decodeURIComponent(pathname.slice(5)).toLowerCase().trim();
    const safeName = rawName.replace(/[^a-z0-9_]/g, "");
    const isLower = safeName.endsWith("_lower");
    const baseName = isLower ? safeName.slice(0, -6) : safeName;
    if (!baseName || !MAP_BOUNDS[baseName]) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Map not found");
      return;
    }
    const imgData = await resolveMapImage(baseName, isLower);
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

  if (req.method === "GET" && pathname.startsWith("/avatar/")) {
    const rawId = decodeURIComponent(pathname.slice(8)).trim();
    const safeId = rawId.replace(/[^0-9]/g, "");
    if (!/^7656\d{13}$/.test(safeId)) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Invalid steam id");
      return;
    }
    const imgData = await resolveAvatarImage(safeId);
    if (!imgData) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Avatar unavailable");
      return;
    }
    res.writeHead(200, {
      "Content-Type": imgData.contentType,
      "Cache-Control": "public, max-age=21600",
    });
    res.end(imgData.buf);
    return;
  }

  if (req.method === "GET" && pathname === "/events") {
    const r = getRoom(params.get("room") || req.headers["x-radar-room"]);
    if (req.socket && typeof req.socket.setNoDelay === "function") {
      req.socket.setNoDelay(true);
    }
    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no",
    });
    if (typeof res.flushHeaders === "function") res.flushHeaders();
    r.clients.add(res);
    rebuildRoomCache(r);
    res.write(": connected\n\n");
    res.write("data: " + r.cachedFullJson + "\n\n");
    broadcastRoom(r);
    req.on("close", () => {
      r.clients.delete(res);
      rebuildRoomCache(r);
      broadcastRoom(r);
    });
    return;
  }

  const isRadarPost = req.method === "POST" && (pathname === "/radar" || pathname.startsWith("/radar/"));
  if (isRadarPost) {
    if (TOKEN) {
      const hdrTok = String(req.headers["x-radar-token"] || "").trim();
      const auth = String(req.headers["authorization"] || "").trim();
      if (hdrTok !== TOKEN && auth !== "Bearer " + TOKEN) {
        res.writeHead(401, { "Content-Type": "application/json" });
        res.end('{"error":"unauthorized"}');
        return;
      }
    }

    const pathRoom = pathname.startsWith("/radar/") ? decodeURIComponent(pathname.slice(7)) : "";

    const chunks = [];
    let totalLen = 0;
    let tooLarge = false;
    req.on("data", (chunk) => {
      totalLen += chunk.length;
      if (totalLen > 256 * 1024) {
        tooLarge = true;
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (tooLarge) return;
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        if (parsed && typeof parsed === "object") {
          const roomId = params.get("room") || pathRoom || req.headers["x-radar-room"] || parsed.room || "public";
          const r = getRoom(roomId);
          const prevMap = r.latest.map;
          const nextMap = typeof parsed.map === "string" ? parsed.map : r.latest.map;

          const roundObj = (parsed.round && typeof parsed.round === "object") ? parsed.round : {};
          const scoresObj = (parsed.scores && typeof parsed.scores === "object") ? parsed.scores : {};

          const nextScoreCt = pickNumber(parsed.score_ct, scoresObj.ct, roundObj.score_ct, roundObj.ct);
          const nextScoreT = pickNumber(parsed.score_t, scoresObj.t, roundObj.score_t, roundObj.t);
          const nextRoundNum = pickNumber(parsed.round_num, parsed.round_number, typeof parsed.round === "number" ? parsed.round : null, roundObj.num, roundObj.number);
          const nextRoundLeft = pickNumber(parsed.round_left, parsed.round_time, roundObj.left, roundObj.time_left, roundObj.time);
          const nextFreeze = ("freezetime" in parsed)
            ? Boolean(parsed.freezetime)
            : (("freeze_time" in parsed) ? Boolean(parsed.freeze_time) : Boolean(roundObj.freezetime || roundObj.freeze_time));

          const newRound = (nextRoundNum !== null && r.prevRoundNum !== null && nextRoundNum !== r.prevRoundNum)
            || (nextFreeze && !r.prevFreezetime);
          r.prevRoundNum = nextRoundNum !== null ? nextRoundNum : r.prevRoundNum;
          r.prevFreezetime = nextFreeze;

          if ((prevMap && nextMap && prevMap !== nextMap) || newRound) {
            r.nadeTracker.clear();
            r.killfeed = [];
            if (prevMap !== nextMap) r.prevPlayers.clear();
          }

         const prevBomb = r.latest.bomb;
          const nextBomb = pickPos(parsed.bomb);
          const nextDropped = pickPos(parsed.bomb_drconst nextRoundResetAt = pickNumber(parsed.round_reset_at) || 0;
          const mapChanged = Boolean(prevMap && nextMap && prevMap !== nextMap);
          const resetChanged = nextRoundResetAt > 0 && nextRoundResetAt !== r.prevRoundResetAt;
          const newRound = (nextRoundNum !== null && r.prevRoundNum !== null && nextRoundNum !== r.prevRoundNum)
            || (nextFreeze && !r.prevFreezetime)
            || resetChanged;
          r.prevRoundNum = nextRoundNum !== null ? nextRoundNum : (mapChanged ? null : r.prevRoundNum);
          r.prevFreezetime = nextFreeze;
          if (nextRoundResetAt > 0) r.prevRoundResetAt = nextRoundResetAt;

          if (mapChanged || newRound) {
            r.nadeTracker.clear();
            r.killfeed = [];
            if (mapChanged) {
              r.prevPlayers.clear();
              r.seenKillIds.clear();
            }
          }

          const prevBomb = r.latest.bomb;
          const nextBomb = pickPos(parsed.bomb);
          const nextDropped = pickPos(parsed.bomb_dropped, parsed.dropped_bomb, parsed.c4_dropped);
          const rawPlant = parsed.bomb_planting;
          const nextPlanting = (!nextBomb && rawPlant && typeof rawPlant === "object")
            ? {
                name: String(rawPlant.name || ""),
                pos: pickPos(rawPlant.pos),
                left: pickNumber(rawPlant.left),
              }
            : null;

          let plantedAt = r.latest.bomb_planted_at || 0;
          if (nextBomb && !prevBomb) {
            plantedAt = Date.now();
          } else if (!nextBomb) {
            plantedAt = 0;
          }

          const nextPlayers = Array.isArray(parsed.players) ? parsed.players : r.latest.players;
          mergeRoomEventKills(r, parsed.kills_ev);
          updateRoomKillfeed(r, nextPlayers);
          const nextNades = processRoomNades(r, parsed);
          const nextDroppedWeps = Array.isArray(parsed.dropped_weapons) ? parsed.dropped_weapons.slice(0, 14) : [];
          const nextShots = Array.isArray(parsed.shots_ev) ? parsed.shots_ev.slice(0, 12) : [];

          r.latest = {
            map: nextMap,
            time: typeof parsed.time === "number" ? parsed.time : r.latest.time,
            uid: parsed.uid ?? r.latest.uid,
            local_team: typeof parsed.local_team === "number" ? parsed.local_team : r.latest.local_team,
            local_p: pickPos(parsed.local_p) || r.latest.local_p,
            yaw: typeof parsed.yaw === "number" ? parsed.yaw : r.latest.yaw,
            players: nextPlayers,
            bomb: nextBomb,
            bomb_dropped: nextDropped,
            bomb_left: nextBomb ? pickNumber(parsed.bomb_left, parsed.c4_left) : null,
            bomb_defusing: nextBomb ? Boolean(parsed.bomb_defusing || parsed.c4_defusing) : false,
            bomb_defuse_left: nextBomb ? pickNumber(parsed.bomb_defuse_left) : null,
            bomb_can_defuse: (nextBomb && typeof parsed.bomb_can_defuse === "boolean") ? parsed.bomb_can_defuse : null,
            bomb_planting: nextPlanting,
            bomb_planted_at: plantedAt,
            score_ct: nextScoreCt !== null ? nextScoreCt : (mapChanged ? null : r.latest.score_ct),
            score_t: nextScoreT !== null ? nextScoreT : (mapChanged ? null : r.latest.score_t),
            round_num: nextRoundNum !== null ? nextRoundNum : (mapChanged ? null : r.latest.round_num),
            round_left: nextRoundLeft,
            freezetime: nextFreeze,
            nades: nextNades,
            dropped_weapons: nextDroppedWeps,
            shots_ev: nextShots,
            round_reset_at: nextRoundResetAt,
            killfeed: r.killfeed,
            viewers: r.clients.size,
          };opped, parsed.dropped_bomb, parsed.c4_dropped);

          let plantedAt = r.latest.bomb_planted_at || 0;
          if (nextBomb && !prevBomb) {
            plantedAt = Date.now();
          } else if (!nextBomb) {
            plantedAt = 0;
          }

          const nextPlayers = Array.isArray(parsed.players) ? parsed.players : r.latest.players;
          updateRoomKillfeed(r, nextPlayers);
          const nextNades = processRoomNades(r, parsed);

          r.latest = {
            map: nextMap,
            time: typeof parsed.time === "number" ? parsed.time : r.latest.time,
            uid: parsed.uid ?? r.latest.uid,
            local_team: typeof parsed.local_team === "number" ? parsed.local_team : r.latest.local_team,
            local_p: pickPos(parsed.local_p) || r.latest.local_p,
            yaw: typeof parsed.yaw === "number" ? parsed.yaw : r.latest.yaw,
            players: nextPlayers,
            bomb: nextBomb,
            bomb_dropped: nextDropped,
            bomb_left: pickNumber(parsed.bomb_left, parsed.c4_left),
            bomb_defusing: Boolean(parsed.bomb_defusing || parsed.c4_defusing),
            bomb_planted_at: plantedAt,
            score_ct: nextScoreCt !== null ? nextScoreCt : r.latest.score_ct,
            score_t: nextScoreT !== null ? nextScoreT : r.latest.score_t,
            round_num: nextRoundNum !== null ? nextRoundNum : r.latest.round_num,
            round_left: nextRoundLeft,
            freezetime: nextFreeze,
            nades: nextNades,
            killfeed: r.killfeed,
            viewers: r.clients.size,
          };
          r.lastUpdateAt = Date.now();
          r.packetCount += 1;
          rebuildRoomCache(r);
          broadcastRoom(r);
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
