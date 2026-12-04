let context;
let enabled = true;

function audio() {
  if (!enabled) return null;
  if (!context) context = new (window.AudioContext || window.webkitAudioContext)();
  if (context.state === "suspended") context.resume();
  return context;
}

export function setSoundEnabled(value) { enabled = value; }

export function playSound(type) {
  const ctx = audio();
  if (!ctx) return;
  const settings = {
    jump: [440, .08, "square", .045], dash: [180, .15, "sawtooth", .065],
    crystal: [880, .22, "sine", .06], berry: [660, .35, "triangle", .065],
    death: [110, .32, "sawtooth", .07], hurt: [260, .13, "square", .05], spring: [520, .15, "triangle", .06],
    rewind: [280, .25, "sawtooth", .045], clear: [740, .42, "sine", .06]
  };
  const [frequency, duration, wave, volume] = settings[type] || settings.jump;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = wave;
  oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(45, frequency * .55), ctx.currentTime + duration);
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + duration);
  oscillator.connect(gain); gain.connect(ctx.destination);
  oscillator.start(); oscillator.stop(ctx.currentTime + duration);
}
