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

    this.candidateGesture = null;
    this.candidateFrames = 0;
    this.activeGesture = null;
    this.lastPinchTime = 0;
  }

  async start() {
    if (this.running) return true;
    this._emitStatus('正在加载手势模型...', 'loading');

    try {
      // Request webcam first
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 320, height: 240, facingMode: 'user' },
        audio: false,
      });
      this.video.srcObject = this.stream;
      await this.video.play();

      // Lazy-load MediaPipe Tasks Vision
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
    this.activeGesture = null;
    this.candidateGesture = null;
    this.candidateFrames = 0;
    this._emitStatus('未开启摄像头', 'idle');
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
      const gesture = this._classifyGesture(lm);
      this._handleGesture(gesture, lm);
    } else {
      this.candidateGesture = null;
      this.candidateFrames = 0;
      this._emitStatus('未检测到手部', 'ready');
    }
  }

  _dist(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));
  }

  _classifyGesture(lm) {
    const wrist = lm[0];
    const middleMcp = lm[9];
    const palmSize = Math.max(this._dist(wrist, middleMcp), 0.05);

    const pinchRatio = this._dist(lm[4], lm[8]) / palmSize;

    const fingerTips = [8, 12, 16, 20];
    const fingerPips = [6, 10, 14, 18];
    let extendedCount = 0;
    let avgTipRatio = 0;

    for (let i = 0; i < 4; i++) {
      const tipD = this._dist(wrist, lm[fingerTips[i]]);
      const pipD = this._dist(wrist, lm[fingerPips[i]]);
      avgTipRatio += tipD / palmSize;
      if (tipD > pipD * 1.08) extendedCount++;
    }
    avgTipRatio /= 4;

    // 1. Pinch (thumb + index touching while at least one other finger is relaxed/open)
    if (pinchRatio < 0.42 && extendedCount >= 1) {
      return 'pinch';
    }
    // 2. Fist (all 4 fingers curled close to palm)
    if (extendedCount === 0 || avgTipRatio < 1.18) {
      return 'fist';
    }
    // 3. Open Palm (4 fingers extended)
    if (extendedCount >= 3 && avgTipRatio > 1.55) {
      return 'open_palm';
    }
    return 'neutral';
  }

  _handleGesture(gesture, lm) {
    // Smooth horizontal hand movement rotates the 3D scene in open palm mode
    if (gesture === 'open_palm' && this.callbacks.onHandMove) {
      const normX = (0.5 - lm[9].x) * 2.0; // Mirrored feel
      if (Math.abs(normX) > 0.14) {
        this.callbacks.onHandMove(normX);
      }
    }

    if (gesture === this.candidateGesture) {
      this.candidateFrames++;
    } else {
      this.candidateGesture = gesture;
      this.candidateFrames = 1;
    }

    // Require 5 stable frames before switching mode
    if (this.candidateFrames < 5) return;

    const labels = {
      fist: '✊ 握拳 · 聚拢圣诞树',
      open_palm: '🖐️ 张开手掌 · 星海爆散',
      pinch: '🤏 捏合 · 聚焦放大照片',
      neutral: '✋ 检测到手部',
    };
    this._emitStatus(labels[gesture] || '✋ 检测到手部', gesture === 'neutral' ? 'ready' : 'active');

    if (gesture === 'pinch') {
      const now = performance.now();
      if (this.activeGesture !== 'pinch' && now - this.lastPinchTime > 1200) {
        this.lastPinchTime = now;
        this.activeGesture = 'pinch';
        if (this.callbacks.onGesture) this.callbacks.onGesture('pinch');
      }
      return;
    }

    if (gesture !== 'neutral' && gesture !== this.activeGesture) {
      this.activeGesture = gesture;
      if (this.callbacks.onGesture) this.callbacks.onGesture(gesture);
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
