import type { VirtualButton } from './runtime/card-sdk';
import { MountCancelledError, VnesConsolePlayer } from './runtime/vnes-player';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const titleEl = document.getElementById('game-title') as HTMLSpanElement;
const extraBadge = document.getElementById('extra-badge') as HTMLSpanElement;
const dropHint = document.getElementById('drop-hint') as HTMLElement;
const dragOverlay = document.getElementById('drag-overlay') as HTMLElement;
const fileInput = document.getElementById('card-input') as HTMLInputElement;

const btnPause = document.getElementById('btn-pause') as HTMLButtonElement;
const btnRestart = document.getElementById('btn-restart') as HTMLButtonElement;
const btnControls = document.getElementById('btn-controls') as HTMLButtonElement;
const btnEject = document.getElementById('btn-eject') as HTMLButtonElement;
const btnFullscreen = document.getElementById('btn-fullscreen') as HTMLButtonElement;

const btnPlayDemo = document.getElementById('btn-play-demo') as HTMLButtonElement;
const chkDemoDlc = document.getElementById('chk-demo-dlc') as HTMLInputElement;

const controlsModal = document.getElementById('controls-modal') as HTMLElement;
const keybindGrid = document.getElementById('keybind-grid') as HTMLElement;
const btnResetKeys = document.getElementById('btn-reset-keys') as HTMLButtonElement;
const btnControlsClose = document.getElementById('btn-controls-close') as HTMLButtonElement;

const errModal = document.getElementById('err-modal') as HTMLElement;
const errMsgEl = document.getElementById('err-msg') as HTMLElement;
const btnErrClose = document.getElementById('btn-err-close') as HTMLButtonElement;

const player = new VnesConsolePlayer(canvas);
player.setErrorHandler(showError);

let currentCardBuf: ArrayBuffer | Uint8Array | null = null;
let currentExtraBufs: Array<ArrayBuffer | Uint8Array> = [];
let isPaused = false;
let dragDepth = 0;

// 按键配置持久化（纯网页端使用 localStorage）
const KEYMAP_STORAGE_KEY = 'vnesr_html_p1_keymap_v1';
const DEFAULT_BUTTON_KEYS: Record<VirtualButton, string> = {
  UP: 'ArrowUp',
  DOWN: 'ArrowDown',
  LEFT: 'ArrowLeft',
  RIGHT: 'ArrowRight',
  A: 'KeyZ',
  B: 'KeyX',
  X: 'KeyC',
  Y: 'KeyV',
  L1: 'KeyQ',
  R1: 'KeyE',
  L2: 'Digit1',
  R2: 'Digit2',
  L3: 'KeyF',
  R3: 'KeyG',
  START: 'Enter',
  SELECT: 'ShiftLeft',
};

const DISPLAY_BUTTONS: Array<{ btn: VirtualButton; label: string }> = [
  { btn: 'UP', label: '上 (UP)' },
  { btn: 'DOWN', label: '下 (DOWN)' },
  { btn: 'LEFT', label: '左 (LEFT)' },
  { btn: 'RIGHT', label: '右 (RIGHT)' },
  { btn: 'A', label: 'A 键' },
  { btn: 'B', label: 'B 键' },
  { btn: 'X', label: 'X 键' },
  { btn: 'Y', label: 'Y 键' },
  { btn: 'L1', label: 'L1 键' },
  { btn: 'R1', label: 'R1 键' },
  { btn: 'START', label: '开始 (START)' },
  { btn: 'SELECT', label: '选择 (SELECT)' },
];

let buttonToCode: Record<VirtualButton, string> = loadSavedKeyMap();
let listeningButton: VirtualButton | null = null;

function loadSavedKeyMap(): Record<VirtualButton, string> {
  try {
    const raw = localStorage.getItem(KEYMAP_STORAGE_KEY);
    if (raw) {
      return { ...DEFAULT_BUTTON_KEYS, ...JSON.parse(raw) };
    }
  } catch {
    // 忽略存储异常
  }
  return { ...DEFAULT_BUTTON_KEYS };
}

function applyKeyMapToPlayer(): void {
  const codeMap: Record<string, VirtualButton> = {
    KeyW: 'UP',
    KeyS: 'DOWN',
    KeyA: 'LEFT',
    KeyD: 'RIGHT',
    KeyJ: 'A',
    Space: 'A',
    KeyK: 'B',
    KeyU: 'X',
    KeyI: 'Y',
    ShiftRight: 'SELECT',
  };
  for (const [btn, code] of Object.entries(buttonToCode)) {
    codeMap[code] = btn as VirtualButton;
  }
  player.setKeyMap(codeMap, 0);
}

applyKeyMapToPlayer();

function showError(err: unknown): void {
  const msg = err instanceof Error ? err.message : String(err);
  errMsgEl.textContent = msg;
  errModal.classList.add('open');
}

function syncToolbarState(mounted: boolean): void {
  btnPause.disabled = !mounted;
  btnRestart.disabled = !mounted;
  btnEject.disabled = !mounted;
  btnPause.textContent = isPaused ? '继续' : '暂停';
}

async function mountBuffer(
  buf: ArrayBuffer | Uint8Array,
  extras: Array<ArrayBuffer | Uint8Array> = []
): Promise<void> {
  try {
    isPaused = false;
    const manifest = await player.mount(buf, extras);
    titleEl.textContent = `${manifest.name} · v${manifest.version}`;
    const extraCount = player.mountedExtras.length;
    extraBadge.textContent = extraCount > 0 ? `(+${extraCount} 扩展包)` : '';
    dropHint.style.display = 'none';
    syncToolbarState(true);
  } catch (err) {
    if (err instanceof MountCancelledError) return;
    showError(err);
  }
}

async function handleFiles(files: FileList | File[]): Promise<void> {
  const fileArr = Array.from(files);
  if (fileArr.length === 0) return;

  const isExtraCard = (f: File) => /\.extracard(\.zip)?$/i.test(f.name);
  const cardFile = fileArr.find((f) => !isExtraCard(f) && /\.(card|zip)$/i.test(f.name));
  const extraFiles = fileArr.filter(isExtraCard);

  if (!cardFile && !currentCardBuf && extraFiles.length > 0) {
    showError('请先插入基础 .card 卡带，或将 .card 与 .extracard 一起拖入。');
    return;
  }

  if (cardFile) {
    currentCardBuf = await cardFile.arrayBuffer();
    if (extraFiles.length === 0) {
      currentExtraBufs = [];
    }
  }
  if (extraFiles.length > 0) {
    if (cardFile) currentExtraBufs = [];
    for (const ef of extraFiles) {
      currentExtraBufs.push(new Uint8Array(await ef.arrayBuffer()));
    }
  }
  if (currentCardBuf) {
    await mountBuffer(currentCardBuf, currentExtraBufs);
  }
}

fileInput.addEventListener('change', () => {
  if (fileInput.files && fileInput.files.length > 0) {
    void handleFiles(fileInput.files);
  }
  fileInput.value = '';
});

window.addEventListener('dragenter', (e) => {
  e.preventDefault();
  dragDepth++;
  dragOverlay.classList.add('active');
});

window.addEventListener('dragover', (e) => {
  e.preventDefault();
});

window.addEventListener('dragleave', (e) => {
  e.preventDefault();
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0) dragOverlay.classList.remove('active');
});

window.addEventListener('drop', (e) => {
  e.preventDefault();
  dragDepth = 0;
  dragOverlay.classList.remove('active');
  if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
    void handleFiles(e.dataTransfer.files);
  }
});

btnPlayDemo.addEventListener('click', async () => {
  btnPlayDemo.disabled = true;
  btnPlayDemo.textContent = '正在加载...';
  try {
    const cardRes = await fetch('./cards/neondodge.card');
    if (!cardRes.ok) throw new Error(`示范卡带加载失败 (${cardRes.status})`);
    currentCardBuf = await cardRes.arrayBuffer();
    currentExtraBufs = [];

    if (chkDemoDlc.checked) {
      const dlcRes = await fetch('./cards/neondodge_dlc_missiles.extracard');
      if (dlcRes.ok) {
        currentExtraBufs.push(new Uint8Array(await dlcRes.arrayBuffer()));
      }
    }
    await mountBuffer(currentCardBuf, currentExtraBufs);
  } catch (err) {
    showError(err);
  } finally {
    btnPlayDemo.disabled = false;
    btnPlayDemo.textContent = '立即试玩';
  }
});

btnPause.addEventListener('click', () => {
  if (!currentCardBuf) return;
  if (isPaused) {
    player.resume();
    isPaused = false;
  } else {
    player.pause();
    isPaused = true;
  }
  syncToolbarState(true);
});

btnRestart.addEventListener('click', () => {
  if (!currentCardBuf) return;
  void mountBuffer(currentCardBuf, currentExtraBufs);
});

btnEject.addEventListener('click', () => {
  player.eject();
  currentCardBuf = null;
  currentExtraBufs = [];
  isPaused = false;
  titleEl.textContent = '未插入卡带';
  extraBadge.textContent = '';
  dropHint.style.display = 'flex';
  syncToolbarState(false);
});

btnFullscreen.addEventListener('click', () => {
  if (!document.fullscreenElement) {
    void document.documentElement.requestFullscreen?.();
  } else {
    void document.exitFullscreen?.();
  }
});

function renderKeybindGrid(): void {
  keybindGrid.innerHTML = '';
  for (const item of DISPLAY_BUTTONS) {
    const row = document.createElement('div');
    row.className = 'keybind-item';

    const label = document.createElement('span');
    label.textContent = item.label;

    const btn = document.createElement('button');
    btn.className = 'keybind-btn';
    if (listeningButton === item.btn) {
      btn.classList.add('listening');
      btn.textContent = '请按键...';
    } else {
      btn.textContent = buttonToCode[item.btn];
    }
    btn.addEventListener('click', () => {
      listeningButton = item.btn;
      renderKeybindGrid();
    });

    row.appendChild(label);
    row.appendChild(btn);
    keybindGrid.appendChild(row);
  }
}

window.addEventListener('keydown', (e) => {
  if (!listeningButton) return;
  e.preventDefault();
  e.stopPropagation();
  if (e.code !== 'Escape') {
    buttonToCode[listeningButton] = e.code;
    try {
      localStorage.setItem(KEYMAP_STORAGE_KEY, JSON.stringify(buttonToCode));
    } catch {
      // 忽略存储异常
    }
    applyKeyMapToPlayer();
  }
  listeningButton = null;
  renderKeybindGrid();
}, true);

btnControls.addEventListener('click', () => {
  listeningButton = null;
  renderKeybindGrid();
  controlsModal.classList.add('open');
});

btnResetKeys.addEventListener('click', () => {
  buttonToCode = { ...DEFAULT_BUTTON_KEYS };
  try {
    localStorage.removeItem(KEYMAP_STORAGE_KEY);
  } catch {
    // 忽略存储异常
  }
  player.resetKeyMap(0);
  applyKeyMapToPlayer();
  listeningButton = null;
  renderKeybindGrid();
});

btnControlsClose.addEventListener('click', () => {
  listeningButton = null;
  controlsModal.classList.remove('open');
});

btnErrClose.addEventListener('click', () => {
  errModal.classList.remove('open');
});
