export const CLASSES = {
  vanguard: { name: 'Vanguard', color: '#8efcff', weapon: 'Pulse AR', desc: 'equilibrado, aguanta y empuja zonas' },
  striker: { name: 'Striker', color: '#ffcc66', weapon: 'Spark SMG', desc: 'rápido, agresivo y perfecto para flanquear' },
  ranger: { name: 'Ranger', color: '#ff6ff5', weapon: 'Rail Bow', desc: 'preciso, fuerte a larga distancia' },
  bulwark: { name: 'Bulwark', color: '#9cff8c', weapon: 'Shard Shot', desc: 'tanque/soporte, cura aliados cercanos' }
};

const DEFAULT_PROFILE = {
  name: '', classId: 'vanguard', cosmetic: 'nova', friends: [], xp: 0, coins: 0, totalKills: 0, totalWins: 0,
  questSeed: new Date().toISOString().slice(0, 10), questProgress: {}, achievements: {}, stats: { shots: 0, captures: 0, crystals: 0, games: 0 }
};
const DEFAULT_SETTINGS = {
  quality: 'high', volume: 65, music: 40, particles: 90, screenshake: 55, showMinimap: true, showDamage: true, fpsCap: 60, uiScale: 100, colorBlind: false,
  keys: { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', sprint: 'ShiftLeft', dash: 'Space', ability: 'KeyQ', reload: 'KeyR', scoreboard: 'Tab', chat: 'Enter', pause: 'Escape' }
};

function load(key, fallback) {
  try { return { ...fallback, ...(JSON.parse(localStorage.getItem(key)) || {}) }; } catch { return { ...fallback }; }
}
export function loadProfile() { const p = load('neonrift.profile', DEFAULT_PROFILE); p.stats = { ...DEFAULT_PROFILE.stats, ...(p.stats || {}) }; return p; }
export function saveProfile(p) { localStorage.setItem('neonrift.profile', JSON.stringify(p)); }
export function loadSettings() { const s = load('neonrift.settings', DEFAULT_SETTINGS); s.keys = { ...DEFAULT_SETTINGS.keys, ...(s.keys || {}) }; return s; }
export function saveSettings(s) { localStorage.setItem('neonrift.settings', JSON.stringify(s)); }
export function resetSettings() { localStorage.removeItem('neonrift.settings'); return loadSettings(); }

export function addXp(profile, xp, coins = 0) {
  profile.xp += Math.max(0, Math.floor(xp)); profile.coins += Math.max(0, Math.floor(coins));
  saveProfile(profile); return profile;
}
export function levelFromXp(xp) { return Math.max(1, Math.floor(Math.sqrt(Math.max(0, xp) / 90)) + 1); }
export function xpForLevel(level) { return Math.pow(level - 1, 2) * 90; }
export function rankFromXp(xp) {
  const ranks = ['Cobre', 'Bronce', 'Plata', 'Oro', 'Platino', 'Diamante', 'Rift Master', 'Leyenda Neon'];
  const tier = Math.min(ranks.length - 1, Math.floor(xp / 2400));
  const div = ['I', 'II', 'III', 'IV'][Math.min(3, Math.floor((xp % 2400) / 600))];
  return `${ranks[tier]} ${tier < 6 ? div : ''}`.trim();
}

export function generateQuests(profile) {
  const seed = profile.questSeed || new Date().toISOString().slice(0, 10);
  const base = [
    { id: 'kills', name: 'Cazador de drones', goal: 50, reward: 360, text: 'Eliminá 50 enemigos en cualquier sala.' },
    { id: 'captures', name: 'Dueño de la zona', goal: 35, reward: 420, text: 'Sumá presencia en zonas capturadas.' },
    { id: 'crystals', name: 'Minero Rift', goal: 120, reward: 520, text: 'Juntá cristales y mega cristales.' },
    { id: 'games', name: 'Maratón del Hub', goal: 18, reward: 680, text: 'Jugá 18 rondas/sesiones.' },
    { id: 'wins', name: 'Portal completo', goal: 10, reward: 900, text: 'Ganales rondas a los bots o jugadores.' }
  ];
  const long = Array.from({ length: 24 }, (_, i) => ({ id: `contract_${i + 1}`, name: `Contrato ${i + 1}: ${['Nova','Prisma','Solar','Helado'][i % 4]}`, goal: 20 + i * 8, reward: 250 + i * 65, text: `Completá acciones de combate y objetivo para avanzar el contrato largo.` }));
  const progress = profile.questProgress || {};
  return [...base, ...long].map(q => ({ ...q, seed, value: Math.min(q.goal, progress[q.id] || 0), done: (progress[q.id] || 0) >= q.goal }));
}
export function generateAchievements(profile) {
  const level = levelFromXp(profile.xp);
  const kills = profile.totalKills || 0;
  const wins = profile.totalWins || 0;
  return [
    { id: 'lv10', name: 'Primer neón', text: 'Llegá a nivel 10.', done: level >= 10 },
    { id: 'lv30', name: 'Veterano Rift', text: 'Llegá a nivel 30.', done: level >= 30 },
    { id: 'lv80', name: 'Temporada completa', text: 'Llegá a nivel 80.', done: level >= 80 },
    { id: 'k100', name: '100 bajas', text: 'Acumulá 100 eliminaciones.', done: kills >= 100 },
    { id: 'k1000', name: 'Dios del láser', text: 'Acumulá 1000 eliminaciones.', done: kills >= 1000 },
    { id: 'w25', name: 'Domador de portales', text: 'Gan&aacute; 25 rondas.', done: wins >= 25 },
    { id: 'friends', name: 'Escuadrón', text: 'Agregá 5 amigos.', done: (profile.friends || []).length >= 5 },
    { id: 'collector', name: 'Coleccionista', text: 'Juntá 5000 monedas.', done: (profile.coins || 0) >= 5000 }
  ];
}
export function progressQuest(profile, id, amount = 1) {
  profile.questProgress = profile.questProgress || {};
  profile.questProgress[id] = (profile.questProgress[id] || 0) + amount;
  const quest = generateQuests(profile).find(q => q.id === id);
  if (quest && !quest.claimed && profile.questProgress[id] >= quest.goal) {
    profile.xp += quest.reward; profile.coins += Math.floor(quest.reward / 4);
  }
  saveProfile(profile);
}
