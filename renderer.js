const AudioContextClass = window.AudioContext || window.webkitAudioContext;

const bpmSlider = document.getElementById('bpmSlider');
const bpmValue = document.getElementById('bpmValue');
const toggleButton = document.getElementById('toggleButton');
const beatDots = document.getElementById('beatDots');
const timeSignatureSelect = document.getElementById('timeSignature');
const customSignature = document.getElementById('customSignature');
const signatureNumerator = document.getElementById('signatureNumerator');
const signatureDenominator = document.getElementById('signatureDenominator');

const MIN_BPM = 50;
const MAX_BPM = 240;

let audioContext = null;
let isPlaying = false;
let beatTimer = null;
let beatCount = 0;
let bpm = Number(bpmSlider.value);
let lastBeatAtMs = 0;
let timeSignature = { numerator: 4, denominator: 4 };

function intervalMsFromBpm(value) {
  const clamped = Math.max(MIN_BPM, Math.min(MAX_BPM, value));
  return 60000 / clamped;
}

function parseSignature(rawValue) {
  const [num, den] = String(rawValue).split('/').map(Number);
  if (!Number.isFinite(num) || !Number.isFinite(den) || den === 0) {
    return { numerator: 4, denominator: 4 };
  }
  return { numerator: num, denominator: den };
}

function activeTimeSignature() {
  if (timeSignatureSelect.value !== 'custom') {
    return parseSignature(timeSignatureSelect.value);
  }

  const numerator = Math.max(1, Math.min(24, Number(signatureNumerator.value) || 4));
  const denominator = Number(signatureDenominator.value) || 4;
  return { numerator, denominator };
}

function beatIntervalMs() {
  return intervalMsFromBpm(bpm) * (4 / timeSignature.denominator);
}

function renderBeatDots() {
  beatDots.textContent = '';

  for (let i = 0; i < timeSignature.numerator; i += 1) {
    const dot = document.createElement('span');
    dot.className = 'beat-dot';
    if (i === 0) {
      dot.classList.add('downbeat');
    }
    beatDots.appendChild(dot);
  }
}

function activateBeatDot(index) {
  const dots = beatDots.children;
  for (let i = 0; i < dots.length; i += 1) {
    dots[i].classList.toggle('active', i === index);
  }
}

function rescheduleByProgress(oldIntervalMs, newIntervalMs) {
  const elapsed = performance.now() - lastBeatAtMs;
  const progress = Math.max(0, Math.min(0.999, elapsed / oldIntervalMs));
  const remaining = (1 - progress) * newIntervalMs;
  scheduleNext(remaining);
}

function playClick(isDownbeat) {
  const now = audioContext.currentTime;
  const osc = audioContext.createOscillator();
  const gain = audioContext.createGain();

  osc.type = 'square';
  osc.frequency.setValueAtTime(isDownbeat ? 1400 : 900, now);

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

  const beatIndex = beatCount % timeSignature.numerator;
  const isDownbeat = beatIndex === 0;

  playClick(isDownbeat);
  activateBeatDot(beatIndex);

  beatCount += 1;
  lastBeatAtMs = performance.now();

  scheduleNext(beatIntervalMs());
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
  renderBeatDots();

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

  activateBeatDot(-1);
}

bpmSlider.addEventListener('input', () => {
  const newBpm = Number(bpmSlider.value);
  bpmValue.textContent = String(newBpm);

  if (!isPlaying) {
    bpm = newBpm;
    return;
  }

  const oldInterval = beatIntervalMs();
  bpm = newBpm;
  rescheduleByProgress(oldInterval, beatIntervalMs());
});

function updateTimeSignature() {
  const oldInterval = beatIntervalMs();
  timeSignature = activeTimeSignature();
  renderBeatDots();

  if (!isPlaying) {
    return;
  }

  rescheduleByProgress(oldInterval, beatIntervalMs());
}

timeSignatureSelect.addEventListener('change', () => {
  const isCustom = timeSignatureSelect.value === 'custom';
  customSignature.classList.toggle('hidden', !isCustom);
  updateTimeSignature();
});

signatureNumerator.addEventListener('input', updateTimeSignature);
signatureDenominator.addEventListener('change', updateTimeSignature);

renderBeatDots();

toggleButton.addEventListener('click', async () => {
  if (isPlaying) {
    stop();
  } else {
    await start();
  }
});
