export class AudioBus {
  constructor(settings) { this.settings = settings; this.ctx = null; this.master = null; this.music = null; }
  ensure() {
    if (this.ctx) return;
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination); this.update(this.settings);
    this.startMusic();
  }
  update(settings) { this.settings = settings; if (this.master) this.master.gain.value = (settings.volume || 0) / 100 * .28; }
  tone(freq = 440, time = .08, type = 'sine', gain = .25) {
    this.ensure();
    const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
    o.frequency.value = freq; o.type = type; g.gain.value = gain;
    g.gain.exponentialRampToValueAtTime(.001, this.ctx.currentTime + time);
    o.connect(g); g.connect(this.master); o.start(); o.stop(this.ctx.currentTime + time);
  }
  shoot() { this.tone(520 + Math.random() * 120, .045, 'square', .12); }
  hit() { this.tone(160, .07, 'sawtooth', .17); }
  pickup() { this.tone(880, .06, 'triangle', .14); setTimeout(() => this.tone(1320, .04, 'triangle', .1), 40); }
  ui() { this.tone(740, .035, 'sine', .08); }
  startMusic() {
    if (this.music) return;
    let step = 0;
    this.music = setInterval(() => {
      if (!this.ctx || (this.settings.music || 0) <= 0) return;
      const notes = [110, 165, 220, 277, 330, 277, 220, 165];
      this.tone(notes[step++ % notes.length], .12, 'sine', .035 * (this.settings.music / 100));
    }, 420);
  }
}
