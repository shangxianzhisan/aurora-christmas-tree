// Hand Gesture Controller using MediaPipe Tasks Vision (lazy-loaded on demand)

const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

export class GestureController {
  constructor(videoEl, canvasEl, callbacks = {}) {
    this.video = videoEl;
    this.canvas = canvasEl;
    this.ctx = canvasEl.getContext('2d');
    this.callbacks = callbacks;

    this.running = false;
    this.stream = null;
    this.handLandmarker = null;
    this.lastVideoTime = -1;
    this.rafId = null;

    // Mode stability state
    this.candidateGesture = null;
    this.candidateFrames = 0;
    this.activeModeGesture = null; // 'fist' | 'open_palm' | null

    // Edge-triggered pinch state (allows pinch -> release -> pinch to cycle photos!)
    this.pinchArmed = true;
    this.pinchFrames = 0;
    this.releaseFrames = 0;
    this.lastPinchTime = 0;

    // Victory / Peace sign (✌️) next-photo trigger
    this.peaceFrames = 0;
    this.lastPeaceTime = 0;

    // Horizontal swipe history for flipping photos in focus mode
    this.motionHistory = [];
    this.lastSwipeTime = 0;
  }

  async start() {
    if (this.running) return true;
    this._emitStatus('正在加载手势模型...', 'loading');

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 320, height: 240, facingMode: 'user' },
        audio: false,
      });
      this.video.srcObject = this.stream;
      await this.video.play();

      if (!this.handLandmarker) {
        const vision = await import(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.17/+esm'
        );
        const fileset = await vision.FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.17/wasm'
        );
        this.handLandmarker = await vision.HandLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numHands: 1,
          minHandDetectionConfidence: 0.55,
          minHandPresenceConfidence: 0.55,
          minTrackingConfidence: 0.5,
        });
      }

      this.running = true;
      this.video.classList.add('active');
      this._emitStatus('手势已就绪 · 请伸手', 'ready');
      this._loop();
      return true;
    } catch (err) {
      console.error('Gesture start failed:', err);
      this.stop();
      const msg =
        err.name === 'NotAllowedError'
          ? '未授予摄像头权限'
          : '摄像头或模型加载失败';
      this._emitStatus(msg, 'error');
      return false;
    }
  }

  stop() {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    this.video.srcObject = null;
    this.video.classList.remove('active');
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this._resetTrackingState();
    this._emitStatus('未开启摄像头', 'idle');
  }

  _resetTrackingState() {
    this.candidateGesture = null;
    this.candidateFrames = 0;
    this.activeModeGesture = null;
    this.pinchArmed = true;
    this.pinchFrames = 0;
    this.releaseFrames = 0;
    this.peaceFrames = 0;
    this.motionHistory = [];
  }

  _emitStatus(text, state) {
    if (this.callbacks.onStatus) {
      this.callbacks.onStatus(text, state);
    }
  }

  _loop() {
    if (!this.running) return;
    this.rafId = requestAnimationFrame(() => this._loop());

    if (this.video.readyState < 2 || !this.handLandmarker) return;
    if (this.video.currentTime === this.lastVideoTime) return;
    this.lastVideoTime = this.video.currentTime;

    const results = this.handLandmarker.detectForVideo(this.video, performance.now());
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    if (results.landmarks && results.landmarks.length > 0) {
      const lm = results.landmarks[0];
      this._drawLandmarks(lm);
      this._processHand(lm);
    } else {
      this.candidateGesture = null;
      this.candidateFrames = 0;
      this.pinchArmed = true;
      this.pinchFrames = 0;
      this.peaceFrames = 0;
      this.motionHistory = [];
      this._emitStatus('未检测到手部', 'ready');
    }
  }

  _dist(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));
  }

  _processHand(lm) {
    const now = performance.now();
    const isFocusMode = this.callbacks.getMode ? this.callbacks.getMode() === 'focus' : false;

    const wrist = lm[0];
    const middleMcp = lm[9];
    const palmSize = Math.max(this._dist(wrist, middleMcp), 0.05);
    const pinchRatio = this._dist(lm[4], lm[8]) / palmSize;

    const fingerTips = [8, 12, 16, 20];
    const fingerPips = [6, 10, 14, 18];
    const extended = [false, false, false, false];
    let extendedCount = 0;
    let avgTipRatio = 0;

    for (let i = 0; i < 4; i++) {
      const tipD = this._dist(wrist, lm[fingerTips[i]]);
      const pipD = this._dist(wrist, lm[fingerPips[i]]);
      avgTipRatio += tipD / palmSize;
      if (tipD > pipD * 1.08) {
        extended[i] = true;
        extendedCount++;
      }
    }
    avgTipRatio /= 4;

    const isFist = extendedCount === 0 || avgTipRatio < 1.16;
    const isPeace = extended[0] && extended[1] && !extended[2] && !extended[3] && pinchRatio > 0.48;
    const isOpenPalm = extendedCount === 4 && avgTipRatio > 1.62 && pinchRatio > 0.56;

    // 1. Edge-triggered Pinch (🤏 pinch -> release -> pinch cycles through all photos!)
    if (!isFist && pinchRatio < 0.44 && extendedCount >= 1) {
      this.pinchFrames++;
      this.releaseFrames = 0;
      if (this.pinchFrames >= 3 && this.pinchArmed && now - this.lastPinchTime > 700) {
        this.pinchArmed = false;
        this.lastPinchTime = now;
        this.activeModeGesture = null;
        this._emitStatus('🤏 捏合 · 切换/聚焦照片', 'active');
        if (this.callbacks.onGesture) this.callbacks.onGesture('pinch');
        return;
      }
      if (!this.pinchArmed) {
        this._emitStatus('🤏 松开再捏可切下一张', 'active');
      }
      return;
    } else if (pinchRatio > 0.54) {
      this.pinchFrames = 0;
      this.releaseFrames++;
      if (this.releaseFrames >= 3) {
        this.pinchArmed = true;
      }
    }

    // 2. Victory / Peace Sign (✌️) -> Next photo
    if (isPeace) {
      this.peaceFrames++;
      if (this.peaceFrames >= 5 && now - this.lastPeaceTime > 900) {
        this.lastPeaceTime = now;
        this.peaceFrames = 0;
        this.activeModeGesture = null;
        this._emitStatus('✌️ 比耶 · 下一张照片', 'active');
        if (this.callbacks.onGesture) this.callbacks.onGesture('next_photo');
      }
      return;
    } else {
      this.peaceFrames = 0;
    }

    // 3. Horizontal Swipe Detection in Focus Mode (👋 swipe left/right to flip photos)
    const mirrorX = 1.0 - lm[9].x; // 0 = left, 1 = right on mirrored screen
    this.motionHistory.push({ x: mirrorX, t: now });
    while (this.motionHistory.length > 0 && now - this.motionHistory[0].t > 280) {
      this.motionHistory.shift();
    }

    if (isFocusMode && !isFist && this.motionHistory.length >= 4 && now - this.lastSwipeTime > 650) {
      const first = this.motionHistory[0];
      const dx = mirrorX - first.x;
      if (Math.abs(dx) > 0.20) {
        this.lastSwipeTime = now;
        this.motionHistory = [];
        this.candidateFrames = 0;
        if (dx > 0) {
          this._emitStatus('👉 挥手 · 下一张照片', 'active');
          if (this.callbacks.onGesture) this.callbacks.onGesture('next_photo');
        } else {
          this._emitStatus('👈 挥手 · 上一张照片', 'active');
          if (this.callbacks.onGesture) this.callbacks.onGesture('prev_photo');
        }
        return;
      }
    }

    // 4. Fist (✊) and Open Palm (🖐️) Mode Transitions
    let modeGesture = 'neutral';
    if (isFist) {
      modeGesture = 'fist';
    } else if (isOpenPalm) {
      modeGesture = 'open_palm';
    }

    // Smooth horizontal rotation when open palm in non-focus mode
    if (modeGesture === 'open_palm' && !isFocusMode && this.callbacks.onHandMove) {
      const normX = (0.5 - lm[9].x) * 2.0;
      if (Math.abs(normX) > 0.14) {
        this.callbacks.onHandMove(normX);
      }
    }

    if (modeGesture === this.candidateGesture) {
      this.candidateFrames++;
    } else {
      this.candidateGesture = modeGesture;
      this.candidateFrames = 1;
    }

    // In focus mode, require a deliberate 12-frame (~0.4s) open palm hold before exiting photo view
    // so relaxing fingers after a pinch won't accidentally exit focus mode!
    const requiredFrames = isFocusMode && modeGesture === 'open_palm' ? 12 : 5;
    if (this.candidateFrames < requiredFrames) return;

    if (modeGesture === 'fist') {
      this._emitStatus('✊ 握拳 · 聚拢圣诞树', 'active');
      if (this.activeModeGesture !== 'fist') {
        this.activeModeGesture = 'fist';
        if (this.callbacks.onGesture) this.callbacks.onGesture('fist');
      }
    } else if (modeGesture === 'open_palm') {
      this._emitStatus('🖐️ 张开手掌 · 星海爆散', 'active');
      if (this.activeModeGesture !== 'open_palm' || isFocusMode) {
        this.activeModeGesture = 'open_palm';
        if (this.callbacks.onGesture) this.callbacks.onGesture('open_palm');
      }
    } else {
      this._emitStatus(isFocusMode ? '👋 挥手/再捏合切图' : '✋ 检测到手部', 'ready');
    }
  }

  _drawLandmarks(lm) {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const ctx = this.ctx;

    ctx.strokeStyle = 'rgba(89, 240, 200, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const [a, b] of HAND_CONNECTIONS) {
      ctx.moveTo(lm[a].x * w, lm[a].y * h);
      ctx.lineTo(lm[b].x * w, lm[b].y * h);
    }
    ctx.stroke();

    for (let i = 0; i < lm.length; i++) {
      const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
      ctx.fillStyle = isTip ? '#ffdf85' : '#59f0c8';
      ctx.beginPath();
      ctx.arc(lm[i].x * w, lm[i].y * h, isTip ? 3.4 : 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
