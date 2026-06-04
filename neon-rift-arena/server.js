// Neon Rift Arena - dependency-free Node.js multiplayer server.
// Runs on Render/GitHub without installing Express or socket.io.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const ROOT = path.join(__dirname, 'public');
const TICK_RATE = 30;
const SNAP_RATE = 20;
const ROOM_LIMIT = 16;
const MAX_MSG = 8192;
const VERSION = '1.0.0';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8'
};

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function now() { return Date.now(); }
function id(prefix = '') { return prefix + crypto.randomBytes(4).toString('hex'); }
function roomCode() { return crypto.randomBytes(3).toString('hex').toUpperCase(); }
function dist2(a, b) { const dx = a.x - b.x, dy = a.y - b.y; return dx * dx + dy * dy; }
function norm(x, y) { const l = Math.hypot(x, y) || 1; return { x: x / l, y: y / l }; }
function rectCircle(rect, c) {
  const cx = clamp(c.x, rect.x, rect.x + rect.w);
  const cy = clamp(c.y, rect.y, rect.y + rect.h);
  const dx = c.x - cx, dy = c.y - cy;
  return dx * dx + dy * dy <= (c.r || 22) * (c.r || 22);
}
function safeName(name) {
  return String(name || 'Piloto').replace(/[<>]/g, '').trim().slice(0, 18) || 'Piloto';
}

const MAPS = [
  {
    id: 'rift-dock', name: 'Muelle Rift', theme: 'violet', w: 2600, h: 1800,
    objective: 'Capturá los tres núcleos y juntá cristales para activar el portal central.',
    spawns: [{ x: 260, y: 260 }, { x: 2350, y: 1520 }, { x: 2350, y: 260 }, { x: 260, y: 1520 }, { x: 1300, y: 900 }],
    zones: [{ id: 'A', x: 440, y: 460, r: 105 }, { id: 'B', x: 1300, y: 900, r: 125 }, { id: 'C', x: 2160, y: 1340, r: 105 }],
    walls: [
      { x: 760, y: 260, w: 155, h: 420 }, { x: 1685, y: 1120, w: 155, h: 420 },
      { x: 1060, y: 760, w: 480, h: 70 }, { x: 1060, y: 1040, w: 480, h: 70 },
      { x: 340, y: 1130, w: 410, h: 78 }, { x: 1850, y: 590, w: 410, h: 78 },
      { x: 1180, y: 230, w: 240, h: 80 }, { x: 1180, y: 1490, w: 240, h: 80 }
    ]
  },
  {
    id: 'glass-temple', name: 'Templo Prisma', theme: 'cyan', w: 2500, h: 1700,
    objective: 'Rotá entre altares, cerrá grietas y limpiá oleadas de drones.',
    spawns: [{ x: 240, y: 830 }, { x: 2240, y: 830 }, { x: 1240, y: 240 }, { x: 1240, y: 1460 }],
    zones: [{ id: 'N', x: 1250, y: 300, r: 105 }, { id: 'E', x: 2030, y: 850, r: 105 }, { id: 'S', x: 1250, y: 1400, r: 105 }, { id: 'W', x: 470, y: 850, r: 105 }],
    walls: [
      { x: 600, y: 360, w: 118, h: 360 }, { x: 1782, y: 980, w: 118, h: 360 },
      { x: 600, y: 980, w: 118, h: 360 }, { x: 1782, y: 360, w: 118, h: 360 },
      { x: 1035, y: 765, w: 430, h: 80 }, { x: 1035, y: 895, w: 430, h: 80 },
      { x: 1160, y: 545, w: 180, h: 140 }, { x: 1160, y: 1015, w: 180, h: 140 }
    ]
  },
  {
    id: 'solar-bazaar', name: 'Bazar Solar', theme: 'gold', w: 2700, h: 1900,
    objective: 'Comprá mejoras del mercado, defendé convoyes y subí la recompensa del equipo.',
    spawns: [{ x: 300, y: 300 }, { x: 2400, y: 1600 }, { x: 2400, y: 300 }, { x: 300, y: 1600 }],
    zones: [{ id: 'Mercado', x: 1340, y: 950, r: 140 }, { id: 'Norte', x: 1320, y: 320, r: 110 }, { id: 'Sur', x: 1380, y: 1580, r: 110 }],
    walls: [
      { x: 560, y: 470, w: 300, h: 90 }, { x: 1840, y: 1340, w: 300, h: 90 },
      { x: 560, y: 1340, w: 300, h: 90 }, { x: 1840, y: 470, w: 300, h: 90 },
      { x: 1220, y: 690, w: 90, h: 520 }, { x: 1425, y: 690, w: 90, h: 520 },
      { x: 990, y: 920, w: 720, h: 80 }, { x: 1290, y: 150, w: 130, h: 280 }, { x: 1290, y: 1470, w: 130, h: 280 }
    ]
  },
  {
    id: 'frost-grid', name: 'Reactor Helado', theme: 'ice', w: 2400, h: 1650,
    objective: 'Sobreviví al frío, juntá energía térmica y reiniciá el reactor.',
    spawns: [{ x: 260, y: 820 }, { x: 2140, y: 820 }, { x: 1200, y: 240 }, { x: 1200, y: 1410 }],
    zones: [{ id: 'R1', x: 600, y: 500, r: 105 }, { id: 'Core', x: 1200, y: 825, r: 135 }, { id: 'R2', x: 1800, y: 1150, r: 105 }],
    walls: [
      { x: 440, y: 300, w: 100, h: 360 }, { x: 1860, y: 990, w: 100, h: 360 },
      { x: 440, y: 990, w: 100, h: 360 }, { x: 1860, y: 300, w: 100, h: 360 },
      { x: 840, y: 730, w: 720, h: 70 }, { x: 840, y: 850, w: 720, h: 70 },
      { x: 1140, y: 500, w: 120, h: 120 }, { x: 1140, y: 1030, w: 120, h: 120 }
    ]
  }
];

const CLASSES = {
  vanguard: { hp: 130, speed: 235, color: '#8efcff', weapon: 'Pulse AR', damage: 18, fireDelay: 145, bulletSpeed: 760, bulletLife: 720, spread: 0.05, pellets: 1 },
  striker: { hp: 95, speed: 282, color: '#ffcc66', weapon: 'Spark SMG', damage: 10, fireDelay: 78, bulletSpeed: 820, bulletLife: 600, spread: 0.14, pellets: 1 },
  ranger: { hp: 105, speed: 250, color: '#ff6ff5', weapon: 'Rail Bow', damage: 34, fireDelay: 340, bulletSpeed: 1050, bulletLife: 920, spread: 0.015, pellets: 1 },
  bulwark: { hp: 170, speed: 205, color: '#9cff8c', weapon: 'Shard Shot', damage: 11, fireDelay: 310, bulletSpeed: 680, bulletLife: 520, spread: 0.22, pellets: 5 }
};

const clients = new Map();
const rooms = new Map();

function serveStatic(req, res) {
  let p = decodeURIComponent((req.url || '/').split('?')[0]);
  if (p === '/') p = '/index.html';
  const file = path.normalize(path.join(ROOT, p));
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      return res.end('Neon Rift Arena: archivo no encontrado.');
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(data);
  });
}

const server = http.createServer(serveStatic);
server.on('upgrade', (req, socket) => {
  if ((req.url || '').split('?')[0] !== '/ws') return socket.destroy();
  const key = req.headers['sec-websocket-key'];
  if (!key) return socket.destroy();
  const accept = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\n' +
    'Upgrade: websocket\r\n' + 'Connection: Upgrade\r\n' + `Sec-WebSocket-Accept: ${accept}\r\n\r\n`);
  createClient(socket);
});

function sendFrame(socket, obj) {
  const payload = Buffer.from(JSON.stringify(obj));
  let header;
  if (payload.length < 126) header = Buffer.from([0x81, payload.length]);
  else if (payload.length < 65536) {
    header = Buffer.alloc(4); header[0] = 0x81; header[1] = 126; header.writeUInt16BE(payload.length, 2);
  } else {
    header = Buffer.alloc(10); header[0] = 0x81; header[1] = 127; header.writeBigUInt64BE(BigInt(payload.length), 2);
  }
  try { socket.write(Buffer.concat([header, payload])); } catch { /* disconnected */ }
}

function parseFrames(client, chunk) {
  client.buffer = Buffer.concat([client.buffer, chunk]);
  while (client.buffer.length >= 2) {
    const b1 = client.buffer[0], b2 = client.buffer[1];
    const opcode = b1 & 0x0f;
    let len = b2 & 0x7f, offset = 2;
    if (len === 126) {
      if (client.buffer.length < 4) return;
      len = client.buffer.readUInt16BE(2); offset = 4;
    } else if (len === 127) {
      if (client.buffer.length < 10) return;
      const bigLen = client.buffer.readBigUInt64BE(2);
      if (bigLen > BigInt(MAX_MSG)) return closeClient(client);
      len = Number(bigLen); offset = 10;
    }
    const masked = !!(b2 & 0x80);
    const maskOffset = offset;
    if (masked) offset += 4;
    if (len > MAX_MSG) return closeClient(client);
    if (client.buffer.length < offset + len) return;
    let payload = client.buffer.slice(offset, offset + len);
    if (masked) {
      const mask = client.buffer.slice(maskOffset, maskOffset + 4);
      payload = Buffer.from(payload.map((byte, i) => byte ^ mask[i % 4]));
    }
    client.buffer = client.buffer.slice(offset + len);
    if (opcode === 8) return closeClient(client);
    if (opcode === 9) continue;
    if (opcode !== 1) continue;
    try { handleMessage(client, JSON.parse(payload.toString('utf8'))); } catch { client.send({ t: 'toast', kind: 'bad', msg: 'Paquete inválido ignorado.' }); }
  }
}

function createClient(socket) {
  const client = {
    id: id('p_'), socket, buffer: Buffer.alloc(0), name: 'Piloto', roomId: null, input: {}, lastMsg: now(),
    classId: 'vanguard', cosmetic: 'nova', friends: [], friendCode: crypto.randomBytes(3).toString('hex').toUpperCase(),
    send(obj) { sendFrame(socket, obj); }
  };
  clients.set(client.id, client);
  socket.on('data', d => parseFrames(client, d));
  socket.on('close', () => closeClient(client));
  socket.on('error', () => closeClient(client));
  client.send({ t: 'welcome', id: client.id, version: VERSION, maps: MAPS.map(m => ({ id: m.id, name: m.name, objective: m.objective, theme: m.theme })) });
}

function closeClient(client) {
  if (!clients.has(client.id)) return;
  leaveRoom(client);
  clients.delete(client.id);
  try { client.socket.end(); } catch {}
}

function handleMessage(client, msg) {
  client.lastMsg = now();
  switch (msg.t) {
    case 'hello': {
      client.name = safeName(msg.name);
      client.classId = CLASSES[msg.classId] ? msg.classId : 'vanguard';
      client.cosmetic = String(msg.cosmetic || 'nova').slice(0, 16);
      client.friends = Array.isArray(msg.friends) ? msg.friends.map(safeName).slice(0, 50) : [];
      client.send({ t: 'profile', id: client.id, friendCode: client.friendCode, name: client.name });
      sendLobby(client);
      break;
    }
    case 'listRooms': sendLobby(client); break;
    case 'createRoom': createRoom(client, msg); break;
    case 'joinRoom': joinRoom(client, String(msg.code || '').toUpperCase()); break;
    case 'leaveRoom': leaveRoom(client); sendLobby(client); break;
    case 'input': client.input = sanitizeInput(msg.input || {}); break;
    case 'chat': roomBroadcast(client.roomId, { t: 'chat', from: client.name, msg: String(msg.msg || '').replace(/[<>]/g, '').slice(0, 120), ts: now() }); break;
    case 'loadout': {
      if (CLASSES[msg.classId]) {
        client.classId = msg.classId;
        const p = getPlayer(client);
        if (p) applyClass(p, client.classId, false);
      }
      break;
    }
    case 'invite': inviteFriend(client, safeName(msg.to)); break;
    case 'kickBots': {
      const r = rooms.get(client.roomId);
      if (r && r.hostId === client.id) r.bots = [];
      break;
    }
    default: client.send({ t: 'toast', kind: 'bad', msg: 'Comando no reconocido.' });
  }
}

function sanitizeInput(i) {
  return {
    up: !!i.up, down: !!i.down, left: !!i.left, right: !!i.right, fire: !!i.fire,
    sprint: !!i.sprint, dash: !!i.dash, ability: !!i.ability, reload: !!i.reload,
    mx: Number(i.mx) || 0, my: Number(i.my) || 0, angle: Number(i.angle) || 0
  };
}

function sendLobby(client) {
  const list = [...rooms.values()].map(r => ({ code: r.code, name: r.name, mode: r.mode, map: r.map.name, players: r.players.size, max: r.maxPlayers, bots: r.bots.length, score: r.score, host: clients.get(r.hostId)?.name || 'Host' }));
  const online = [...clients.values()].map(c => ({ name: c.name, friendCode: c.friendCode, room: c.roomId, id: c.id })).filter(c => c.name !== 'Piloto');
  client.send({ t: 'lobby', rooms: list, online, server: { players: clients.size, rooms: rooms.size } });
}
function broadcastLobby() { for (const c of clients.values()) if (!c.roomId) sendLobby(c); }

function createRoom(client, msg) {
  if (rooms.size >= ROOM_LIMIT) return client.send({ t: 'toast', kind: 'bad', msg: 'Servidor lleno de salas por ahora.' });
  const map = MAPS.find(m => m.id === msg.mapId) || MAPS[Math.floor(Math.random() * MAPS.length)];
  const code = roomCode();
  const r = {
    code, name: String(msg.name || `${client.name} Party`).replace(/[<>]/g, '').slice(0, 26), hostId: client.id,
    mode: ['rift', 'survival', 'ranked', 'casual'].includes(msg.mode) ? msg.mode : 'rift',
    maxPlayers: clamp(Number(msg.maxPlayers) || 8, 2, 10), createdAt: now(), lastEmptyAt: null,
    map, players: new Set(), playerState: new Map(), bots: [], bullets: [], pickups: [], events: [], score: { blue: 0, red: 0, portal: 0, wave: 1, target: 1600 }, zoneOwner: {}, seed: Math.random()
  };
  rooms.set(code, r);
  spawnPickups(r, 20);
  joinRoom(client, code);
  for (let i = 0; i < 6; i++) spawnBot(r);
  broadcastLobby();
}

function joinRoom(client, code) {
  const r = rooms.get(code);
  if (!r) return client.send({ t: 'toast', kind: 'bad', msg: 'No existe esa sala.' });
  if (r.players.size >= r.maxPlayers) return client.send({ t: 'toast', kind: 'bad', msg: 'Sala llena.' });
  leaveRoom(client);
  client.roomId = code;
  r.players.add(client.id);
  const spawn = r.map.spawns[Math.floor(Math.random() * r.map.spawns.length)];
  const p = {
    id: client.id, name: client.name, cosmetic: client.cosmetic, classId: client.classId,
    x: spawn.x + Math.random() * 60 - 30, y: spawn.y + Math.random() * 60 - 30, r: 24, vx: 0, vy: 0, angle: 0,
    hp: 100, maxHp: 100, shield: 0, xp: 0, coins: 0, team: r.players.size % 2 ? 'blue' : 'red',
    kills: 0, deaths: 0, assists: 0, streak: 0, cooldown: 0, dashCd: 0, abilityCd: 0, invuln: 1000, lastHitBy: null, reload: 0, ammo: 30, maxAmmo: 30, respawn: 0
  };
  applyClass(p, client.classId, true);
  r.playerState.set(client.id, p);
  client.send({ t: 'joined', code, map: r.map, mode: r.mode, hostId: r.hostId });
  roomBroadcast(code, { t: 'toast', kind: 'good', msg: `${client.name} entró a ${r.name}.` });
  broadcastLobby();
}

function leaveRoom(client) {
  const r = rooms.get(client.roomId);
  if (!r) { client.roomId = null; return; }
  r.players.delete(client.id);
  r.playerState.delete(client.id);
  roomBroadcast(r.code, { t: 'toast', kind: 'warn', msg: `${client.name} salió de la sala.` });
  if (r.hostId === client.id) r.hostId = [...r.players][0] || null;
  if (!r.players.size) r.lastEmptyAt = now();
  client.roomId = null;
  broadcastLobby();
}

function getPlayer(client) {
  const r = rooms.get(client.roomId);
  return r ? r.playerState.get(client.id) : null;
}

function applyClass(p, classId, resetHp) {
  const c = CLASSES[classId] || CLASSES.vanguard;
  p.classId = classId;
  p.maxHp = c.hp; p.maxAmmo = classId === 'ranger' ? 8 : classId === 'bulwark' ? 6 : 30;
  if (resetHp) p.hp = p.maxHp;
  p.ammo = Math.min(p.ammo || p.maxAmmo, p.maxAmmo);
}

function roomBroadcast(roomId, obj) {
  const r = rooms.get(roomId);
  if (!r) return;
  for (const pid of r.players) clients.get(pid)?.send(obj);
}

function inviteFriend(client, name) {
  const target = [...clients.values()].find(c => c.name.toLowerCase() === name.toLowerCase());
  if (!target) return client.send({ t: 'toast', kind: 'bad', msg: 'Ese amigo no está online.' });
  target.send({ t: 'invite', from: client.name, code: client.roomId, msg: `${client.name} te invitó a una sala.` });
  client.send({ t: 'toast', kind: 'good', msg: `Invitación enviada a ${target.name}.` });
}

function spawnPickups(r, count = 1) {
  for (let i = 0; i < count; i++) {
    let pos = safeRandomPos(r);
    r.pickups.push({ id: id('c_'), type: Math.random() < 0.16 ? 'mega' : Math.random() < 0.45 ? 'heal' : 'crystal', x: pos.x, y: pos.y, r: 18, value: 20 + Math.floor(Math.random() * 30) });
  }
}
function safeRandomPos(r) {
  for (let tries = 0; tries < 80; tries++) {
    const p = { x: 120 + Math.random() * (r.map.w - 240), y: 120 + Math.random() * (r.map.h - 240), r: 28 };
    if (!r.map.walls.some(w => rectCircle(w, p))) return p;
  }
  return { x: r.map.w / 2, y: r.map.h / 2 };
}
function spawnBot(r) {
  const pos = safeRandomPos(r);
  const botClass = ['vanguard', 'striker', 'ranger', 'bulwark'][Math.floor(Math.random() * 4)];
  const bot = { id: id('b_'), name: ['Byte', 'MomoBot', 'K1RA', 'Tango', 'Axel', 'Rayo', 'Neko', 'Zero'][Math.floor(Math.random()*8)] + '-' + Math.floor(10 + Math.random()*89),
    x: pos.x, y: pos.y, r: 23, angle: 0, hp: 80, maxHp: 80, classId: botClass, team: Math.random() > .5 ? 'blue' : 'red', cooldown: 0, dashCd: 0, brain: 0, targetId: null, kills: 0, deaths: 0, streak: 0, lastHitBy: null, respawn: 0 };
  applyClass(bot, botClass, true);
  bot.hp = Math.round(bot.maxHp * 0.78);
  r.bots.push(bot);
}

function moveEntity(r, e, dx, dy, speed, dt) {
  const s = speed * dt;
  if (!dx && !dy) return;
  const n = norm(dx, dy);
  const oldX = e.x, oldY = e.y;
  e.x = clamp(e.x + n.x * s, e.r, r.map.w - e.r);
  if (r.map.walls.some(w => rectCircle(w, e))) e.x = oldX;
  e.y = clamp(e.y + n.y * s, e.r, r.map.h - e.r);
  if (r.map.walls.some(w => rectCircle(w, e))) e.y = oldY;
}

function spawnBullet(r, shooter, angle, ownerType = 'player') {
  const klass = CLASSES[shooter.classId] || CLASSES.vanguard;
  const pellets = klass.pellets;
  for (let i = 0; i < pellets; i++) {
    const spread = (Math.random() - 0.5) * klass.spread * 2;
    const a = angle + spread;
    r.bullets.push({
      id: id('u_'), owner: shooter.id, ownerType, team: shooter.team, x: shooter.x + Math.cos(a) * (shooter.r + 8), y: shooter.y + Math.sin(a) * (shooter.r + 8),
      vx: Math.cos(a) * klass.bulletSpeed, vy: Math.sin(a) * klass.bulletSpeed, life: klass.bulletLife,
      damage: klass.damage, r: shooter.classId === 'ranger' ? 7 : 5, crit: Math.random() < 0.08
    });
  }
}

function damageEntity(r, target, amount, sourceId) {
  if (target.respawn > 0 || target.invuln > 0) return;
  target.hp -= amount;
  target.lastHitBy = sourceId;
  if (target.hp <= 0) killEntity(r, target, sourceId);
}

function killEntity(r, target, sourceId) {
  target.hp = 0; target.deaths = (target.deaths || 0) + 1; target.streak = 0; target.respawn = target.id.startsWith('b_') ? 1800 : 2600;
  const killer = r.playerState.get(sourceId) || r.bots.find(b => b.id === sourceId);
  if (killer && killer.id !== target.id) {
    killer.kills = (killer.kills || 0) + 1; killer.streak = (killer.streak || 0) + 1; killer.xp = (killer.xp || 0) + 70 + Math.min(250, killer.streak * 18); killer.coins = (killer.coins || 0) + 18;
    r.score[killer.team] += 35 + Math.min(80, killer.streak * 6);
    r.events.push({ kind: 'kill', by: killer.name, target: target.name, streak: killer.streak, ts: now() });
  }
  if (Math.random() < 0.55) r.pickups.push({ id: id('c_'), type: 'crystal', x: target.x, y: target.y, r: 18, value: 40 });
}

function respawnEntity(r, e) {
  const spawn = r.map.spawns[Math.floor(Math.random() * r.map.spawns.length)];
  e.x = spawn.x + Math.random() * 90 - 45; e.y = spawn.y + Math.random() * 90 - 45;
  e.hp = e.maxHp; e.invuln = 1200; e.respawn = 0; e.ammo = e.maxAmmo || 30;
}

function updateRoom(r, dtMs) {
  const dt = dtMs / 1000;
  if (r.players.size === 0 && r.lastEmptyAt && now() - r.lastEmptyAt > 60000) { rooms.delete(r.code); return; }
  if (r.bots.length < Math.max(4, Math.min(8, 10 - r.players.size)) && Math.random() < 0.01) spawnBot(r);
  if (r.pickups.length < 12 && Math.random() < 0.06) spawnPickups(r, 1);

  for (const [pid, p] of r.playerState) {
    const c = clients.get(pid);
    if (!c) continue;
    p.cooldown = Math.max(0, p.cooldown - dtMs); p.dashCd = Math.max(0, p.dashCd - dtMs); p.abilityCd = Math.max(0, p.abilityCd - dtMs); p.invuln = Math.max(0, (p.invuln || 0) - dtMs); p.reload = Math.max(0, (p.reload || 0) - dtMs);
    if (p.respawn > 0) { p.respawn -= dtMs; if (p.respawn <= 0) respawnEntity(r, p); continue; }
    const klass = CLASSES[p.classId] || CLASSES.vanguard;
    let dx = (c.input.right ? 1 : 0) - (c.input.left ? 1 : 0), dy = (c.input.down ? 1 : 0) - (c.input.up ? 1 : 0);
    let speed = klass.speed * (c.input.sprint ? 1.18 : 1);
    if (c.input.dash && p.dashCd <= 0) { speed *= 4.4; p.dashCd = 1400; p.invuln = Math.max(p.invuln || 0, 220); r.events.push({ kind: 'dash', by: p.name, ts: now() }); }
    moveEntity(r, p, dx, dy, speed, dt);
    p.angle = Number.isFinite(c.input.angle) ? c.input.angle : p.angle;
    if (c.input.reload && p.reload <= 0 && p.ammo < p.maxAmmo) { p.reload = p.classId === 'ranger' ? 820 : 1050; p.ammo = p.maxAmmo; }
    if (c.input.ability && p.abilityCd <= 0) useAbility(r, p);
    if (c.input.fire && p.cooldown <= 0 && p.reload <= 0) {
      if (p.ammo > 0) { spawnBullet(r, p, p.angle, 'player'); p.cooldown = klass.fireDelay; p.ammo--; }
      else { p.reload = 900; p.ammo = p.maxAmmo; }
    }
  }

  for (const b of r.bots) updateBot(r, b, dt, dtMs);
  updateBullets(r, dtMs);
  updatePickups(r);
  updateZones(r, dtMs);
  r.events = r.events.filter(e => now() - e.ts < 5000).slice(-14);
}

function useAbility(r, p) {
  p.abilityCd = 5200;
  if (p.classId === 'vanguard') {
    p.shield = Math.min(55, (p.shield || 0) + 35); p.hp = Math.min(p.maxHp, p.hp + 16);
    r.events.push({ kind: 'ability', by: p.name, text: 'activó escudo Nova', ts: now() });
  } else if (p.classId === 'striker') {
    for (let i = 0; i < 10; i++) spawnBullet(r, p, p.angle + (i - 4.5) * 0.14, 'player');
    r.events.push({ kind: 'ability', by: p.name, text: 'soltó ráfaga de chispas', ts: now() });
  } else if (p.classId === 'ranger') {
    const a = p.angle;
    for (let k = 0; k < 3; k++) { const old = CLASSES.ranger.damage; CLASSES.ranger.damage = 48; spawnBullet(r, p, a + (k - 1) * 0.035, 'player'); CLASSES.ranger.damage = old; }
    r.events.push({ kind: 'ability', by: p.name, text: 'lanzó triple rail', ts: now() });
  } else if (p.classId === 'bulwark') {
    for (const ally of r.playerState.values()) if (ally.team === p.team && dist2(ally, p) < 260 * 260) ally.hp = Math.min(ally.maxHp, ally.hp + 34);
    r.events.push({ kind: 'ability', by: p.name, text: 'curó el área', ts: now() });
  }
}

function updateBot(r, b, dt, dtMs) {
  b.cooldown = Math.max(0, b.cooldown - dtMs); b.dashCd = Math.max(0, b.dashCd - dtMs); b.invuln = Math.max(0, (b.invuln || 0) - dtMs);
  if (b.respawn > 0) { b.respawn -= dtMs; if (b.respawn <= 0) respawnEntity(r, b); return; }
  const targets = [...r.playerState.values(), ...r.bots.filter(x => x.team !== b.team && x.id !== b.id)].filter(t => t.respawn <= 0);
  let target = targets.sort((a, c) => dist2(a, b) - dist2(c, b))[0];
  if (!target) return;
  const dx = target.x - b.x, dy = target.y - b.y, d = Math.hypot(dx, dy);
  b.angle = Math.atan2(dy, dx) + (Math.random() - .5) * 0.08;
  if (d > 360) moveEntity(r, b, dx, dy, (CLASSES[b.classId]?.speed || 220) * 0.78, dt);
  else if (d < 190) moveEntity(r, b, -dx, -dy, (CLASSES[b.classId]?.speed || 220) * 0.58, dt);
  if (b.cooldown <= 0 && d < 700 && hasLineOfSight(r, b, target)) { spawnBullet(r, b, b.angle, 'bot'); b.cooldown = (CLASSES[b.classId]?.fireDelay || 220) * (1.2 + Math.random() * .5); }
}

function hasLineOfSight(r, a, b) {
  const steps = 14;
  for (let i = 1; i < steps; i++) {
    const p = { x: a.x + (b.x - a.x) * i / steps, y: a.y + (b.y - a.y) * i / steps, r: 5 };
    if (r.map.walls.some(w => rectCircle(w, p))) return false;
  }
  return true;
}

function updateBullets(r, dtMs) {
  const dt = dtMs / 1000;
  const next = [];
  bulletLoop: for (const u of r.bullets) {
    u.life -= dtMs; if (u.life <= 0) continue;
    u.x += u.vx * dt; u.y += u.vy * dt;
    if (u.x < 0 || u.y < 0 || u.x > r.map.w || u.y > r.map.h) continue;
    if (r.map.walls.some(w => rectCircle(w, u))) continue;
    for (const p of r.playerState.values()) {
      if (p.id !== u.owner && p.team !== u.team && p.respawn <= 0 && dist2(p, u) < (p.r + u.r) * (p.r + u.r)) { damageEntity(r, p, u.damage * (u.crit ? 1.65 : 1), u.owner); continue bulletLoop; }
    }
    for (const b of r.bots) {
      if (b.id !== u.owner && b.team !== u.team && b.respawn <= 0 && dist2(b, u) < (b.r + u.r) * (b.r + u.r)) { damageEntity(r, b, u.damage * (u.crit ? 1.65 : 1), u.owner); continue bulletLoop; }
    }
    next.push(u);
  }
  r.bullets = next.slice(-260);
}

function updatePickups(r) {
  const left = [];
  pickupLoop: for (const item of r.pickups) {
    for (const p of r.playerState.values()) {
      if (p.respawn <= 0 && dist2(p, item) < (p.r + item.r) * (p.r + item.r)) {
        if (item.type === 'heal') p.hp = Math.min(p.maxHp, p.hp + 36);
        else { p.coins += item.value; p.xp += item.value * 2; r.score[p.team] += item.value; r.score.portal += item.type === 'mega' ? 6 : 2; }
        continue pickupLoop;
      }
    }
    left.push(item);
  }
  r.pickups = left;
}

function updateZones(r, dtMs) {
  for (const z of r.map.zones) {
    let blue = 0, red = 0;
    for (const p of r.playerState.values()) if (p.respawn <= 0 && dist2(p, z) < z.r * z.r) p.team === 'blue' ? blue++ : red++;
    for (const b of r.bots) if (b.respawn <= 0 && dist2(b, z) < z.r * z.r) b.team === 'blue' ? blue++ : red++;
    if (blue > red) { r.zoneOwner[z.id] = 'blue'; r.score.blue += dtMs * 0.015; }
    else if (red > blue) { r.zoneOwner[z.id] = 'red'; r.score.red += dtMs * 0.015; }
  }
  if (r.score.blue >= r.score.target || r.score.red >= r.score.target || r.score.portal >= 100) {
    const winner = r.score.portal >= 100 ? 'portal' : r.score.blue > r.score.red ? 'blue' : 'red';
    r.events.push({ kind: 'round', by: winner, text: winner === 'portal' ? 'Portal abierto: bonus para todos' : `Equipo ${winner} dominó la grieta`, ts: now() });
    for (const p of r.playerState.values()) { p.xp += 220; p.coins += 90; p.hp = p.maxHp; }
    r.score = { blue: 0, red: 0, portal: 0, wave: r.score.wave + 1, target: Math.min(4200, r.score.target + 260) };
    r.zoneOwner = {}; spawnPickups(r, 10 + Math.min(8, r.score.wave));
  }
}

function makeSnapshot(r) {
  return {
    t: 'snapshot', ts: now(), code: r.code,
    score: { blue: Math.round(r.score.blue), red: Math.round(r.score.red), portal: Math.round(r.score.portal), wave: r.score.wave, target: r.score.target },
    zones: r.zoneOwner, events: r.events,
    players: [...r.playerState.values()].map(p => compactEntity(p, 'player')),
    bots: r.bots.map(b => compactEntity(b, 'bot')),
    bullets: r.bullets.map(b => ({ id: b.id, x: Math.round(b.x), y: Math.round(b.y), vx: Math.round(b.vx), vy: Math.round(b.vy), r: b.r, team: b.team, crit: b.crit })),
    pickups: r.pickups.map(c => ({ id: c.id, type: c.type, x: Math.round(c.x), y: Math.round(c.y), r: c.r, value: c.value }))
  };
}
function compactEntity(p, type) {
  return { id: p.id, type, name: p.name, classId: p.classId, cosmetic: p.cosmetic, team: p.team, x: Math.round(p.x), y: Math.round(p.y), angle: +p.angle.toFixed(3), hp: Math.max(0, Math.round(p.hp)), maxHp: p.maxHp, shield: Math.round(p.shield || 0), kills: p.kills || 0, deaths: p.deaths || 0, streak: p.streak || 0, xp: Math.round(p.xp || 0), coins: Math.round(p.coins || 0), respawn: Math.max(0, Math.round(p.respawn || 0)), ammo: p.ammo || 0, maxAmmo: p.maxAmmo || 0, abilityCd: Math.round(p.abilityCd || 0), dashCd: Math.round(p.dashCd || 0) };
}

let last = now(), snapAcc = 0;
setInterval(() => {
  const t = now(); const dt = Math.min(80, t - last); last = t; snapAcc += dt;
  for (const r of rooms.values()) updateRoom(r, dt);
  if (snapAcc >= 1000 / SNAP_RATE) {
    snapAcc = 0;
    for (const r of rooms.values()) roomBroadcast(r.code, makeSnapshot(r));
  }
}, 1000 / TICK_RATE);
setInterval(broadcastLobby, 3500);

server.listen(PORT, () => console.log(`Neon Rift Arena ${VERSION} listening on :${PORT}`));
