// Short, low key taps made with Web Audio, so there are no sound files to load.
const key = 'billiyond-sound';
let context;
let lastTick = 0;
let lastPress = 0;
let pressed = false;

export const soundOn = () => localStorage.getItem(key) !== 'off';
export function setSound(on) {
  localStorage.setItem(key, on ? 'on' : 'off');
  if (on) thock();
}

// Two quickly falling tones make the body. A few milliseconds of soft noise make the contact.
export function tap(audio, start, { pitch = 1, level = 1, length = 1 } = {}) {
  const output = audio.createBiquadFilter();
  output.type = 'lowpass';
  output.frequency.value = 1500;
  output.connect(audio.destination);
  const voice = (source, peak, seconds) => {
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(peak * level, start + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds * length);
    source.connect(gain).connect(output);
    source.start(start);
    source.stop(start + seconds * length + 0.01);
  };
  for (const [from, to, peak, seconds] of [
    [300, 170, 0.2, 0.085],
    [620, 430, 0.06, 0.04]
  ]) {
    const tone = audio.createOscillator();
    tone.frequency.setValueAtTime(from * pitch, start);
    tone.frequency.exponentialRampToValueAtTime(to * pitch, start + seconds * length);
    voice(tone, peak, seconds);
  }
  const noise = audio.createBufferSource();
  noise.buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * 0.02), audio.sampleRate);
  const samples = noise.buffer.getChannelData(0);
  for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1;
  voice(noise, 0.07, 0.014);
}

export function thock({ delay = 0, ...options } = {}) {
  if (!soundOn() || !window.AudioContext) return;
  if (!context) {
    // Mix with music that is already playing, and stay quiet when an iPhone is on silent.
    if (navigator.audioSession) navigator.audioSession.type = 'ambient';
    context = new AudioContext({ latencyHint: 'interactive' });
  }
  if (context.state !== 'running') context.resume().catch(() => {});
  // A small change each time keeps repeated taps from sounding mechanical.
  const pitch = (options.pitch || 1) * (0.97 + Math.random() * 0.06);
  tap(context, context.currentTime + delay, { ...options, pitch });
}

// A fast wheel passes up to 90 pegs a second. Skipping most of them keeps it soft.
export function wheelTick() {
  const now = performance.now();
  if (now - lastTick < 60) return;
  lastTick = now;
  thock({ pitch: 1.35, level: 0.4, length: 0.6 });
}
// Money in rises, money out falls, and anything else is one deeper tap.
export function savedSound(direction) {
  // Leave a gap after the tap on Save, which can be only a few milliseconds earlier.
  const delay = Math.max(0, 140 - (performance.now() - lastPress)) / 1000;
  if (!direction) return thock({ delay, pitch: 0.85, length: 1.3 });
  thock({ delay, pitch: direction > 0 ? 1 : 1.2, level: 0.9 });
  thock({ delay: delay + 0.11, pitch: direction > 0 ? 1.5 : 0.8, length: 1.5 });
}
export const wheelStop = () => thock({ pitch: 0.8, level: 1.3, length: 1.6 });

const pressable =
  'button, a[href], [role="switch"], [role="option"], input:is([type="radio"], [type="checkbox"], [type="file"]), .record-row:has(.row-link)';
function press(event) {
  const control = event.target.closest?.(pressable);
  if (!control || control.matches(':disabled, [aria-disabled="true"], [data-disabled]')) return false;
  lastPress = performance.now();
  const checked = control.role === 'switch' && control.ariaChecked;
  thock({ pitch: checked ? (checked === 'true' ? 0.9 : 1.15) : 1 });
  return true;
}
// A mouse sounds on the way down, like a key. Touch waits for the tap, so scrolling stays silent.
document.addEventListener(
  'pointerdown',
  (event) => {
    pressed = event.pointerType === 'mouse' && event.button === 0 && press(event);
  },
  true
);
document.addEventListener(
  'click',
  (event) => {
    if (event.isTrusted && !(pressed && event.detail)) press(event);
    pressed = false;
  },
  true
);
