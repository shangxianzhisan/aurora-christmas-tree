import { ChristmasScene } from './scene.js';
import { GestureController } from './gestures.js';
import { MusicBox } from './audio.js';

// DOM Elements
const container = document.getElementById('canvas-container');
const loader = document.getElementById('loader');
const toastEl = document.getElementById('toast');

const cdDays = document.getElementById('cd-days');
const cdHours = document.getElementById('cd-hours');
const cdMins = document.getElementById('cd-mins');
const cdSecs = document.getElementById('cd-secs');

const blessingEl = document.getElementById('blessing-text');
const btnMusic = document.getElementById('btn-music');
const musicLabel = document.getElementById('music-label');
const btnUpload = document.getElementById('btn-upload');
const photoInput = document.getElementById('photo-input');
const btnFirework = document.getElementById('btn-firework');
const btnTheme = document.getElementById('btn-theme');
const btnCamera = document.getElementById('btn-camera');
const cameraLabel = document.getElementById('camera-label');
const btnFullscreen = document.getElementById('btn-fullscreen');
const sparkleCanvas = document.getElementById('sparkle-canvas');

const modeButtons = document.querySelectorAll('.mode-btn');
const focusNav = document.getElementById('focus-nav');
const focusCaption = document.getElementById('focus-caption');
const btnPrevPhoto = document.getElementById('btn-prev-photo');
const btnNextPhoto = document.getElementById('btn-next-photo');
const btnCloseFocus = document.getElementById('btn-close-focus');

const pipWidget = document.getElementById('pip-widget');
const pipPlaceholder = document.getElementById('pip-placeholder');
const webcamVideo = document.getElementById('webcam-video');
const handCanvas = document.getElementById('hand-canvas');
const gestureDot = document.getElementById('gesture-dot');
const gestureStatus = document.getElementById('gesture-status');

// Toast helper
let toastTimer = null;
function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2600);
}

// 1. Initialize 3D Aurora Christmas Scene
const christmasScene = new ChristmasScene(container, {
  onModeChange: (mode, caption) => {
    modeButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === mode);
    });
    if (mode === 'focus') {
      focusCaption.textContent = caption || '圣诞回忆';
      focusNav.classList.remove('hidden');
    } else {
      focusNav.classList.add('hidden');
    }
  },
});

// Fade out loader smoothly after first frame
requestAnimationFrame(() => {
  setTimeout(() => loader.classList.add('fade-out'), 350);
});

// 2. Live Countdown to Christmas (Dec 25)
function updateCountdown() {
  const now = new Date();
  let target = new Date(now.getFullYear(), 11, 25, 0, 0, 0);
  if (now > target) {
    target = new Date(now.getFullYear() + 1, 11, 25, 0, 0, 0);
  }
  const diff = Math.max(0, target - now);
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / (1000 * 60)) % 60);
  const secs = Math.floor((diff / 1000) % 60);

  cdDays.textContent = String(days).padStart(2, '0');
  cdHours.textContent = String(hours).padStart(2, '0');
  cdMins.textContent = String(mins).padStart(2, '0');
  cdSecs.textContent = String(secs).padStart(2, '0');
}
updateCountdown();
setInterval(updateCountdown, 1000);

// 3. Customizable Blessing Subtitle (also supports ?msg=xxx&title=xxx URL params)
const urlParams = new URLSearchParams(window.location.search);
if (urlParams.get('msg')) {
  blessingEl.textContent = urlParams.get('msg').slice(0, 60);
}
if (urlParams.get('title')) {
  const titleEl = document.querySelector('.main-title');
  if (titleEl) titleEl.textContent = urlParams.get('title').slice(0, 32);
}

blessingEl.addEventListener('click', () => {
  const next = prompt('输入你想送给 TA 的圣诞祝福语：', blessingEl.textContent);
  if (next && next.trim()) {
    blessingEl.textContent = next.trim();
    showToast('祝福语已更新 ✨');
  }
});

// 4. Mode Dock & Photo Focus Controls
modeButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    christmasScene.setMode(btn.dataset.mode);
  });
});

btnPrevPhoto.addEventListener('click', () => christmasScene.cyclePhoto(-1));
btnNextPhoto.addEventListener('click', () => christmasScene.cyclePhoto(1));
btnCloseFocus.addEventListener('click', () => christmasScene.setMode('scatter'));

// Touch swipe left/right in focus mode to flip photos on mobile
let touchStartX = 0;
let touchStartY = 0;
window.addEventListener('touchstart', (e) => {
  if (e.touches.length === 1) {
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }
}, { passive: true });

window.addEventListener('touchend', (e) => {
  if (christmasScene.mode !== 'focus' || e.changedTouches.length !== 1) return;
  const dx = e.changedTouches[0].clientX - touchStartX;
  const dy = e.changedTouches[0].clientY - touchStartY;
  if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
    christmasScene.cyclePhoto(dx < 0 ? 1 : -1);
  }
}, { passive: true });

window.addEventListener('keydown', (e) => {
  if (e.key === '1') christmasScene.setMode('tree');
  if (e.key === '2') christmasScene.setMode('scatter');
  if (e.key === '3') christmasScene.setMode('focus');
  if (e.key === ' ') {
    christmasScene.launchFirework();
  }
  if (e.key === 'Escape' && christmasScene.mode === 'focus') {
    christmasScene.setMode('scatter');
  }
  if (e.key === 'ArrowRight' && christmasScene.mode === 'focus') {
    christmasScene.cyclePhoto(1);
  }
  if (e.key === 'ArrowLeft' && christmasScene.mode === 'focus') {
    christmasScene.cyclePhoto(-1);
  }
});

// Fireworks & Theme Switcher Buttons
btnFirework?.addEventListener('click', () => {
  christmasScene.launchFirework();
  setTimeout(() => christmasScene.launchFirework(), 260);
  showToast('🎆 圣诞夜空烟花绽放 ✨');
});

btnTheme?.addEventListener('click', () => {
  const themeName = christmasScene.cycleTheme();
  showToast(`🎨 已切换主题：${themeName}`);
});

// Interactive Touch / Pointer Golden Stardust Trail
if (sparkleCanvas) {
  const sctx = sparkleCanvas.getContext('2d');
  const sparkles = [];
  const resizeSparkle = () => {
    sparkleCanvas.width = window.innerWidth;
    sparkleCanvas.height = window.innerHeight;
  };
  resizeSparkle();
  window.addEventListener('resize', resizeSparkle);

  const spawnSparkles = (x, y, count = 2) => {
    const colors = ['#ffe9a6', '#59f0c8', '#ff9ec7', '#ffffff'];
    for (let i = 0; i < count; i++) {
      sparkles.push({
        x: x + (Math.random() - 0.5) * 10,
        y: y + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 1.4,
        vy: -0.4 - Math.random() * 1.1,
        r: 1.5 + Math.random() * 2.4,
        alpha: 1,
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }
    if (sparkles.length > 90) sparkles.splice(0, sparkles.length - 90);
  };

  window.addEventListener('pointermove', (e) => {
    if (e.buttons > 0 || e.pointerType === 'touch') {
      spawnSparkles(e.clientX, e.clientY, 2);
    }
  }, { passive: true });

  const renderSparkles = () => {
    requestAnimationFrame(renderSparkles);
    if (sparkles.length === 0) {
      sctx.clearRect(0, 0, sparkleCanvas.width, sparkleCanvas.height);
      return;
    }
    sctx.clearRect(0, 0, sparkleCanvas.width, sparkleCanvas.height);
    for (let i = sparkles.length - 1; i >= 0; i--) {
      const p = sparkles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.alpha -= 0.028;
      if (p.alpha <= 0) {
        sparkles.splice(i, 1);
      } else {
        sctx.save();
        sctx.globalAlpha = p.alpha;
        sctx.fillStyle = p.color;
        sctx.shadowColor = p.color;
        sctx.shadowBlur = 8;
        sctx.beginPath();
        sctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        sctx.fill();
        sctx.restore();
      }
    }
  };
  renderSparkles();
}

// 5. Custom Photo Upload (File Picker & Drag-and-Drop)
btnUpload.addEventListener('click', () => photoInput.click());

photoInput.addEventListener('change', async (e) => {
  const count = await christmasScene.addCustomPhotos(e.target.files);
  if (count > 0) {
    showToast(`已将 ${count} 张照片挂上圣诞树相框 ✨`);
    christmasScene.setMode('focus');
  }
  photoInput.value = '';
});

window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', async (e) => {
  e.preventDefault();
  const files = Array.from(e.dataTransfer?.files || []).filter((f) =>
    f.type.startsWith('image/')
  );
  if (files.length > 0) {
    const count = await christmasScene.addCustomPhotos(files);
    showToast(`已导入 ${count} 张照片到相框 ✨`);
    christmasScene.setMode('focus');
  }
});

// 6. Web Audio Music Box
const musicBox = new MusicBox();
btnMusic.addEventListener('click', () => {
  const on = musicBox.toggle();
  btnMusic.classList.toggle('active', on);
  musicLabel.textContent = on ? '音乐开' : '音乐关';
  showToast(on ? '🎵 圣诞音乐盒已开启' : '音乐已暂停');
});

// 7. Fullscreen Toggle
btnFullscreen.addEventListener('click', () => {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.();
  } else {
    document.exitFullscreen?.();
  }
});

// 8. Hand Gesture Tracking Controller
const gestureController = new GestureController(webcamVideo, handCanvas, {
  getMode: () => christmasScene.mode,
  onStatus: (text, state) => {
    gestureStatus.textContent = text;
    gestureDot.className = 'status-dot';
    if (state === 'ready') gestureDot.classList.add('ready');
    if (state === 'active') gestureDot.classList.add('active');
  },
  onGesture: (gesture) => {
    if (gesture === 'fist') {
      christmasScene.setMode('tree');
      showToast('✊ 握拳：聚拢圣诞树');
    } else if (gesture === 'open_palm') {
      christmasScene.setMode('scatter');
      showToast('🖐️ 张开手掌：粒子星海爆散');
    } else if (gesture === 'pinch') {
      if (christmasScene.mode === 'focus') {
        christmasScene.cyclePhoto(1);
        showToast(`🤏 下一张：${christmasScene.getFocusedCaption()}`);
      } else {
        christmasScene.focusNearestPhoto();
        showToast(`🤏 抓取照片：${christmasScene.getFocusedCaption()}`);
      }
    } else if (gesture === 'next_photo') {
      christmasScene.cyclePhoto(1);
      showToast(`✨ 下一张：${christmasScene.getFocusedCaption()}`);
    } else if (gesture === 'prev_photo') {
      christmasScene.cyclePhoto(-1);
      showToast(`✨ 上一张：${christmasScene.getFocusedCaption()}`);
    }
  },
  onHandMove: (normX) => {
    christmasScene.setHandRotation(normX);
  },
});

async function toggleCamera() {
  if (gestureController.running) {
    gestureController.stop();
    btnCamera.classList.remove('active');
    cameraLabel.textContent = '手势识别';
    pipPlaceholder.classList.remove('hidden');
    pipWidget.classList.remove('mobile-visible');
    showToast('已关闭摄像头手势识别');
  } else {
    pipPlaceholder.classList.add('hidden');
    pipWidget.classList.add('mobile-visible');
    btnCamera.classList.add('active');
    cameraLabel.textContent = '加载中...';
    const result = await gestureController.start();
    if (result?.ok) {
      cameraLabel.textContent = '关闭手势';
      showToast('🖐️ 手势识别已启动：握拳聚树 / 张手爆散 / 捏合抓图');
    } else {
      btnCamera.classList.remove('active');
      cameraLabel.textContent = '手势识别';
      pipPlaceholder.classList.remove('hidden');
      pipWidget.classList.remove('mobile-visible');
      showToast(result?.reason || '未能开启摄像头，可直接触控或点底部按钮交互');
    }
  }
}

btnCamera.addEventListener('click', toggleCamera);
pipWidget.addEventListener('click', toggleCamera);
