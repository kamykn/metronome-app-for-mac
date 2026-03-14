const AudioContextClass = window.AudioContext || window.webkitAudioContext;

const bpmSlider = document.getElementById('bpmSlider');
const bpmValue = document.getElementById('bpmValue');
const toggleButton = document.getElementById('toggleButton');
const beatIndicator = document.getElementById('beatIndicator');

const MIN_BPM = 50;
const MAX_BPM = 240;

let audioContext = null;
let isPlaying = false;
let beatTimer = null;
let beatCount = 0;
let bpm = Number(bpmSlider.value);
let lastBeatAtMs = 0;

function intervalMsFromBpm(value) {
  const clamped = Math.max(MIN_BPM, Math.min(MAX_BPM, value));
  return 60000 / clamped;
}

function flashBeat() {
  beatIndicator.classList.add('active');
  window.setTimeout(() => {
    beatIndicator.classList.remove('active');
  }, 70);
}

function playClick() {
  const now = audioContext.currentTime;
  const osc = audioContext.createOscillator();
  const gain = audioContext.createGain();

  osc.type = 'square';
  osc.frequency.setValueAtTime(beatCount % 4 === 0 ? 1400 : 900, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.35, now + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);

  osc.connect(gain);
  gain.connect(audioContext.destination);

  osc.start(now);
  osc.stop(now + 0.04);
}

function scheduleNext(delayMs) {
  if (beatTimer) {
    window.clearTimeout(beatTimer);
  }

  beatTimer = window.setTimeout(tick, delayMs);
}

function tick() {
  if (!isPlaying) {
    return;
  }

  playClick();
  flashBeat();

  beatCount += 1;
  lastBeatAtMs = performance.now();

  scheduleNext(intervalMsFromBpm(bpm));
}

async function start() {
  if (!audioContext) {
    audioContext = new AudioContextClass();
  }

  if (audioContext.state === 'suspended') {
    await audioContext.resume();
  }

  isPlaying = true;
  beatCount = 0;
  toggleButton.textContent = 'Stop';

  // Play the first beat immediately after pressing Start.
  tick();
}

function stop() {
  isPlaying = false;
  toggleButton.textContent = 'Start';

  if (beatTimer) {
    window.clearTimeout(beatTimer);
    beatTimer = null;
  }
}

bpmSlider.addEventListener('input', () => {
  const newBpm = Number(bpmSlider.value);
  bpmValue.textContent = String(newBpm);

  if (!isPlaying) {
    bpm = newBpm;
    return;
  }

  const oldInterval = intervalMsFromBpm(bpm);
  const elapsed = performance.now() - lastBeatAtMs;
  const progress = Math.max(0, Math.min(0.999, elapsed / oldInterval));

  bpm = newBpm;

  // Keep the current beat progress and recalculate time to next beat with the new BPM.
  const newInterval = intervalMsFromBpm(bpm);
  const remaining = (1 - progress) * newInterval;
  scheduleNext(remaining);
});

toggleButton.addEventListener('click', async () => {
  if (isPlaying) {
    stop();
  } else {
    await start();
  }
});
