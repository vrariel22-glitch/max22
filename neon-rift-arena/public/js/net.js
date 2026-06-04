export class Net {
  constructor() { this.ws = null; this.handlers = new Map(); this.connected = false; this.retries = 0; this.profile = null; }
  on(type, fn) { if (!this.handlers.has(type)) this.handlers.set(type, []); this.handlers.get(type).push(fn); }
  emit(type, data) { for (const fn of this.handlers.get(type) || []) fn(data); }
  connect(profile) {
    this.profile = profile;
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${proto}://${location.host}/ws`);
    this.ws = ws;
    ws.addEventListener('open', () => { this.connected = true; this.retries = 0; this.emit('open'); this.send('hello', { name: profile.name, classId: profile.classId, cosmetic: profile.cosmetic, friends: profile.friends }); });
    ws.addEventListener('message', ev => { try { const msg = JSON.parse(ev.data); this.emit(msg.t, msg); this.emit('*', msg); } catch (e) { console.warn('bad packet', e); } });
    ws.addEventListener('close', () => { this.connected = false; this.emit('close'); setTimeout(() => this.connect(this.profile), Math.min(8000, 700 + this.retries++ * 900)); });
    ws.addEventListener('error', () => this.emit('error'));
  }
  send(t, payload = {}) { if (this.ws && this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ t, ...payload })); }
}
