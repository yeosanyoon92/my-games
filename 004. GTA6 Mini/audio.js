window.Game = window.Game || {};

Game.Audio = {
  ctx: null, master: null,
  engineOsc: null, engineGain: null,
  sirenOsc: null, sirenGain: null,
  rainGain: null, rainSrc: null,
  sirenTimer: 0, sirenHigh: false, _sirenOn: false,
  _noiseBuf: null, _lastFreq: -1, _lastGain: -1, _lastCrash: 0,
  _radioChannel: 0, _radioNodes: null, _radioGain: null, _radioTracks: null,
  _radioEnabled: false, _musicPhase: 0,

  init() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -18; comp.ratio.value = 4;
        this.master = this.ctx.createGain();
        this.master.gain.value = (Game.Config && Game.Config.volume) ? Game.Config.volume.master : 0.85;
        this.master.connect(comp);
        comp.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      this._buildNoise();
      this._buildLoops();
      this._buildRadio();
    } catch(e) { console.warn('Audio init failed', e); }
  },

  _buildNoise() {
    if (this._noiseBuf || !this.ctx) return;
    const sz = Math.floor(this.ctx.sampleRate * 0.12);
    this._noiseBuf = this.ctx.createBuffer(1, sz, this.ctx.sampleRate);
    const d = this._noiseBuf.getChannelData(0);
    for (let i = 0; i < sz; i++) d[i] = Math.random() * 2 - 1;
  },

  _buildLoops() {
    if (!this.ctx || this.engineOsc) return;
    // Engine
    this.engineOsc = this.ctx.createOscillator();
    this.engineGain = this.ctx.createGain();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 48;
    this.engineGain.gain.value = 0;
    const ef = this.ctx.createBiquadFilter();
    ef.type = 'lowpass'; ef.frequency.value = 240;
    this.engineOsc.connect(ef); ef.connect(this.engineGain); this.engineGain.connect(this.master);
    this.engineOsc.start();
    // Siren
    this.sirenOsc = this.ctx.createOscillator();
    this.sirenGain = this.ctx.createGain();
    this.sirenOsc.type = 'triangle';
    this.sirenOsc.frequency.value = 660;
    this.sirenGain.gain.value = 0;
    this.sirenOsc.connect(this.sirenGain); this.sirenGain.connect(this.master);
    this.sirenOsc.start();
    // Rain
    if (!this.rainSrc && this._noiseBuf) {
      const src = this.ctx.createBufferSource();
      src.buffer = this._noiseBuf; src.loop = true;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'bandpass'; filt.frequency.value = 1800; filt.Q.value = 0.5;
      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0;
      src.connect(filt); filt.connect(this.rainGain); this.rainGain.connect(this.master);
      src.start(); this.rainSrc = src;
    }
  },

  _buildRadio() {
    if (!this.ctx || this._radioNodes) return;
    this._radioGain = this.ctx.createGain();
    this._radioGain.gain.value = 0;
    this._radioGain.connect(this.master);
    const patterns = [
      { label:'네온 신스', shortLabel:'네온', bpm:104, root:55, wave:'sawtooth', bassWave:'triangle', scale:[0,3,5,7,10], bass:[0,0,-5,0,-2,-2,-7,-5], lead:[0,null,7,null,10,null,7,null,3,null,5,null,7,null,10,null], drums:'electro' },
      { label:'코스탈 펑크', shortLabel:'펑크', bpm:112, root:49, wave:'triangle', bassWave:'sawtooth', scale:[0,2,5,7,9], bass:[0,null,0,-5,0,null,3,-2], lead:[null,7,null,9,12,null,9,null,5,null,7,null,9,7,null,5], drums:'funk' },
      { label:'로파이 비트', shortLabel:'로파이', bpm:78, root:65, wave:'sine', bassWave:'triangle', scale:[0,3,5,7,10], bass:[0,null,-5,null,0,null,-2,null], lead:[7,null,10,null,12,null,10,null,5,null,7,null,3,null,5,null], drums:'lofi' },
      { label:'시티 라틴', shortLabel:'라틴', bpm:98, root:58, wave:'square', bassWave:'triangle', scale:[0,2,4,7,9], bass:[0,0,-3,null,0,-5,-3,null], lead:[0,null,4,7,null,9,7,null,4,null,2,4,null,7,9,null], drums:'latin' },
      { label:'미드나잇 재즈', shortLabel:'재즈', bpm:90, root:62, wave:'sine', bassWave:'triangle', scale:[0,3,5,6,7,10], bass:[0,null,-5,null,3,null,-2,null], lead:[10,null,7,null,6,7,null,3,null,5,null,7,10,null,12,null], drums:'jazz' }
    ];
    this._radioTracks = patterns.map((pattern, index) => {
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      gain.connect(this._radioGain);
      return Object.assign({ gain, index, step:0, nextTime:this.ctx.currentTime + 0.05 }, pattern);
    });
    this._radioNodes = this._radioTracks.map(track => track.gain);
  },

  setRadio(channel) {
    if (!this._radioTracks) this._buildRadio();
    const count = this._radioTracks ? this._radioTracks.length : 0;
    if (!count) return;
    this._radioChannel = ((Math.floor(channel) % count) + count) % count;
    this._radioEnabled = true;
    this._radioTracks[this._radioChannel].nextTime = Math.max(
      this._radioTracks[this._radioChannel].nextTime,
      this.ctx.currentTime + 0.05
    );
    if (!this._radioNodes) return;
    this._radioNodes.forEach((g, i) => {
      g.gain.setTargetAtTime(i === this._radioChannel ? 1 : 0, this.ctx.currentTime, 0.1);
    });
    if (this._radioGain) this._radioGain.gain.setTargetAtTime(0.18, this.ctx.currentTime, 0.1);
    const display = document.getElementById('radioBar');
    if (display) {
      const track = this._radioTracks[this._radioChannel];
      const compact = window.matchMedia && window.matchMedia('(max-width: 700px), (pointer: coarse)').matches;
      display.textContent = '📻 ' + (compact ? track.shortLabel : track.label) + ' · 다음';
    }
  },

  _radioTone(track, time, frequency, duration, wave, volume, cutoff) {
    const osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
    osc.type = wave || 'sine';
    osc.frequency.setValueAtTime(Math.max(30, frequency), time);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.setValueAtTime(cutoff || 3200, time);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(volume || 0.08, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    osc.connect(filter); filter.connect(gain); gain.connect(track.gain);
    osc.start(time); osc.stop(time + duration + 0.02);
  },

  _radioDrum(track, time, kind) {
    const gain = this.ctx.createGain();
    let source;
    if (kind === 'kick') {
      source = this.ctx.createOscillator();
      source.type = 'sine';
      source.frequency.setValueAtTime(125, time);
      source.frequency.exponentialRampToValueAtTime(42, time + 0.16);
      gain.gain.setValueAtTime(0.22, time);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.19);
      source.connect(gain);
    } else {
      if (!this._noiseBuf) return;
      source = this.ctx.createBufferSource();
      source.buffer = this._noiseBuf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = kind === 'hat' ? 'highpass' : 'bandpass';
      filter.frequency.value = kind === 'hat' ? 6500 : 2100;
      filter.Q.value = 0.7;
      source.connect(filter); filter.connect(gain);
      gain.gain.setValueAtTime(kind === 'hat' ? 0.045 : 0.105, time);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + (kind === 'hat' ? 0.045 : 0.12));
    }
    gain.connect(track.gain);
    source.start(time);
    source.stop(time + (kind === 'kick' ? 0.2 : kind === 'hat' ? 0.05 : 0.13));
  },

  _scheduleRadio() {
    if (!this._radioEnabled || !this._radioTracks || !this.ctx || this.ctx.state !== 'running') return;
    const track = this._radioTracks[this._radioChannel];
    if (!track) return;
    const beat = 60 / track.bpm, stepDuration = beat / 4;
    const horizon = this.ctx.currentTime + 0.18;
    while (track.nextTime < horizon) {
      const i = track.step, t = track.nextTime, beatIndex = Math.floor(i / 2);
      if (i % 8 === 0) this._radioDrum(track, t, 'kick');
      if (track.drums === 'latin' ? i % 8 === 4 || i === 11 : i % 8 === 4) this._radioDrum(track, t, 'snare');
      if ((track.drums === 'funk' || track.drums === 'latin') ? i % 2 === 0 : i % 4 === 2) this._radioDrum(track, t, 'hat');
      const bass = track.bass[beatIndex % track.bass.length];
      if (i % 2 === 0 && bass !== null) this._radioTone(track, t, track.root * Math.pow(2, bass / 12), beat * 0.72, track.bassWave, 0.11, 900);
      if (i % 2 === 0 && (i === 0 || i === 8)) {
        const chord = [0, track.scale[2] || 5, track.scale[4] || 10];
        chord.forEach((semi, n) => this._radioTone(track, t, track.root * 2 * Math.pow(2, semi / 12), beat * 1.7, n === 0 ? 'triangle' : 'sine', 0.025, 1800));
      }
      const melody = track.lead[i];
      if (melody !== null && melody !== undefined) {
        const degree = track.scale[Math.abs(melody) % track.scale.length] + (melody >= track.scale.length ? 12 : 0);
        this._radioTone(track, t, track.root * 4 * Math.pow(2, degree / 12), stepDuration * 1.8, track.wave, 0.045, 4200);
      }
      track.step = (i + 1) % 16;
      track.nextTime += stepDuration;
    }
  },

  playShot(type, vol) {
    if (!this.ctx) return;
    const v = vol !== undefined ? vol : 1;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type === 'shotgun' ? 'sawtooth' : 'sawtooth';
    const baseFreq = type === 'rocket' ? 90 : type === 'shotgun' ? 60 : 180;
    osc.frequency.setValueAtTime(baseFreq, t);
    osc.frequency.exponentialRampToValueAtTime(28, t + 0.15);
    gain.gain.setValueAtTime(0.3 * v, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(gain); gain.connect(this.master);
    osc.start(t); osc.stop(t + 0.17);
    if (this._noiseBuf) {
      const n = this.ctx.createBufferSource(); n.buffer = this._noiseBuf;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.22 * v, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      n.connect(ng); ng.connect(this.master); n.start(t);
    }
  },

  playExplosion(vol) {
    if (!this.ctx) return;
    const v = vol !== undefined ? vol : 1;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(80 - i * 20, t);
      o.frequency.exponentialRampToValueAtTime(10, t + 0.5);
      g.gain.setValueAtTime(0.2 * v, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      o.connect(g); g.connect(this.master);
      o.start(t); o.stop(t + 0.52);
    }
  },

  playEngine(vehicleType, ratio) {
    if (!this.ctx || !this.engineOsc) return;
    const t = this.ctx.currentTime;
    const active = !!Game.State.inVehicle && !Game.State.isGameOver;
    const r = Math.min(1, Math.abs(ratio || 0));
    const baseFreq = vehicleType === 'boat' ? 65 : 48;
    const freq = active ? baseFreq + r * 115 : baseFreq;
    const gain = active ? 0.06 + r * 0.09 : 0;
    if (Math.abs(freq - this._lastFreq) > 0.6) { this._lastFreq = freq; this.engineOsc.frequency.setTargetAtTime(freq, t, 0.05); }
    if (Math.abs(gain - this._lastGain) > 0.002) { this._lastGain = gain; this.engineGain.gain.setTargetAtTime(gain, t, active ? 0.05 : 0.1); }
  },

  playSiren(active, dt) {
    if (!this.ctx || !this.sirenOsc) return;
    const step = dt || 0.016;
    const t = this.ctx.currentTime;
    const on = !!active && !Game.State.isGameOver;
    if (on) {
      this.sirenTimer += step;
      if (this.sirenTimer > 0.38) { this.sirenTimer = 0; this.sirenHigh = !this.sirenHigh; this.sirenOsc.frequency.setTargetAtTime(this.sirenHigh ? 820 : 610, t, 0.06); }
      if (!this._sirenOn) { this._sirenOn = true; this.sirenGain.gain.setTargetAtTime(0.018, t, 0.05); }
    } else if (this._sirenOn) { this._sirenOn = false; this.sirenGain.gain.setTargetAtTime(0, t, 0.08); }
  },

  playPickup() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(580, t); o.frequency.setValueAtTime(880, t + 0.06);
    g.gain.setValueAtTime(0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.19);
  },

  playCrash(power) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (t - this._lastCrash < 0.1) return; this._lastCrash = t;
    const v = Math.min(1, (power || 1) / 30);
    const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
    o.type = 'square'; o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(22, t + 0.25);
    g.gain.setValueAtTime(0.28 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.27);
  },

  playRain(intensity) {
    if (!this.rainGain) return;
    const t = this.ctx.currentTime;
    this.rainGain.gain.setTargetAtTime(intensity * 0.12, t, 0.5);
  },

  playThunder() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(40, t); o.frequency.exponentialRampToValueAtTime(10, t + 0.8);
    g.gain.setValueAtTime(0.4, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 1);
  },

  playUI(kind) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const freqs = { click: [440, 550], warn: [220, 110] };
    const ff = freqs[kind] || freqs.click;
    ff.forEach((f, i) => {
      const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.1, t + i * 0.08); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.08 + 0.1);
      o.connect(g); g.connect(this.master); o.start(t + i * 0.08); o.stop(t + i * 0.08 + 0.12);
    });
  },

  playChime() {
    if (!this.ctx) return;
    const t=this.ctx.currentTime;
    [523,659,784,1047].forEach((f,i)=>{
      const o=this.ctx.createOscillator(),g=this.ctx.createGain();
      o.type='triangle';o.frequency.value=f;
      g.gain.setValueAtTime(0.08,t+i*0.09);g.gain.exponentialRampToValueAtTime(0.001,t+i*0.09+0.22);
      o.connect(g);g.connect(this.master);o.start(t+i*0.09);o.stop(t+i*0.09+0.24);
    });
  },

  playHorn(kind) {
    if (!this.ctx) return;
    const t=this.ctx.currentTime, o=this.ctx.createOscillator(), g=this.ctx.createGain();
    o.type=kind==='taxi'?'square':'sawtooth';o.frequency.value=kind==='fire'?440:kind==='boat'?110:220;
    g.gain.setValueAtTime(0.06,t);g.gain.exponentialRampToValueAtTime(0.001,t+0.45);
    o.connect(g);g.connect(this.master);o.start(t);o.stop(t+0.46);
  },

  playGlass() {
    if (!this.ctx) return;
    const t=this.ctx.currentTime;
    for(let i=0;i<4;i++){const o=this.ctx.createOscillator(),g=this.ctx.createGain();o.type='square';o.frequency.value=900+i*330;g.gain.setValueAtTime(0.04,t+i*.015);g.gain.exponentialRampToValueAtTime(.001,t+.08+i*.015);o.connect(g);g.connect(this.master);o.start(t+i*.015);o.stop(t+.1);}
  },

  update(dt) {
    if (this.ctx && this._radioEnabled) {
      this._musicPhase += dt;
      this._scheduleRadio();
    }
  },

  stopAll() {
    if (!this.ctx) return;
    if (this.engineGain) this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    if (this.sirenGain) this.sirenGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    if (this.rainGain) this.rainGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    if (this._radioGain) this._radioGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    this._radioEnabled = false;
    this._sirenOn = false; this._lastFreq = -1; this._lastGain = -1;
  }
};

// END OF FILE
