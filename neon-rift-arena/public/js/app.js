import { Net } from './net.js';
import { Renderer } from './renderer.js';
import { AudioBus } from './audio.js';
import { CLASSES, loadProfile, saveProfile, loadSettings, saveSettings, resetSettings, levelFromXp, xpForLevel, rankFromXp, generateQuests, generateAchievements, addXp } from './storage.js';

const $ = sel => document.querySelector(sel);
const $$ = sel => [...document.querySelectorAll(sel)];
const profile = loadProfile();
let settings = loadSettings();
let maps = [];
let state = null;
let currentMap = null;
let selfId = null;
let currentRoom = null;
let sessionApplied = { xp: 0, coins: 0, kills: 0, deaths: 0 };
let showScoreboard = false;
let paused = false;
const input = { up:false, down:false, left:false, right:false, fire:false, sprint:false, dash:false, ability:false, reload:false, mx:0, my:0, angle:0 };
const net = new Net();
const audio = new AudioBus(settings);
let renderer;

function boot() {
  $('#loginName').value = profile.name || `Piloto${Math.floor(Math.random()*999)}`;
  buildClassPicker(); buildTabs(); buildSettings(); renderProgress(); renderFriends(); bindButtons();
  renderer = new Renderer($('#gameCanvas'), $('#miniCanvas'), settings); renderer.setSettings(settings);
  setTimeout(() => { $('#boot').classList.add('hidden'); $('#app').classList.remove('hidden'); }, 650);
  requestAnimationFrame(loop);
}

function bindButtons() {
  $('#loginBtn').onclick = () => {
    profile.name = sanitize($('#loginName').value); saveProfile(profile); audio.ensure(); audio.ui();
    $('#profileName').textContent = profile.name; showScreen('hubScreen'); net.connect(profile); toast('Entraste al Hub Neon, uwu.', 'good');
  };
  $('#refreshRooms').onclick = () => net.send('listRooms');
  $('#quickPlay').onclick = () => { audio.ui(); const first = document.querySelector('.room-card[data-code]'); first ? joinRoom(first.dataset.code) : createRoom(true); };
  $('#createRoomOpen').onclick = () => document.querySelector('.side-stack').scrollIntoView({ behavior:'smooth', block:'start' });
  $('#createRoomBtn').onclick = () => createRoom(false);
  $('#joinCode').onclick = () => joinRoom($('#roomCodeInput').value);
  $('#leaveGame').onclick = leaveToHub; $('#pauseLeaveBtn').onclick = leaveToHub; $('#resumeBtn').onclick = () => togglePause(false);
  $('#chatForm').onsubmit = ev => { ev.preventDefault(); const v = $('#chatInput').value.trim(); if (v) net.send('chat', { msg: v }); $('#chatInput').value=''; };
  $('#addFriendBtn').onclick = () => addFriend($('#friendNameInput').value);
  $('#resetSettings').onclick = () => { settings = resetSettings(); renderer.setSettings(settings); audio.update(settings); buildSettings(); toast('Configuración reiniciada.', 'warn'); };
  $('#maxPlayers').oninput = e => $('#maxPlayersLabel').textContent = e.target.value;
  addEventListener('keydown', onKeyDown); addEventListener('keyup', onKeyUp);
  addEventListener('mousemove', e => { input.mx = e.clientX; input.my = e.clientY; updateAim(); });
  addEventListener('mousedown', e => { if (e.button === 0 && $('#gameScreen').classList.contains('active')) { input.fire = true; audio.shoot(); } });
  addEventListener('mouseup', e => { if (e.button === 0) input.fire = false; });
  setInterval(sendInput, 33);
}

function buildClassPicker() {
  const wrap = $('#classPicker'); wrap.innerHTML = '';
  for (const [id, c] of Object.entries(CLASSES)) {
    const b = document.createElement('button'); b.className = 'class-card' + (profile.classId === id ? ' active' : ''); b.style.setProperty('--c', c.color);
    b.innerHTML = `<b>${c.name}</b><small>${c.weapon}: ${c.desc}</small><i></i>`;
    b.onclick = () => { profile.classId = id; saveProfile(profile); $$('.class-card').forEach(x=>x.classList.remove('active')); b.classList.add('active'); net.send('loadout',{classId:id}); audio.ui(); };
    wrap.appendChild(b);
  }
}
function buildTabs() {
  $$('.tab').forEach(btn => btn.onclick = () => { audio.ui(); $$('.tab').forEach(b=>b.classList.remove('active')); btn.classList.add('active'); $$('.hub-tab').forEach(p=>p.classList.toggle('active', p.dataset.panel === btn.dataset.tab)); if (btn.dataset.tab === 'progress') renderProgress(); if (btn.dataset.tab === 'friends') renderFriends(); });
}
function buildSettings() {
  document.documentElement.style.setProperty('--ui-scale', settings.uiScale / 100);
  const grid = $('#settingsGrid');
  const controls = [
    ['quality','Calidad gráfica','select',['low','medium','high','ultra']], ['volume','Volumen general','range',0,100], ['music','Música synth','range',0,100],
    ['particles','Partículas','range',0,100], ['screenshake','Sacudida cámara','range',0,100], ['fpsCap','Límite FPS','select',[30,45,60,90,120]], ['uiScale','Escala UI','range',80,125],
    ['showMinimap','Mostrar minimapa','check'], ['showDamage','Mostrar daño','check'], ['colorBlind','Modo alto contraste','check']
  ];
  grid.innerHTML = '';
  for (const c of controls) {
    const div = document.createElement('div'); div.className = 'setting';
    const label = document.createElement('label'); label.innerHTML = `<span>${c[1]}</span><b>${settings[c[0]]}</b>`; div.appendChild(label);
    let inp;
    if (c[2] === 'select') { inp = document.createElement('select'); for (const opt of c[3]) { const o=document.createElement('option'); o.value=opt; o.textContent=String(opt).toUpperCase(); inp.appendChild(o); } inp.value=settings[c[0]]; }
    else if (c[2] === 'check') { inp = document.createElement('input'); inp.type='checkbox'; inp.checked=!!settings[c[0]]; }
    else { inp = document.createElement('input'); inp.type='range'; inp.min=c[3]; inp.max=c[4]; inp.value=settings[c[0]]; }
    inp.oninput = () => { settings[c[0]] = c[2] === 'check' ? inp.checked : (c[2] === 'range' ? Number(inp.value) : inp.value); label.querySelector('b').textContent = settings[c[0]]; saveSettings(settings); renderer.setSettings(settings); audio.update(settings); };
    div.appendChild(inp); grid.appendChild(div);
  }
  const keyGrid = $('#keybindGrid'); keyGrid.innerHTML = '';
  const names = { up:'Arriba',down:'Abajo',left:'Izquierda',right:'Derecha',sprint:'Sprint',dash:'Dash',ability:'Habilidad',reload:'Recargar',scoreboard:'Ranking',chat:'Chat',pause:'Pausa' };
  for (const [act, code] of Object.entries(settings.keys)) {
    const row=document.createElement('button'); row.className='keybind'; row.innerHTML=`<span>${names[act]||act}</span><kbd>${niceKey(code)}</kbd>`;
    row.onclick=()=>{row.querySelector('kbd').textContent='...'; const once=e=>{e.preventDefault(); settings.keys[act]=e.code; saveSettings(settings); buildSettings(); toast(`Atajo ${names[act]} cambiado a ${niceKey(e.code)}.`, 'good');}; addEventListener('keydown', once, { once:true });};
    keyGrid.appendChild(row);
  }
}
function renderProgress() {
  const level = levelFromXp(profile.xp); const next = xpForLevel(level+1), prev = xpForLevel(level); const pct = Math.max(0, Math.min(1, (profile.xp-prev)/(next-prev)));
  $('#profileLevel').textContent = `Lv. ${level}`; $('#levelNum').textContent = level; $('#rankTitle').textContent = `Rango ${rankFromXp(profile.xp)}`; $('#rankLine').textContent = `${profile.xp} XP • ${profile.coins} monedas`; $('#xpBar').style.width = `${pct*100}%`;
  $('#quests').innerHTML = generateQuests(profile).slice(0, 9).map(q => `<div class="quest-card"><b>${q.name}</b><small>${q.text}</small><div class="qbar"><i style="width:${q.value/q.goal*100}%"></i></div><small>${q.value}/${q.goal} • +${q.reward} XP ${q.done?'✓':''}</small></div>`).join('');
  $('#achievements').innerHTML = generateAchievements(profile).map(a => `<div class="achievement-card"><b>${a.done?'✅':'🔒'} ${a.name}</b><small>${a.text}</small></div>`).join('');
}
function renderFriends(online=[]) {
  $('#friendList').innerHTML = (profile.friends || []).length ? profile.friends.map(n => `<div class="player-card"><b>${n}</b><div class="meta"><span class="pill">amigo local</span></div><button class="secondary invite" data-name="${esc(n)}">Invitar</button></div>`).join('') : `<p>No tenés amigos todavía. Agregá nombres de gente online.</p>`;
  $('#onlineList').innerHTML = online.length ? online.map(o => `<div class="player-card"><b>${esc(o.name)}</b><div class="meta"><span class="pill">${o.room?'en sala':'hub'}</span><span class="pill">${o.friendCode}</span></div><button class="secondary add-online" data-name="${esc(o.name)}">Añadir</button></div>`).join('') : `<p>No hay jugadores online visibles.</p>`;
  $$('.invite').forEach(b=>b.onclick=()=>net.send('invite',{to:b.dataset.name})); $$('.add-online').forEach(b=>b.onclick=()=>addFriend(b.dataset.name));
}
function createRoom(quick) {
  const mapId = quick ? maps[Math.floor(Math.random()*maps.length)]?.id : $('#mapSelect').value;
  net.send('createRoom', { name: quick ? `${profile.name} Rift` : ($('#roomName').value || `${profile.name} Rift`), mapId, mode: $('#modeSelect').value, maxPlayers: Number($('#maxPlayers').value) });
}
function joinRoom(code) { code = String(code || '').trim().toUpperCase(); if (!code) return toast('Poné un código de sala.', 'bad'); net.send('joinRoom', { code }); }
function leaveToHub() { net.send('leaveRoom'); showScreen('hubScreen'); state=null; currentMap=null; currentRoom=null; paused=false; $('#pauseOverlay').classList.add('hidden'); toast('Volviste al Hub.', 'warn'); }
function showScreen(id) { $$('.screen').forEach(s => s.classList.toggle('active', s.id === id)); }
function addFriend(name) { name = sanitize(name); if (!name) return; if (!profile.friends.includes(name) && name !== profile.name) profile.friends.push(name); saveProfile(profile); $('#friendNameInput').value=''; renderFriends(); toast(`${name} agregado a amigos.`, 'good'); }

net.on('open', () => { $('#onlineDot').style.background = 'var(--green)'; $('#serverState').textContent = 'Conectado en tiempo real.'; });
net.on('close', () => { $('#onlineDot').style.background = 'var(--red)'; $('#serverState').textContent = 'Reconectando al servidor...'; });
net.on('welcome', msg => { selfId = msg.id; maps = msg.maps || []; const sel=$('#mapSelect'); sel.innerHTML=maps.map(m=>`<option value="${m.id}">${m.name}</option>`).join(''); });
net.on('profile', msg => { selfId = msg.id; $('#friendCode').textContent = `Código amigo: ${msg.friendCode}`; });
net.on('lobby', msg => { renderRooms(msg.rooms || []); renderFriends(msg.online || []); $('#serverState').textContent = `${msg.server.players} jugadores • ${msg.server.rooms} salas`; });
net.on('joined', msg => { currentRoom = msg.code; currentMap = msg.map; sessionApplied = { xp: 0, coins: 0, kills: 0, deaths: 0 }; $('#roomTitle').textContent = `Sala ${msg.code}`; $('#mapTitle').textContent = `${msg.map.name} • ${msg.mode}`; showScreen('gameScreen'); toast(`Entraste a ${msg.map.name}.`, 'good'); });
net.on('snapshot', msg => { state = msg; updateHud(); applySessionRewards(); });
net.on('chat', msg => addChat(msg.from, msg.msg));
net.on('toast', msg => toast(msg.msg, msg.kind));
net.on('invite', msg => { toast(`${msg.msg} Código ${msg.code}`, 'good'); if (confirm(`${msg.from} te invitó a ${msg.code}. ¿Entrar?`)) joinRoom(msg.code); });

function renderRooms(rooms) {
  $('#roomsList').innerHTML = rooms.length ? rooms.map(r => `<div class="room-card" data-code="${r.code}"><div><b>${esc(r.name)}</b><div class="meta"><span class="pill">${r.code}</span><span class="pill">${esc(r.map)}</span><span class="pill">${r.mode}</span><span class="pill">${r.players}/${r.max} jugadores</span><span class="pill">${r.bots} bots</span></div></div><button class="primary join" data-code="${r.code}">Entrar</button></div>`).join('') : `<div class="room-card"><div><b>No hay salas creadas</b><div class="meta"><span>Creá una sala o usá partida rápida para levantar una con bots.</span></div></div></div>`;
  $$('.join').forEach(b => b.onclick = () => joinRoom(b.dataset.code));
}
function updateHud() {
  if (!state) return;
  $('#blueScore').textContent = state.score.blue; $('#redScore').textContent = state.score.red; $('#portalScore').textContent = `${state.score.portal}%`; $('#waveLabel').textContent = `Oleada ${state.score.wave} / ${state.score.target}`;
  const me = state.players.find(p => p.id === selfId); if (!me) return;
  $('#hpBar').style.width = `${Math.max(0, me.hp/me.maxHp*100)}%`; $('#ammoBar').style.width = `${Math.max(0, me.ammo/me.maxAmmo*100)}%`;
  $('#dashCd').textContent = me.dashCd > 0 ? `Dash ${Math.ceil(me.dashCd/1000)}s` : 'Dash listo'; $('#abilityCd').textContent = me.abilityCd > 0 ? `Habilidad ${Math.ceil(me.abilityCd/1000)}s` : 'Habilidad lista'; $('#weaponName').textContent = CLASSES[me.classId]?.weapon || 'Arma';
  $('#scoreRows').innerHTML = [...state.players, ...state.bots].sort((a,b)=>(b.kills*100+b.xp)-(a.kills*100+a.xp)).slice(0,12).map(e=>`<tr><td>${esc(e.name)} ${e.id===selfId?'⭐':''}</td><td>${e.kills}</td><td>${e.deaths}</td><td>${e.xp||0}</td></tr>`).join('');
  const feed = $('#killFeed'); feed.innerHTML = (state.events || []).slice(-5).reverse().map(e => `<div>${eventText(e)}</div>`).join('');
}
function applySessionRewards() {
  const me = state?.players?.find(p => p.id === selfId); if (!me) return;
  const dxp = Math.max(0, (me.xp || 0) - sessionApplied.xp); const dcoins = Math.max(0, (me.coins || 0) - sessionApplied.coins); const dkills = Math.max(0, (me.kills || 0) - sessionApplied.kills);
  if (dxp || dcoins) { addXp(profile, dxp, dcoins); renderProgress(); }
  if (dkills) { profile.totalKills = (profile.totalKills||0) + dkills; profile.questProgress = profile.questProgress || {}; profile.questProgress.kills = (profile.questProgress.kills||0) + dkills; saveProfile(profile); }
  sessionApplied = { xp: me.xp || 0, coins: me.coins || 0, kills: me.kills || 0, deaths: me.deaths || 0 };
}
function eventText(e) { if (e.kind==='kill') return `<b>${esc(e.by)}</b> eliminó a <b>${esc(e.target)}</b> ${e.streak>2?`x${e.streak}`:''}`; if (e.kind==='round') return `<b>${esc(e.text||'Ronda completa')}</b>`; if (e.kind==='ability') return `<b>${esc(e.by)}</b> ${esc(e.text)}`; if (e.kind==='dash') return `${esc(e.by)} hizo dash`; return esc(e.text || e.kind); }
function addChat(from, msg) { const log=$('#chatLog'); log.innerHTML += `<div><b>${esc(from)}:</b> ${esc(msg)}</div>`; log.scrollTop = log.scrollHeight; }

function onKeyDown(e) {
  if ($('#chatInput') === document.activeElement || $('#loginName') === document.activeElement || e.target.tagName === 'INPUT') return;
  const k = settings.keys;
  if (e.code === k.scoreboard) { e.preventDefault(); showScoreboard = true; $('#scoreboard').classList.remove('hidden'); }
  if (e.code === k.chat && $('#gameScreen').classList.contains('active')) { e.preventDefault(); $('#chatInput').focus(); return; }
  if (e.code === k.pause && $('#gameScreen').classList.contains('active')) { e.preventDefault(); togglePause(!paused); return; }
  mapKey(e.code, true); if (['Space','Tab'].includes(e.code)) e.preventDefault();
}
function onKeyUp(e) { if (e.code === settings.keys.scoreboard) { showScoreboard=false; $('#scoreboard').classList.add('hidden'); } mapKey(e.code, false); }
function mapKey(code, val) {
  const k=settings.keys; if(code===k.up||code==='ArrowUp') input.up=val; if(code===k.down||code==='ArrowDown') input.down=val; if(code===k.left||code==='ArrowLeft') input.left=val; if(code===k.right||code==='ArrowRight') input.right=val; if(code===k.sprint) input.sprint=val; if(code===k.dash) input.dash=val; if(code===k.ability) input.ability=val; if(code===k.reload) input.reload=val;
}
function togglePause(v) { paused = v; $('#pauseOverlay').classList.toggle('hidden', !paused); }
function updateAim() { if (!renderer || !state || !currentMap) return; const me = state.players.find(p => p.id === selfId); if (!me) return; const world = renderer.screenToWorld(input.mx, input.my); input.angle = Math.atan2(world.y - me.y, world.x - me.x); }
function sendInput() { if ($('#gameScreen').classList.contains('active') && !paused) { updateAim(); net.send('input', { input }); } }
function loop() { if (state && currentMap) renderer.render(state, selfId, currentMap); requestAnimationFrame(loop); }
function toast(msg, kind='') { if (!msg) return; const box=$('#toasts'); const div=document.createElement('div'); div.className=`toast ${kind}`; div.textContent=msg; box.appendChild(div); setTimeout(()=>{div.style.opacity='0';div.style.transform='translateY(8px)';},3200); setTimeout(()=>div.remove(),3900); }
function niceKey(code) { return String(code).replace('Key','').replace('Digit','').replace('Arrow','').replace('ShiftLeft','Shift').replace('Space','Espacio').replace('Escape','Esc'); }
function sanitize(s) { return String(s||'').replace(/[<>]/g,'').trim().slice(0,18); }
function esc(s) { return String(s||'').replace(/[&<>"]/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m])); }

boot();
