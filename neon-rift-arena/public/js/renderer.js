import { CLASSES } from './storage.js';

export class Renderer {
  constructor(canvas, miniCanvas, settings) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.mini = miniCanvas; this.mctx = miniCanvas.getContext('2d');
    this.settings = settings; this.camera = { x: 0, y: 0, zoom: 1 }; this.particles = []; this.last = performance.now(); this.shake = 0;
    addEventListener('resize', () => this.resize()); this.resize();
  }
  resize() { const dpr = Math.min(2, devicePixelRatio || 1); this.dpr = dpr; this.canvas.width = innerWidth * dpr; this.canvas.height = innerHeight * dpr; this.canvas.style.width = innerWidth + 'px'; this.canvas.style.height = innerHeight + 'px'; this.ctx.setTransform(dpr,0,0,dpr,0,0); this.mini.width = 164 * dpr; this.mini.height = 114 * dpr; this.mctx.setTransform(dpr,0,0,dpr,0,0); }
  setSettings(settings) { this.settings = settings; document.documentElement.style.setProperty('--ui-scale', (settings.uiScale || 100) / 100); }
  screenToWorld(x, y) { return { x: (x - innerWidth/2) / this.camera.zoom + this.camera.x, y: (y - innerHeight/2) / this.camera.zoom + this.camera.y }; }
  addBurst(x, y, color, amount = 10) { if ((this.settings.particles || 0) <= 0) return; for (let i=0;i<amount;i++) this.particles.push({ x,y,vx:(Math.random()-.5)*380,vy:(Math.random()-.5)*380,life:450+Math.random()*450,color,r:2+Math.random()*4 }); }
  render(state, selfId, map) {
    if (!state || !map) return;
    const t = performance.now(), dt = Math.min(50, t - this.last); this.last = t;
    const ctx = this.ctx;
    const self = state.players.find(p => p.id === selfId) || state.players[0];
    if (self) { this.camera.x += (self.x - this.camera.x) * .12; this.camera.y += (self.y - this.camera.y) * .12; }
    this.camera.zoom = innerWidth < 700 ? .72 : innerWidth > 1500 ? 1.06 : .92;
    if (this.shake > 0) this.shake -= dt;
    ctx.clearRect(0,0,innerWidth,innerHeight);
    ctx.save();
    const sx = (Math.random()-.5) * this.shake * (this.settings.screenshake || 0) / 100;
    const sy = (Math.random()-.5) * this.shake * (this.settings.screenshake || 0) / 100;
    ctx.translate(innerWidth/2 + sx, innerHeight/2 + sy); ctx.scale(this.camera.zoom, this.camera.zoom); ctx.translate(-this.camera.x, -this.camera.y);
    this.drawWorld(ctx, map); this.drawZones(ctx, map, state.zones); this.drawPickups(ctx, state.pickups); this.drawBullets(ctx, state.bullets); this.drawEntities(ctx, state, selfId); this.drawParticles(ctx, dt);
    ctx.restore();
    if (this.settings.showMinimap !== false) this.drawMini(state, map, selfId);
  }
  drawWorld(ctx, map) {
    const grad = ctx.createLinearGradient(0,0,map.w,map.h);
    const theme = map.theme || 'violet';
    const c1 = theme === 'gold' ? '#1c1407' : theme === 'ice' ? '#071421' : theme === 'cyan' ? '#071826' : '#130822';
    const c2 = theme === 'gold' ? '#2b1e0a' : theme === 'ice' ? '#0b2430' : theme === 'cyan' ? '#071526' : '#08091a';
    grad.addColorStop(0, c1); grad.addColorStop(1, c2); ctx.fillStyle = grad; ctx.fillRect(0,0,map.w,map.h);
    ctx.save(); ctx.globalAlpha = .12; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1;
    const grid = 100; for (let x=0;x<map.w;x+=grid){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,map.h);ctx.stroke()} for (let y=0;y<map.h;y+=grid){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(map.w,y);ctx.stroke()} ctx.restore();
    ctx.strokeStyle = '#71fbff'; ctx.globalAlpha = .38; ctx.lineWidth = 16; ctx.strokeRect(8,8,map.w-16,map.h-16); ctx.globalAlpha = 1;
    for (const w of map.walls) {
      const g = ctx.createLinearGradient(w.x,w.y,w.x+w.w,w.y+w.h); g.addColorStop(0,'rgba(120,150,255,.33)'); g.addColorStop(1,'rgba(255,98,231,.22)');
      ctx.fillStyle = g; roundRect(ctx,w.x,w.y,w.w,w.h,18); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.shadowColor = '#71fbff'; ctx.shadowBlur = 12; ctx.strokeStyle = 'rgba(113,251,255,.18)'; ctx.stroke(); ctx.shadowBlur = 0;
    }
  }
  drawZones(ctx, map, owners) {
    for (const z of map.zones) {
      const owner = owners?.[z.id]; const color = owner === 'red' ? '#ff637d' : owner === 'blue' ? '#54a7ff' : '#ffffff';
      ctx.save(); ctx.globalAlpha = .18; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(z.x,z.y,z.r,0,Math.PI*2); ctx.fill(); ctx.globalAlpha = .8; ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.setLineDash([10,8]); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = '#fff'; ctx.font = '800 28px system-ui'; ctx.textAlign='center'; ctx.fillText(z.id, z.x, z.y+9); ctx.restore();
    }
  }
  drawPickups(ctx, pickups) {
    const pulse = 1 + Math.sin(performance.now()/180)*.12;
    for (const p of pickups) {
      const color = p.type === 'heal' ? '#8cff9e' : p.type === 'mega' ? '#ffc86a' : '#71fbff';
      ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(performance.now()/700); ctx.fillStyle = color; ctx.shadowColor=color; ctx.shadowBlur=18; poly(ctx,0,0,p.r*pulse,6); ctx.fill(); ctx.restore();
    }
  }
  drawBullets(ctx, bullets) {
    for (const b of bullets) { const color = b.team === 'red' ? '#ff637d' : '#54a7ff'; ctx.save(); ctx.fillStyle = b.crit ? '#fff6a8' : color; ctx.shadowColor = color; ctx.shadowBlur = b.crit ? 24 : 14; ctx.beginPath(); ctx.arc(b.x,b.y,b.r*(b.crit?1.35:1),0,Math.PI*2); ctx.fill(); ctx.restore(); }
  }
  drawEntities(ctx, state, selfId) { [...state.bots, ...state.players].forEach(e => this.drawEntity(ctx,e,e.id === selfId)); }
  drawEntity(ctx, e, self) {
    if (e.respawn > 0) return;
    const def = CLASSES[e.classId] || CLASSES.vanguard; const teamColor = e.team === 'red' ? '#ff637d' : '#54a7ff';
    ctx.save(); ctx.translate(e.x,e.y);
    ctx.shadowColor = self ? '#ffffff' : def.color; ctx.shadowBlur = self ? 24 : 10;
    ctx.fillStyle = self ? '#fff' : def.color; ctx.beginPath(); ctx.arc(0,0,24,0,Math.PI*2); ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = teamColor; ctx.lineWidth = 4; ctx.stroke();
    ctx.rotate(e.angle || 0); ctx.fillStyle = 'rgba(255,255,255,.88)'; roundRect(ctx,8,-6,38,12,6); ctx.fill(); ctx.restore();
    const hp = Math.max(0, e.hp / e.maxHp); ctx.save(); ctx.translate(e.x,e.y-42); ctx.fillStyle='rgba(0,0,0,.55)'; roundRect(ctx,-28,-5,56,8,5); ctx.fill(); ctx.fillStyle=hp>.45?'#8cff9e':hp>.2?'#ffc86a':'#ff637d'; roundRect(ctx,-28,-5,56*hp,8,5); ctx.fill(); ctx.font = self ? '800 13px system-ui' : '700 12px system-ui'; ctx.textAlign='center'; ctx.fillStyle='#edf4ff'; ctx.shadowColor='#000'; ctx.shadowBlur=6; ctx.fillText(e.name,0,-12); ctx.restore();
  }
  drawParticles(ctx, dt) {
    const next = []; for (const p of this.particles) { p.life -= dt; if (p.life <= 0) continue; p.x += p.vx*dt/1000; p.y += p.vy*dt/1000; p.vx *= .97; p.vy *= .97; ctx.globalAlpha = Math.max(0,p.life/700); ctx.fillStyle=p.color; ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,Math.PI*2); ctx.fill(); next.push(p); }
    ctx.globalAlpha=1; this.particles = next.slice(-800);
  }
  drawMini(state, map, selfId) {
    const ctx=this.mctx,w=164,h=114; ctx.clearRect(0,0,w,h); ctx.fillStyle='rgba(3,5,17,.8)'; ctx.fillRect(0,0,w,h); ctx.strokeStyle='rgba(255,255,255,.18)'; ctx.strokeRect(1,1,w-2,h-2);
    const sx=w/map.w, sy=h/map.h; ctx.fillStyle='rgba(255,255,255,.16)'; for (const wall of map.walls) ctx.fillRect(wall.x*sx,wall.y*sy,wall.w*sx,wall.h*sy);
    for (const z of map.zones){ctx.strokeStyle='rgba(255,255,255,.35)';ctx.beginPath();ctx.arc(z.x*sx,z.y*sy,Math.max(4,z.r*sx),0,Math.PI*2);ctx.stroke()}
    for (const e of [...state.bots,...state.players]) { if (e.respawn>0) continue; ctx.fillStyle=e.id===selfId?'#fff':e.team==='red'?'#ff637d':'#54a7ff'; ctx.beginPath(); ctx.arc(e.x*sx,e.y*sy,e.id===selfId?4:3,0,Math.PI*2); ctx.fill(); }
  }
}
function roundRect(ctx,x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()}
function poly(ctx,x,y,r,s){ctx.beginPath();for(let i=0;i<s;i++){const a=-Math.PI/2+i*Math.PI*2/s;const px=x+Math.cos(a)*r,py=y+Math.sin(a)*r;i?ctx.lineTo(px,py):ctx.moveTo(px,py)}ctx.closePath()}
