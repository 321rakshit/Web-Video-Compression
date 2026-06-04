import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';

const els = {
  loader: document.getElementById('loader'),
  loaderStatus: document.getElementById('loader-status'),
  loaderProgress: document.getElementById('loader-progress'),
  picker: document.getElementById('picker'),
  dropzone: document.getElementById('dropzone'),
  fileInput: document.getElementById('file-input'),
  controls: document.getElementById('controls'),
  crf: document.getElementById('crf'),
  crfValue: document.getElementById('crf-value'),
  preset: document.getElementById('preset'),
  scale: document.getElementById('scale'),
  compressBtn: document.getElementById('compress-btn'),
  progressCard: document.getElementById('progress-card'),
  progressStatus: document.getElementById('progress-status'),
  progressBar: document.getElementById('progress-bar'),
  result: document.getElementById('result'),
  sizeOriginal: document.getElementById('size-original'),
  sizeCompressed: document.getElementById('size-compressed'),
  sizeSaved: document.getElementById('size-saved'),
  videoOriginal: document.getElementById('video-original'),
  videoCompressed: document.getElementById('video-compressed'),
  downloadLink: document.getElementById('download-link'),
  resetBtn: document.getElementById('reset-btn'),
};

const state = {
  ffmpeg: null,
  file: null,
  originalUrl: null,
  compressedUrl: null,
};

const ffmpeg = new FFmpeg();
state.ffmpeg = ffmpeg;

ffmpeg.on('log', ({ message }) => {
  // Helpful for debugging: console.debug(message);
});

ffmpeg.on('progress', ({ progress }) => {
  const pct = Math.max(0, Math.min(100, Math.round(progress * 100)));
  els.progressBar.value = pct;
  els.progressStatus.textContent = `Compressing… ${pct}%`;
});

async function loadFFmpeg() {
  try {
    const useMT = typeof SharedArrayBuffer !== 'undefined';
    const base = useMT
      ? 'https://unpkg.com/@ffmpeg/core-mt@0.12.6/dist/esm'
      : 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm';

    els.loaderStatus.textContent = `Loading FFmpeg core (${useMT ? 'multi-threaded' : 'single-threaded'})…`;
    els.loaderProgress.value = 20;

    const coreURL = await toBlobURL(`${base}/ffmpeg-core.js`, 'text/javascript');
    els.loaderProgress.value = 50;
    const wasmURL = await toBlobURL(`${base}/ffmpeg-core.wasm`, 'application/wasm');
    els.loaderProgress.value = 80;

    const config = { coreURL, wasmURL };
    if (useMT) {
      config.workerURL = await toBlobURL(`${base}/ffmpeg-core.worker.js`, 'text/javascript');
    }

    await ffmpeg.load(config);
    els.loaderProgress.value = 100;
    els.loader.classList.add('hidden');
    els.picker.classList.remove('hidden');
  } catch (err) {
    console.error(err);
    els.loaderStatus.textContent = `Failed to load FFmpeg: ${err.message}`;
  }
}

function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${units[i]}`;
}

function pickFile(file) {
  if (!file || !file.type.startsWith('video/')) {
    alert('Please choose a video file.');
    return;
  }
  state.file = file;
  if (state.originalUrl) URL.revokeObjectURL(state.originalUrl);
  state.originalUrl = URL.createObjectURL(file);
  els.videoOriginal.src = state.originalUrl;
  els.controls.classList.remove('hidden');
  els.result.classList.add('hidden');
  els.progressCard.classList.add('hidden');
}

els.dropzone.addEventListener('click', () => els.fileInput.click());
els.fileInput.addEventListener('change', (e) => {
  const f = e.target.files?.[0];
  if (f) pickFile(f);
});

['dragenter', 'dragover'].forEach((ev) =>
  els.dropzone.addEventListener(ev, (e) => {
    e.preventDefault();
    els.dropzone.classList.add('dragover');
  })
);
['dragleave', 'drop'].forEach((ev) =>
  els.dropzone.addEventListener(ev, (e) => {
    e.preventDefault();
    els.dropzone.classList.remove('dragover');
  })
);
els.dropzone.addEventListener('drop', (e) => {
  const f = e.dataTransfer.files?.[0];
  if (f) pickFile(f);
});

els.crf.addEventListener('input', () => {
  els.crfValue.textContent = els.crf.value;
});

els.compressBtn.addEventListener('click', compress);
els.resetBtn.addEventListener('click', () => {
  els.result.classList.add('hidden');
  els.controls.classList.add('hidden');
  els.fileInput.value = '';
  state.file = null;
  if (state.compressedUrl) {
    URL.revokeObjectURL(state.compressedUrl);
    state.compressedUrl = null;
  }
});

async function compress() {
  if (!state.file) return;

  els.compressBtn.disabled = true;
  els.progressCard.classList.remove('hidden');
  els.result.classList.add('hidden');
  els.progressBar.value = 0;
  els.progressStatus.textContent = 'Reading file…';

  const inputName = 'input' + (state.file.name.match(/\.[^.]+$/)?.[0] ?? '.mp4');
  const outputName = 'output.mp4';

  try {
    await ffmpeg.writeFile(inputName, await fetchFile(state.file));

    const crf = els.crf.value;
    const preset = els.preset.value;
    const targetHeight = parseInt(els.scale.value, 10);

    const args = ['-i', inputName];
    if (targetHeight > 0) {
      args.push('-vf', `scale=-2:${targetHeight}`);
    }
    args.push(
      '-c:v', 'libx264',
      '-preset', preset,
      '-crf', String(crf),
      '-c:a', 'aac',
      '-b:a', '128k',
      '-movflags', '+faststart',
      outputName
    );

    els.progressStatus.textContent = 'Compressing…';
    await ffmpeg.exec(args);

    const data = await ffmpeg.readFile(outputName);
    const blob = new Blob([data.buffer], { type: 'video/mp4' });

    if (state.compressedUrl) URL.revokeObjectURL(state.compressedUrl);
    state.compressedUrl = URL.createObjectURL(blob);

    const originalSize = state.file.size;
    const compressedSize = blob.size;
    const savedPct = originalSize > 0 ? ((1 - compressedSize / originalSize) * 100) : 0;

    els.sizeOriginal.textContent = formatBytes(originalSize);
    els.sizeCompressed.textContent = formatBytes(compressedSize);
    els.sizeSaved.textContent = savedPct >= 0
      ? `${savedPct.toFixed(1)}%`
      : `+${Math.abs(savedPct).toFixed(1)}% larger`;

    els.videoCompressed.src = state.compressedUrl;
    els.downloadLink.href = state.compressedUrl;
    const baseName = state.file.name.replace(/\.[^.]+$/, '');
    els.downloadLink.download = `${baseName}-compressed.mp4`;

    els.progressCard.classList.add('hidden');
    els.result.classList.remove('hidden');

    try { await ffmpeg.deleteFile(inputName); } catch {}
    try { await ffmpeg.deleteFile(outputName); } catch {}
  } catch (err) {
    console.error(err);
    els.progressStatus.textContent = `Error: ${err.message}`;
  } finally {
    els.compressBtn.disabled = false;
  }
}

loadFFmpeg();
