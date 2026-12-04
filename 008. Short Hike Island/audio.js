(() => {
function createAudio() {
  let context = null;
  let master = null;
  let musicBus = null;
  let sfxBus = null;
  let delay = null;
  let windSource = null;
  let timer = null;
  let enabled = false;
  let beat = 0;
  let nextTime = 0;
  let transpose = 0;
  const BEAT = .52;
  const PENTA = [0, 2, 4, 7, 9, 12, 14, 16];
  // C - Am - F - G 진행 (루트 반음, 구성음)
  const CHORDS = [
    { r: 0, t: [0, 4, 7, 12] },
    { r: -3, t: [0, 3, 7, 12] },
    { r: -7, t: [0, 4, 7, 12] },
    { r: -5, t: [0, 4, 7, 12] }
  ];
  const ROOTS = [0, 2, -3, 5, -1, 3];
  const hz = semitone => 261.63 * Math.pow(2, (semitone + transpose) / 12);

  function build() {
    if (context) return true;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return false;
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = 0;
    const compressor = context.createDynamicsCompressor();
    master.connect(compressor).connect(context.destination);
    musicBus = context.createGain();
    musicBus.gain.value = .9;
    sfxBus = context.createGain();
    sfxBus.gain.value = .9;
    musicBus.connect(master);
    sfxBus.connect(master);
    // 부드러운 울림(딜레이 피드백)
    delay = context.createDelay(1);
    delay.delayTime.value = BEAT * .75;
    const feedback = context.createGain();
    feedback.gain.value = .38;
    const tone = context.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 2200;
    delay.connect(tone).connect(feedback).connect(delay);
    tone.connect(musicBus);
    // 바람 소리
    const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * .5;
    const windFilter = context.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 600;
    const windGain = context.createGain();
    windGain.gain.value = .05;
    windSource = context.createBufferSource();
    windSource.buffer = noise;
    windSource.loop = true;
    windSource.connect(windFilter).connect(windGain).connect(musicBus);
    windSource.start();
    return true;
  }

  function voice(type, frequency, time, peak, attack, release, bus, send = 0) {
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(.0001, time);
    gain.gain.exponentialRampToValueAtTime(peak, time + attack);
    gain.gain.exponentialRampToValueAtTime(.0001, time + attack + release);
    osc.connect(gain).connect(bus);
    if (send > 0) {
      const sendGain = context.createGain();
      sendGain.gain.value = send;
      gain.connect(sendGain).connect(delay);
    }
    osc.start(time);
    osc.stop(time + attack + release + .05);
  }

  function playBeat(time) {
    const chord = CHORDS[Math.floor(beat / 8) % CHORDS.length];
    if (beat % 8 === 0) {
      for (const interval of chord.t.slice(0, 3)) {
        voice('triangle', hz(chord.r + interval - 12), time, .11, 1.1, 3.6, musicBus);
      }
      voice('sine', hz(chord.r - 12), time, .16, .05, 3.2, musicBus);
    }
    const phrase = [0, 2, 1, 3, 2, 1, 3, 2];
    if (beat % 2 === 0 || Math.random() < .4) {
      const tone = chord.t[phrase[beat % 8] % chord.t.length];
      const up = Math.random() < .25 ? 12 : 0;
      voice('sine', hz(chord.r + tone + 12 + up), time, .17, .02, 1.5, musicBus, .45);
    }
    if (beat % 8 === 5 && Math.random() < .6) {
      voice('sine', hz(PENTA[Math.floor(Math.random() * PENTA.length)] + 12), time + BEAT * .5, .1, .02, 1.1, musicBus, .55);
    }
    beat++;
  }

  function schedule() {
    if (!context || context.state !== 'running') return;
    if (nextTime < context.currentTime) nextTime = context.currentTime + .05;
    while (nextTime < context.currentTime + .9) {
      playBeat(nextTime);
      nextTime += BEAT;
    }
  }

  function applyVolume() {
    if (!context) return;
    master.gain.cancelScheduledValues(context.currentTime);
    master.gain.setTargetAtTime(enabled ? .8 : 0, context.currentTime, .12);
  }

  // 반드시 사용자 클릭/키 입력 안에서 호출
  function start() {
    if (!build()) return false;
    enabled = true;
    const resume = context.state === 'suspended' ? context.resume() : Promise.resolve();
    resume.then(() => { nextTime = context.currentTime + .05; schedule(); }).catch(() => {});
    applyVolume();
    if (!timer) timer = window.setInterval(schedule, 200);
    return true;
  }

  function setEnabled(value) {
    if (value) {
      start();
      return;
    }
    enabled = false;
    applyVolume();
  }

  function setRegion(index) {
    transpose = ROOTS[Math.abs(index) % ROOTS.length];
  }

  function playTone(frequency = 480, duration = .24) {
    if (!context || !enabled || context.state !== 'running') return;
    voice('sine', frequency, context.currentTime, .22, .01, duration, sfxBus);
  }

  function playSfx(name) {
    if (!context || !enabled || context.state !== 'running') return;
    const t = context.currentTime;
    if (name === 'pickup') [660, 880, 1100].forEach((f, i) => voice('sine', f, t + i * .07, .2, .01, .3, sfxBus));
    else if (name === 'reward') [523, 659, 784, 1047].forEach((f, i) => voice('triangle', f, t + i * .09, .22, .01, .5, sfxBus));
    else if (name === 'step') voice('triangle', 150 + Math.random() * 30, t, .14, .005, .1, sfxBus);
    else if (name === 'jump') voice('sine', 420, t, .16, .01, .16, sfxBus);
    else if (name === 'splash') voice('sawtooth', 140, t, .08, .01, .35, sfxBus);
    else if (name === 'sail') [330, 392, 494].forEach((f, i) => voice('triangle', f, t + i * .18, .18, .05, .8, sfxBus));
    else voice('sine', 520, t, .18, .01, .2, sfxBus);
  }

  document.addEventListener('visibilitychange', () => {
    if (!context) return;
    if (document.hidden) context.suspend();
    else if (enabled) context.resume().then(() => { nextTime = context.currentTime + .05; });
  });

  return { start, setEnabled, setRegion, playTone, playSfx, get enabled() { return enabled; } };
}

window.GameAudio = { createAudio };
})();
