import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

// Default embedded photos for the Polaroid frames around the Christmas tree
const DEFAULT_MEMORIES = [
  { title: '冬日暖阳', subtitle: 'Warm Winter', image: './photos/photo1.jpg', palette: ['#0b2545', '#1fd1a5', '#ffd88a'] },
  { title: '温柔瞬间', subtitle: 'Sweet Moment', image: './photos/photo2.jpg', palette: ['#2b1d2e', '#d97b54', '#ffe5b4'] },
  { title: '可爱小猫', subtitle: 'Cute Kitty', image: './photos/photo3.jpg', palette: ['#101d3b', '#4fa8ff', '#ffdf7e'] },
  { title: '晴空微风', subtitle: 'Clear Breeze', image: './photos/photo4.jpg', palette: ['#132436', '#33807b', '#ffba52'] },
  { title: '软萌小熊', subtitle: 'Cozy Bear', image: './photos/photo5.jpg', palette: ['#2c1320', '#d1495b', '#ffd166'] },
  { title: '圣诞快乐', subtitle: 'Merry Christmas', image: './photos/photo6.jpg', palette: ['#10263b', '#36b5b0', '#ffdf85'] },
];

export class ChristmasScene {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    this.isMobile =
      /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      window.innerWidth < 768;

    this.mode = 'tree'; // 'tree' | 'scatter' | 'focus' | 'heart'
    this.morphValue = 0; // 0 = tree, 1 = scatter
    this.targetMorph = 0;
    this.heartValue = 0; // 0 = normal, 1 = 3D beating heart
    this.targetHeart = 0;
    this.focusedIndex = 0;

    this.themeIndex = 0;
    this.themes = [
      {
        key: 'aurora',
        name: '极光翠绿',
        aurora1: new THREE.Color('#24f7b4'),
        aurora2: new THREE.Color('#18c6f0'),
        aurora3: new THREE.Color('#9e5cff'),
        tint: new THREE.Color('#ffffff'),
        ring: new THREE.Color('#ffd675'),
      },
      {
        key: 'sakura',
        name: '樱粉浪漫',
        aurora1: new THREE.Color('#ff7eb6'),
        aurora2: new THREE.Color('#ffb3d9'),
        aurora3: new THREE.Color('#9d6bff'),
        tint: new THREE.Color('#ffbfd8'),
        ring: new THREE.Color('#ff9ec7'),
      },
      {
        key: 'frozen',
        name: '冰雪幻蓝',
        aurora1: new THREE.Color('#5ce1ff'),
        aurora2: new THREE.Color('#8bb8ff'),
        aurora3: new THREE.Color('#d0e8ff'),
        tint: new THREE.Color('#b8e6ff'),
        ring: new THREE.Color('#7ee8ff'),
      },
    ];

    this.handYawVelocity = 0;
    this.handTargetAzimuth = null;

    this.clock = new THREE.Clock();
    this.elapsed = 0;
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.pointerDownPos = { x: 0, y: 0 };

    this.polaroids = [];
    this.giftData = [];
    this.baubleData = [];
    this.shootingStars = [];
    this.fireworks = [];
    this.shockwaves = [];
    this.customPhotoCount = 0;

    this._initRenderer();
    this._initCameraAndControls();
    this._initLights();
    this._initSkyAndAurora();
    this._initShootingStars();
    this._initMountainsAndGround();
    this._initTreeParticles();
    this._initSpiralGarland();
    this._initFloatingStardust();
    this._initBaubles();
    this._initStarTopper();
    this._initGiftBoxes();
    this._initPolaroids();
    this._initSnow();
    this._initEvents();

    this._animate();
  }

  _initRenderer() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#040914');
    this.scene.fog = new THREE.FogExp2('#061124', 0.0115);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isMobile,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.isMobile ? 1.5 : 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.container.appendChild(this.renderer.domElement);

    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, new THREE.PerspectiveCamera());
    const bloomScale = this.isMobile ? 0.5 : 1;
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth * bloomScale, window.innerHeight * bloomScale),
      0.42, // strength
      0.48, // radius
      0.58  // threshold
    );
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
  }

  _initCameraAndControls() {
    const isPortrait = window.innerHeight > window.innerWidth;
    this.camera = new THREE.PerspectiveCamera(
      isPortrait ? 52 : 46,
      window.innerWidth / window.innerHeight,
      0.1,
      260
    );
    this.camera.position.set(0, isPortrait ? 7.2 : 7.6, isPortrait ? 28.5 : 21.5);
    this.renderPass.camera = this.camera;

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.target.set(0, 5.8, 0);
    this.controls.minDistance = 8.5;
    this.controls.maxDistance = 42;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.minPolarAngle = Math.PI * 0.16;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.42;
  }

  _initLights() {
    const ambient = new THREE.AmbientLight('#8fb8de', 0.72);
    this.scene.add(ambient);

    const auroraLight = new THREE.DirectionalLight('#54f0c8', 0.85);
    auroraLight.position.set(-14, 24, -18);
    this.scene.add(auroraLight);

    const starPoint = new THREE.PointLight('#ffd882', 3.4, 28, 1.4);
    starPoint.position.set(0, 12.8, 0);
    this.scene.add(starPoint);
    this.starLight = starPoint;

    const coreWarm = new THREE.PointLight('#ffbd69', 2.4, 22, 1.5);
    coreWarm.position.set(0, 4.5, 0);
    this.scene.add(coreWarm);
  }

  _initSkyAndAurora() {
    // 1. Twinkling Starfield Dome
    const starCount = 1900;
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    const sizes = new Float32Array(starCount);
    const phases = new Float32Array(starCount);

    const starPalette = [
      new THREE.Color('#ffffff'),
      new THREE.Color('#cfe8ff'),
      new THREE.Color('#ffe9b8'),
      new THREE.Color('#9ffae6'),
    ];

    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.08 + Math.random() * 0.92);
      const r = 75 + Math.random() * 55;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi) + 4;
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const c = starPalette[Math.floor(Math.random() * starPalette.length)];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;

      sizes[i] = 1.2 + Math.random() * 2.6;
      phases[i] = Math.random() * Math.PI * 2;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    starGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    this.starFieldMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      },
      vertexShader: `
        attribute float aSize;
        attribute float aPhase;
        varying vec3 vColor;
        varying float vAlpha;
        uniform float uTime;
        uniform float uPixelRatio;
        void main() {
          vColor = color;
          vAlpha = 0.45 + 0.55 * sin(uTime * 1.6 + aPhase);
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * uPixelRatio * (180.0 / -mvPosition.z);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float strength = pow(1.0 - d * 2.0, 2.2);
          gl_FragColor = vec4(vColor, strength * vAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
    });

    const stars = new THREE.Points(starGeo, this.starFieldMat);
    this.scene.add(stars);

    // 2. Crescent Moon (upper right sky, cutout done on separate temp canvas so halo stays clean)
    const moonCanvas = document.createElement('canvas');
    moonCanvas.width = 256;
    moonCanvas.height = 256;
    const mctx = moonCanvas.getContext('2d');
    const halo = mctx.createRadialGradient(128, 128, 16, 128, 128, 118);
    halo.addColorStop(0, 'rgba(210, 236, 255, 0.36)');
    halo.addColorStop(0.45, 'rgba(120, 195, 255, 0.12)');
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    mctx.fillStyle = halo;
    mctx.fillRect(0, 0, 256, 256);

    const discCanvas = document.createElement('canvas');
    discCanvas.width = 256;
    discCanvas.height = 256;
    const dctx = discCanvas.getContext('2d');
    dctx.beginPath();
    dctx.arc(128, 128, 34, 0, Math.PI * 2);
    dctx.fillStyle = '#eef7ff';
    dctx.fill();
    dctx.globalCompositeOperation = 'destination-out';
    dctx.beginPath();
    dctx.arc(143, 118, 30, 0, Math.PI * 2);
    dctx.fill();
    mctx.drawImage(discCanvas, 0, 0);

    const moonTex = new THREE.CanvasTexture(moonCanvas);
    const moonSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: moonTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    moonSprite.position.set(28, 25, -52);
    moonSprite.scale.set(11, 11, 1);
    this.scene.add(moonSprite);

    // 3. Flowing Volumetric Aurora Borealis Ribbons
    this.auroraUniforms = {
      uTime: { value: 0 },
      uCol1: { value: this.themes[0].aurora1.clone() },
      uCol2: { value: this.themes[0].aurora2.clone() },
      uCol3: { value: this.themes[0].aurora3.clone() },
    };

    const auroraShader = new THREE.ShaderMaterial({
      uniforms: this.auroraUniforms,
      vertexShader: `
        varying vec2 vUv;
        uniform float uTime;
        void main() {
          vUv = uv;
          vec3 pos = position;
          float wave1 = sin(pos.x * 0.08 + uTime * 0.35) * 2.6;
          float wave2 = cos(pos.x * 0.14 - uTime * 0.25) * 1.4;
          pos.z += wave1 + wave2;
          pos.y += sin(pos.x * 0.06 + uTime * 0.22) * 1.6 * uv.y;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform float uTime;
        uniform vec3 uCol1;
        uniform vec3 uCol2;
        uniform vec3 uCol3;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float noise2d(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise2d(p);
            p = p * 2.04 + vec2(0.17, -0.11);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          float x = vUv.x;
          float y = vUv.y;

          // Silky organic curtain folds
          float curtain = fbm(vec2(x * 7.5 + uTime * 0.09, y * 1.6 - uTime * 0.04));
          float fineRays =
            0.5 * sin(x * 42.0 + curtain * 5.0 + uTime * 0.55) +
            0.5 * noise2d(vec2(x * 28.0 - uTime * 0.25, y * 2.2));
          float shimmer = smoothstep(0.15, 0.92, curtain * 0.72 + fineRays * 0.45);

          // Soft undulating bottom curtain edge
          float bottomEdge = 0.08 + 0.14 * sin(x * 9.0 + uTime * 0.35) * 0.5 + 0.06 * curtain;
          float vertFade = smoothstep(bottomEdge, bottomEdge + 0.20, y) * pow(1.0 - y, 1.45);
          float horizFade = smoothstep(0.0, 0.15, x) * smoothstep(1.0, 0.85, x);

          vec3 col = mix(uCol1, uCol2, smoothstep(0.18, 0.56, y));
          col = mix(col, uCol3, smoothstep(0.50, 0.92, y));

          // Luminous lower rim
          float rim = exp(-pow((y - (bottomEdge + 0.13)) * 9.5, 2.0)) * 0.85;
          col += uCol1 * 1.05 * rim;

          float alpha = (0.24 + 0.76 * shimmer) * vertFade * horizFade * 0.72;
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });

    const createAuroraRibbon = (width, height, curveRadius, yBase, zOffset, rotY) => {
      const geo = new THREE.PlaneGeometry(width, height, 96, 16);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i);
        const py = pos.getY(i);
        const t = px / (width * 0.5);
        const zCurve = Math.sin(t * Math.PI * 1.15) * 9.0 + (t * t) * curveRadius;
        const yArc = Math.sin((t + 0.4) * Math.PI * 0.9) * 3.2;
        pos.setZ(i, zCurve);
        pos.setY(i, py + yArc);
      }
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, auroraShader);
      mesh.position.set(0, yBase, zOffset);
      mesh.rotation.y = rotY;
      this.scene.add(mesh);
      return mesh;
    };

    createAuroraRibbon(112, 18, 12, 20, -48, 0.08);
    createAuroraRibbon(98, 14, -10, 24, -38, -0.35);
    createAuroraRibbon(115, 16, 14, 19, 44, Math.PI + 0.12);
  }

  _initShootingStars() {
    // Occasional graceful shooting stars streaking across the winter night sky
    const trailGeo = new THREE.BufferGeometry();
    const positions = new Float32Array([0, 0, 0, -4.8, 1.6, 0]);
    const colors = new Float32Array([1, 0.98, 0.88, 0.2, 0.75, 1.0]);
    trailGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    trailGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    for (let i = 0; i < 3; i++) {
      const mat = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
      });
      const line = new THREE.Line(trailGeo.clone(), mat);
      this.scene.add(line);
      this.shootingStars.push({
        line,
        mat,
        active: false,
        cooldown: 2.0 + i * 3.8 + Math.random() * 3.0,
        life: 0,
        duration: 1.1,
        startPos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
      });
    }
  }

  _initMountainsAndGround() {
    // 1. Stylized Snow-Capped Mountain Ring
    const mountainGroup = new THREE.Group();
    const peakCount = 34;
    const baseRadius = 56;

    for (let i = 0; i < peakCount; i++) {
      const angle = (i / peakCount) * Math.PI * 2;
      const h = 10 + Math.sin(i * 2.7) * 4.2 + Math.random() * 6.5;
      const r = 6.5 + Math.random() * 5.2;
      const coneGeo = new THREE.ConeGeometry(r, h, 5);

      // Vertex colors: deep arctic slate at base, cool snow cap on top
      const posAttr = coneGeo.attributes.position;
      const vColors = new Float32Array(posAttr.count * 3);
      const colBase = new THREE.Color('#0c213a');
      const colMid = new THREE.Color('#1d4466');
      const colSnow = new THREE.Color('#8ec3df');

      for (let v = 0; v < posAttr.count; v++) {
        const ny = (posAttr.getY(v) + h * 0.5) / h;
        const c = new THREE.Color();
        if (ny < 0.58) {
          c.lerpColors(colBase, colMid, ny / 0.58);
        } else {
          c.lerpColors(colMid, colSnow, (ny - 0.58) / 0.42);
        }
        vColors[v * 3] = c.r;
        vColors[v * 3 + 1] = c.g;
        vColors[v * 3 + 2] = c.b;
      }
      coneGeo.setAttribute('color', new THREE.BufferAttribute(vColors, 3));

      const mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.88,
        metalness: 0.08,
        flatShading: true,
      });
      const peak = new THREE.Mesh(coneGeo, mat);
      const dist = baseRadius + (Math.random() - 0.5) * 10;
      peak.position.set(Math.cos(angle) * dist, h * 0.45 - 0.5, Math.sin(angle) * dist);
      peak.rotation.y = Math.random() * Math.PI;
      mountainGroup.add(peak);
    }
    this.scene.add(mountainGroup);

    // 2. Foothill Pine Silhouettes (InstancedMesh for high FPS)
    const pineCount = 130;
    const pineGeo = new THREE.ConeGeometry(0.95, 3.6, 5);
    const pineMat = new THREE.MeshBasicMaterial({ color: '#091b2e' });
    const pines = new THREE.InstancedMesh(pineGeo, pineMat, pineCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < pineCount; i++) {
      const a = (i / pineCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.06;
      const d = 38 + Math.random() * 14;
      const s = 0.7 + Math.random() * 1.15;
      dummy.position.set(Math.cos(a) * d, s * 1.5 - 0.2, Math.sin(a) * d);
      dummy.scale.set(s, s, s);
      dummy.rotation.y = Math.random() * Math.PI;
      dummy.updateMatrix();
      pines.setMatrixAt(i, dummy.matrix);
    }
    this.scene.add(pines);

    // 3. Frozen Lake / Snow Ground Plane with Custom Glow Shader
    const groundGeo = new THREE.CircleGeometry(72, 72);
    groundGeo.rotateX(-Math.PI / 2);

    this.groundMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: 0 },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        varying vec3 vWorldPos;
        uniform float uTime;
        uniform float uMorph;
        void main() {
          float dist = length(vWorldPos.xz);

          // Deep frozen ice-blue base
          vec3 iceDark = vec3(0.03, 0.09, 0.18);
          vec3 iceMid  = vec3(0.07, 0.19, 0.30);
          vec3 col = mix(iceMid, iceDark, smoothstep(4.0, 48.0, dist));

          // Subtle aurora reflection ripples across the ice
          float auroraRefl = sin(vWorldPos.x * 0.16 + uTime * 0.45) * cos(vWorldPos.z * 0.12 - uTime * 0.3);
          col += vec3(0.05, 0.24, 0.22) * smoothstep(0.1, 0.9, auroraRefl) * 0.35 * smoothstep(55.0, 10.0, dist);

          // Warm golden glow right beneath the Christmas tree
          float warmGlow = exp(-dist * dist * 0.025) * (1.0 - uMorph * 0.65);
          col += vec3(0.68, 0.48, 0.20) * warmGlow * 0.34;

          // Delicate glowing golden ring around the gifts
          float ring = exp(-pow((dist - 5.25) * 4.8, 2.0)) * (1.0 - uMorph);
          col += vec3(1.0, 0.84, 0.46) * ring * 0.44;

          float edgeFade = smoothstep(70.0, 38.0, dist);
          gl_FragColor = vec4(col, edgeFade * 0.95);
        }
      `,
      transparent: true,
      depthWrite: true,
    });

    const ground = new THREE.Mesh(groundGeo, this.groundMat);
    ground.position.y = -0.15;
    this.scene.add(ground);
  }

  _sampleHeartPoint(scale = 0.32, yCenter = 6.9) {
    // Parametric 3D volumetric heart surface + inner fill
    const t = Math.random() * Math.PI * 2;
    const fill = Math.pow(Math.random(), 0.35);
    const hx = 16 * Math.pow(Math.sin(t), 3);
    const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    const depthEnvelope = Math.sqrt(Math.max(0.05, 1.0 - fill * fill * 0.55));
    const hz = (Math.random() - 0.5) * 11.5 * depthEnvelope;
    return [hx * scale * fill, yCenter + hy * scale * fill, hz * scale];
  }

  _initTreeParticles() {
    const count = this.isMobile ? 4200 : 7200;
    const treePositions = new Float32Array(count * 3);
    const scatterPositions = new Float32Array(count * 3);
    const heartPositions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);

    const colPine1 = new THREE.Color('#208c57');
    const colPine2 = new THREE.Color('#47d68d');
    const colGold = new THREE.Color('#ffdf85');
    const colWarmWhite = new THREE.Color('#fff4d6');
    const colRed = new THREE.Color('#ff4d5e');
    const colCyan = new THREE.Color('#6bf5e8');

    const treeHeight = 12.2;
    const baseRadius = 4.65;

    for (let i = 0; i < count; i++) {
      // Slightly denser near bottom & surface of cone
      const u = Math.pow(Math.random(), 0.72);
      const y = 0.6 + (1.0 - u) * treeHeight;
      const heightRatio = (y - 0.6) / treeHeight;

      // Lush tiered evergreen bough silhouette with gentle drooping branch tips
      const tierPhase = (heightRatio * 8.5) % 1.0;
      const tierWave = 0.86 + 0.24 * Math.pow(1.0 - tierPhase, 0.75);
      const maxR = baseRadius * Math.pow(1.0 - heightRatio, 0.90) * tierWave;

      // Concentrate particles near outer shell + warm inner glowing core
      const radialShell = 0.28 + 0.72 * Math.pow(Math.random(), 0.36);
      const r = maxR * radialShell;
      const angle = Math.random() * Math.PI * 2;
      const boughDroop = -0.26 * Math.pow(radialShell, 2.0) * (1.0 - heightRatio * 0.65);

      treePositions[i * 3] = Math.cos(angle) * r;
      treePositions[i * 3 + 1] = y + boughDroop;
      treePositions[i * 3 + 2] = Math.sin(angle) * r;

      // Scatter galaxy target position
      const sTheta = Math.random() * Math.PI * 2;
      const sPhi = Math.acos(2 * Math.random() - 1);
      const sR = 5.5 + Math.pow(Math.random(), 0.75) * 19.0;
      scatterPositions[i * 3] = sR * Math.sin(sPhi) * Math.cos(sTheta);
      scatterPositions[i * 3 + 1] = 6.5 + sR * Math.cos(sPhi) * 0.58;
      scatterPositions[i * 3 + 2] = sR * Math.sin(sPhi) * Math.sin(sTheta);

      // 3D Beating Heart target position
      const [hpx, hpy, hpz] = this._sampleHeartPoint(0.32, 7.0);
      heartPositions[i * 3] = hpx;
      heartPositions[i * 3 + 1] = hpy;
      heartPositions[i * 3 + 2] = hpz;

      // Assign festive colors
      const pick = Math.random();
      let c;
      if (pick < 0.42) {
        c = colPine1.clone().lerp(colPine2, Math.random());
        sizes[i] = 1.6 + Math.random() * 2.1;
      } else if (pick < 0.72) {
        c = colGold.clone().lerp(colWarmWhite, Math.random() * 0.6);
        sizes[i] = 1.9 + Math.random() * 2.6;
      } else if (pick < 0.86) {
        c = colWarmWhite;
        sizes[i] = 1.5 + Math.random() * 2.0;
      } else if (pick < 0.95) {
        c = colRed;
        sizes[i] = 2.2 + Math.random() * 2.2;
      } else {
        c = colCyan;
        sizes[i] = 1.8 + Math.random() * 2.0;
      }

      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
      phases[i] = Math.random() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(treePositions, 3));
    geo.setAttribute('aScatter', new THREE.BufferAttribute(scatterPositions, 3));
    geo.setAttribute('aHeart', new THREE.BufferAttribute(heartPositions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    this.treeParticleMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: 0 },
        uHeart: { value: 0 },
        uTint: { value: this.themes[0].tint.clone() },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      },
      vertexShader: `
        attribute vec3 aScatter;
        attribute vec3 aHeart;
        attribute float aSize;
        attribute float aPhase;
        varying vec3 vColor;
        varying float vTwinkle;
        varying float vHeart;
        uniform float uTime;
        uniform float uMorph;
        uniform float uHeart;
        uniform vec3 uTint;
        uniform float uPixelRatio;

        void main() {
          vHeart = uHeart;
          vec3 heartCol = mix(vec3(1.0, 0.24, 0.48), vec3(1.0, 0.78, 0.88), fract(aPhase * 1.7));
          vColor = mix(color * uTint, heartCol, uHeart * 0.88);

          float t = smoothstep(0.0, 1.0, uMorph);
          float h = smoothstep(0.0, 1.0, uHeart);

          // Swirl rotation during explosion/assembly transition
          float swirlAngle = t * (1.8 + 0.6 * sin(aPhase)) + uTime * (0.12 * t);
          vec3 baseMixed = mix(position, aScatter, t);

          float cs = cos(swirlAngle * t);
          float sn = sin(swirlAngle * t);
          vec3 swirled = vec3(
            baseMixed.x * cs - baseMixed.z * sn,
            baseMixed.y + sin(uTime * 1.4 + aPhase) * (0.04 + 0.25 * t),
            baseMixed.x * sn + baseMixed.z * cs
          );

          // Rhythmic gentle heartbeat pulse when in Heart mode
          float beat = 1.0 + h * (0.065 * pow(max(0.0, sin(uTime * 3.6)), 4.0) + 0.025 * sin(uTime * 3.6));
          vec3 heartCenter = vec3(0.0, 7.0, 0.0);
          vec3 pulsedHeart = heartCenter + (aHeart - heartCenter) * beat;

          vec3 pos = mix(swirled, pulsedHeart, h);

          // Traveling wave sparkle racing up the tree
          float wavePulse = 0.22 * exp(-pow(fract(pos.y * 0.085 - uTime * 0.35) - 0.5, 2.0) * 45.0);
          vTwinkle = 0.68 + 0.32 * sin(uTime * 3.1 + aPhase * 3.0) + wavePulse;

          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          gl_PointSize = aSize * uPixelRatio * (1.0 + 0.24 * t + 0.16 * h) * (68.0 / -mvPosition.z);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vTwinkle;
        varying float vHeart;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float core = exp(-d * d * 26.0);
          float glow = pow(1.0 - d * 2.0, 2.2);
          vec3 finalCol = vColor * (0.78 + 0.48 * core);
          gl_FragColor = vec4(finalCol, (glow * 0.36 + core * 0.30) * vTwinkle);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
    });

    this.treePoints = new THREE.Points(geo, this.treeParticleMat);
    this.scene.add(this.treePoints);
  }

  _initSpiralGarland() {
    // Twin luminous spiral ribbons (gold + aurora cyan) wrapping the tree
    const count = this.isMobile ? 1300 : 2100;
    const treePos = new Float32Array(count * 3);
    const scatterPos = new Float32Array(count * 3);
    const heartPos = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);

    const turns = 6.5;
    const height = 11.8;
    const baseR = 4.88;
    const goldBright = new THREE.Color('#ffea9f');
    const goldRich = new THREE.Color('#f5b942');
    const cyanRibbon = new THREE.Color('#6ef7e8');

    for (let i = 0; i < count; i++) {
      const u = i / count;
      const isSecondStrand = i % 3 === 0;
      const angle = u * Math.PI * 2 * turns + (isSecondStrand ? Math.PI : 0);
      const jitter = (Math.random() - 0.5) * 0.20;
      const y = 0.85 + u * height + jitter * 0.5;
      const r = baseR * Math.pow(1.0 - u, 0.9) + jitter;

      treePos[i * 3] = Math.cos(angle) * r;
      treePos[i * 3 + 1] = y;
      treePos[i * 3 + 2] = Math.sin(angle) * r;

      // In scatter mode, forms a graceful tilted golden halo ring around the cosmos
      const ringA = u * Math.PI * 2 * 2.0 + (Math.random() - 0.5) * 0.4;
      const ringR = 9.5 + (Math.random() - 0.5) * 5.0;
      scatterPos[i * 3] = Math.cos(ringA) * ringR;
      scatterPos[i * 3 + 1] = 6.8 + Math.sin(ringA) * 3.8 + (Math.random() - 0.5) * 2.2;
      scatterPos[i * 3 + 2] = Math.sin(ringA) * ringR;

      // In heart mode, outlines a crisp glowing outer heart contour
      const ht = u * Math.PI * 2;
      const hx = 16 * Math.pow(Math.sin(ht), 3) * 0.345;
      const hy = (13 * Math.cos(ht) - 5 * Math.cos(2 * ht) - 2 * Math.cos(3 * ht) - Math.cos(4 * ht)) * 0.345;
      heartPos[i * 3] = hx + (Math.random() - 0.5) * 0.25;
      heartPos[i * 3 + 1] = 7.0 + hy + (Math.random() - 0.5) * 0.25;
      heartPos[i * 3 + 2] = (Math.random() - 0.5) * 1.1;

      const c = isSecondStrand ? cyanRibbon : goldRich.clone().lerp(goldBright, Math.random());
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;

      sizes[i] = 2.0 + Math.random() * 2.4;
      phases[i] = u * 18.0 + Math.random() * 3.0;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(treePos, 3));
    geo.setAttribute('aScatter', new THREE.BufferAttribute(scatterPos, 3));
    geo.setAttribute('aHeart', new THREE.BufferAttribute(heartPos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    this.garlandPoints = new THREE.Points(geo, this.treeParticleMat);
    this.scene.add(this.garlandPoints);
  }

  _initFloatingStardust() {
    // Rising golden fairy-dust motes & swirling ground halo ring around the gifts
    const count = this.isMobile ? 220 : 380;
    const positions = new Float32Array(count * 3);
    const meta = [];

    for (let i = 0; i < count; i++) {
      const isGroundRing = i < count * 0.45;
      const angle = Math.random() * Math.PI * 2;
      const radius = isGroundRing
        ? 5.05 + (Math.random() - 0.5) * 0.75
        : 1.2 + Math.random() * 5.8;
      const y = isGroundRing ? 0.05 + Math.random() * 0.45 : 0.4 + Math.random() * 13.5;

      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(angle) * radius;
      meta.push({ isGroundRing, angle, radius, speed: 0.25 + Math.random() * 0.55, phase: Math.random() * Math.PI * 2 });
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.stardustPositions = positions;
    this.stardustMeta = meta;

    const dustCanvas = document.createElement('canvas');
    dustCanvas.width = 64;
    dustCanvas.height = 64;
    const ctx = dustCanvas.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
    g.addColorStop(0, 'rgba(255, 250, 220, 1)');
    g.addColorStop(0.35, 'rgba(255, 215, 110, 0.65)');
    g.addColorStop(1, 'rgba(255, 180, 60, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);

    const mat = new THREE.PointsMaterial({
      size: 0.36,
      map: new THREE.CanvasTexture(dustCanvas),
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.stardustPoints = new THREE.Points(geo, mat);
    this.scene.add(this.stardustPoints);
  }

  _initBaubles() {
    const count = 108;
    const geo = new THREE.SphereGeometry(0.19, 14, 14);
    const mat = new THREE.MeshStandardMaterial({
      roughness: 0.22,
      metalness: 0.78,
      emissive: '#331c05',
      emissiveIntensity: 0.35,
    });

    this.baubleMesh = new THREE.InstancedMesh(geo, mat, count);
    const palette = ['#e63946', '#ffd166', '#2ec4b6', '#ff9f1c', '#f8f9fa'];
    const color = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const u = 0.08 + Math.random() * 0.84;
      const y = 0.9 + u * 11.4;
      const r = 4.55 * Math.pow(1.0 - u, 0.92) * (0.86 + Math.random() * 0.18);
      const a = Math.random() * Math.PI * 2;

      const treePos = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
      const sTheta = Math.random() * Math.PI * 2;
      const sR = 7 + Math.random() * 14;
      const scatterPos = new THREE.Vector3(
        Math.cos(sTheta) * sR,
        2.5 + Math.random() * 12,
        Math.sin(sTheta) * sR
      );

      this.baubleData.push({
        treePos,
        scatterPos,
        scale: 0.75 + Math.random() * 0.7,
        phase: Math.random() * Math.PI * 2,
      });

      color.set(palette[i % palette.length]);
      this.baubleMesh.setColorAt(i, color);
    }
    this.baubleMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.baubleMesh);
  }

  _initStarTopper() {
    this.starGroup = new THREE.Group();

    // 5-pointed star geometry
    const shape = new THREE.Shape();
    const spikes = 5;
    const outerR = 0.92;
    const innerR = 0.38;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const angle = (i * Math.PI) / spikes - Math.PI / 2;
      const x = Math.cos(angle) * r;
      const y = -Math.sin(angle) * r;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();

    const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 2,
    });
    extrudeGeo.center();

    const starMat = new THREE.MeshStandardMaterial({
      color: '#fff6cc',
      emissive: '#ffd25a',
      emissiveIntensity: 1.25,
      roughness: 0.14,
      metalness: 0.72,
    });
    this.starMesh = new THREE.Mesh(extrudeGeo, starMat);
    this.starGroup.add(this.starMesh);

    // Delicate 8-ray crystalline starburst flare (keeps 5-pointed star outline sharp)
    const flareCanvas = document.createElement('canvas');
    flareCanvas.width = 256;
    flareCanvas.height = 256;
    const fctx = flareCanvas.getContext('2d');
    const grad = fctx.createRadialGradient(128, 128, 6, 128, 128, 118);
    grad.addColorStop(0, 'rgba(255, 250, 220, 0.72)');
    grad.addColorStop(0.25, 'rgba(255, 214, 110, 0.36)');
    grad.addColorStop(0.6, 'rgba(255, 185, 70, 0.08)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    fctx.fillStyle = grad;
    fctx.fillRect(0, 0, 256, 256);

    // Fine 4-axis starburst rays
    const drawRay = (angle, len, width, alpha) => {
      fctx.save();
      fctx.translate(128, 128);
      fctx.rotate(angle);
      const rg = fctx.createLinearGradient(0, -len, 0, len);
      rg.addColorStop(0, 'rgba(255,244,196,0)');
      rg.addColorStop(0.5, `rgba(255,246,208,${alpha})`);
      rg.addColorStop(1, 'rgba(255,244,196,0)');
      fctx.fillStyle = rg;
      fctx.fillRect(-width * 0.5, -len, width, len * 2);
      fctx.restore();
    };
    drawRay(0, 120, 3.2, 0.78);
    drawRay(Math.PI / 2, 120, 3.2, 0.78);
    drawRay(Math.PI / 4, 82, 2.0, 0.45);
    drawRay(-Math.PI / 4, 82, 2.0, 0.45);

    const flareTex = new THREE.CanvasTexture(flareCanvas);
    const flareSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: flareTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    flareSprite.scale.set(4.4, 4.4, 1);
    this.starGroup.add(flareSprite);

    this.starGroup.position.set(0, 13.15, 0);
    this.scene.add(this.starGroup);
  }

  _initGiftBoxes() {
    this.giftsGroup = new THREE.Group();
    const boxPalette = [
      { box: '#d62828', ribbon: '#ffd166' },
      { box: '#1f8a5b', ribbon: '#ff595e' },
      { box: '#f8f5ef', ribbon: '#d62828' },
      { box: '#e09f3e', ribbon: '#fff3b0' },
      { box: '#b5173b', ribbon: '#f8f9fa' },
    ];

    const totalGifts = 42;
    for (let i = 0; i < totalGifts; i++) {
      const style = boxPalette[i % boxPalette.length];
      const w = 0.55 + Math.random() * 0.48;
      const h = 0.45 + Math.random() * 0.5;
      const d = 0.55 + Math.random() * 0.48;

      const gift = new THREE.Group();

      const body = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshStandardMaterial({
          color: style.box,
          roughness: 0.42,
          metalness: 0.18,
        })
      );
      gift.add(body);

      const ribMat = new THREE.MeshStandardMaterial({
        color: style.ribbon,
        emissive: style.ribbon,
        emissiveIntensity: 0.18,
        roughness: 0.25,
        metalness: 0.55,
      });

      const ribX = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, h + 0.03, 0.11), ribMat);
      const ribZ = new THREE.Mesh(new THREE.BoxGeometry(0.11, h + 0.03, d + 0.03), ribMat);
      gift.add(ribX, ribZ);

      // Little bow on top
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.035, 6, 12), ribMat);
      bow.position.y = h * 0.5 + 0.06;
      bow.rotation.x = Math.PI / 2;
      gift.add(bow);

      // Arrange in 2 cozy rings around the tree base
      const ring = i < 24 ? 0 : 1;
      const idxInRing = ring === 0 ? i : i - 24;
      const countInRing = ring === 0 ? 24 : totalGifts - 24;
      const angle = (idxInRing / countInRing) * Math.PI * 2 + ring * 0.2 + (Math.random() - 0.5) * 0.14;
      const radius = ring === 0 ? 3.5 + Math.random() * 1.15 : 2.35 + Math.random() * 1.0;

      const treePos = new THREE.Vector3(
        Math.cos(angle) * radius,
        h * 0.5 - 0.12 + (ring === 1 && Math.random() > 0.6 ? 0.35 : 0),
        Math.sin(angle) * radius
      );

      // Scatter target: floating in 3D space around the galaxy
      const sAngle = angle + (Math.random() - 0.5) * 1.4;
      const sRadius = 7.5 + Math.random() * 9.5;
      const scatterPos = new THREE.Vector3(
        Math.cos(sAngle) * sRadius,
        1.8 + Math.random() * 10.5,
        Math.sin(sAngle) * sRadius
      );

      gift.position.copy(treePos);
      gift.rotation.y = Math.random() * Math.PI;
      this.giftsGroup.add(gift);

      this.giftData.push({
        mesh: gift,
        treePos,
        scatterPos,
        baseRotY: gift.rotation.y,
        spinSpeed: (Math.random() - 0.5) * 0.9,
        phase: Math.random() * Math.PI * 2,
      });
    }
    this.scene.add(this.giftsGroup);
  }

  _createMemoryTexture(memory, customImage = null, customCaption = null) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 610;
    const ctx = canvas.getContext('2d');

    // Warm Polaroid paper background
    ctx.fillStyle = '#fcfaf5';
    ctx.fillRect(0, 0, 512, 610);

    // Subtle paper border inner shadow
    ctx.strokeStyle = 'rgba(218, 185, 115, 0.45)';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 506, 604);

    // Photo region: (34, 34, 444, 444)
    const px = 34;
    const py = 34;
    const pw = 444;
    const ph = 444;

    ctx.save();
    ctx.beginPath();
    ctx.rect(px, py, pw, ph);
    ctx.clip();

    if (customImage) {
      // Aspect-preserving cover crop biased slightly upward for portraits
      const imgAspect = customImage.width / customImage.height;
      const boxAspect = pw / ph;
      let sx = 0, sy = 0, sw = customImage.width, sh = customImage.height;
      if (imgAspect > boxAspect) {
        sw = customImage.height * boxAspect;
        sx = (customImage.width - sw) * 0.5;
      } else {
        sh = customImage.width / boxAspect;
        sy = (customImage.height - sh) * 0.22;
      }
      ctx.drawImage(customImage, sx, sy, sw, sh, px, py, pw, ph);
    } else {
      // Artistic winter gradient & motif illustration
      const grad = ctx.createLinearGradient(px, py, px, py + ph);
      grad.addColorStop(0, memory.palette[0]);
      grad.addColorStop(0.58, memory.palette[1]);
      grad.addColorStop(1, memory.palette[2]);
      ctx.fillStyle = grad;
      ctx.fillRect(px, py, pw, ph);

      // Twinkling stars & snow bokeh inside photo
      for (let s = 0; s < 38; s++) {
        const sx = px + Math.random() * pw;
        const sy = py + Math.random() * ph * 0.72;
        const sr = 1.5 + Math.random() * 3.8;
        ctx.fillStyle = `rgba(255, 250, 235, ${0.35 + Math.random() * 0.6})`;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }

      // Stylized silhouette hills
      ctx.fillStyle = 'rgba(8, 18, 34, 0.55)';
      ctx.beginPath();
      ctx.moveTo(px, py + ph);
      ctx.lineTo(px, py + ph - 95);
      ctx.quadraticCurveTo(px + pw * 0.3, py + ph - 165, px + pw * 0.55, py + ph - 105);
      ctx.quadraticCurveTo(px + pw * 0.8, py + ph - 55, px + pw, py + ph - 130);
      ctx.lineTo(px + pw, py + ph);
      ctx.closePath();
      ctx.fill();

      // Golden glowing star / moon / emblem in center
      const cx = px + pw * 0.5;
      const cy = py + ph * 0.44;
      const glow = ctx.createRadialGradient(cx, cy, 6, cx, cy, 115);
      glow.addColorStop(0, 'rgba(255, 248, 215, 0.92)');
      glow.addColorStop(0.35, 'rgba(255, 215, 120, 0.35)');
      glow.addColorStop(1, 'rgba(255, 215, 120, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, 115, 0, Math.PI * 2);
      ctx.fill();

      // Minimal Christmas tree / star emblem
      ctx.fillStyle = '#fff9e6';
      ctx.font = '600 44px "Cormorant Garamond", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('✦', cx, cy + 14);

      ctx.fillStyle = 'rgba(255, 248, 230, 0.88)';
      ctx.font = 'italic 22px "Cormorant Garamond", Georgia, serif';
      ctx.fillText(memory.subtitle, cx, py + ph - 32);
    }
    ctx.restore();

    // Polaroid bottom caption
    const caption = customCaption || memory.title;
    ctx.fillStyle = '#2d3748';
    ctx.font = '600 28px "Noto Serif SC", "PingFang SC", serif';
    ctx.textAlign = 'center';
    ctx.fillText(caption, 256, 542);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 16px "Inter", sans-serif';
    ctx.fillText('AURORA NOËL · 2026', 256, 578);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  _initPolaroids() {
    this.polaroidGroup = new THREE.Group();
    const count = DEFAULT_MEMORIES.length;
    const cardGeo = new THREE.BoxGeometry(1.72, 2.05, 0.05);

    // Shared warm golden backlight aura texture for glowing floating Polaroids
    const auraCanvas = document.createElement('canvas');
    auraCanvas.width = 128;
    auraCanvas.height = 128;
    const actx = auraCanvas.getContext('2d');
    const ag = actx.createRadialGradient(64, 64, 10, 64, 64, 62);
    ag.addColorStop(0, 'rgba(255, 228, 150, 0.55)');
    ag.addColorStop(0.5, 'rgba(255, 200, 110, 0.18)');
    ag.addColorStop(1, 'rgba(255, 190, 90, 0)');
    actx.fillStyle = ag;
    actx.fillRect(0, 0, 128, 128);
    const auraTex = new THREE.CanvasTexture(auraCanvas);

    for (let i = 0; i < count; i++) {
      const mem = DEFAULT_MEMORIES[i];
      const tex = this._createMemoryTexture(mem);

      const frontMat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.45,
        metalness: 0.05,
        emissive: '#fff4d8',
        emissiveMap: tex,
        emissiveIntensity: 0.14,
      });

      const rimMat = new THREE.MeshStandardMaterial({
        color: '#f7e6c4',
        emissive: '#f5c76e',
        emissiveIntensity: 0.48,
        roughness: 0.3,
      });

      const materials = [rimMat, rimMat, rimMat, rimMat, frontMat, rimMat];
      const mesh = new THREE.Mesh(cardGeo, materials);
      mesh.userData.polaroidIndex = i;

      // Subtle warm golden aura behind each floating Polaroid
      const aura = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: auraTex,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      aura.position.z = -0.08;
      aura.scale.set(3.1, 3.4, 1);
      mesh.add(aura);

      // Soft warm golden glow backing sprite
      const angle = (i / count) * Math.PI * 2;
      const treeRadius = 6.3 + (i % 2) * 1.1;
      const treeY = 2.6 + (i % 3) * 1.65;

      const scatterRadius = 10.2 + (i % 3) * 2.1;
      const scatterY = 3.2 + ((i * 1.9) % 7.5);

      const treePos = new THREE.Vector3(
        Math.cos(angle) * treeRadius,
        treeY,
        Math.sin(angle) * treeRadius
      );
      const scatterPos = new THREE.Vector3(
        Math.cos(angle + 0.3) * scatterRadius,
        scatterY,
        Math.sin(angle + 0.3) * scatterRadius
      );

      mesh.position.copy(treePos);
      this.polaroidGroup.add(mesh);

      this.polaroids.push({
        mesh,
        frontMat,
        caption: mem.title,
        orbitAngle: angle,
        treeRadius,
        treeY,
        scatterRadius,
        scatterY,
        phase: Math.random() * Math.PI * 2,
      });

      // Asynchronously load the embedded photo into the Polaroid frame
      if (mem.image) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          const photoTex = this._createMemoryTexture(mem, img, mem.title);
          if (frontMat.map) frontMat.map.dispose();
          frontMat.map = photoTex;
          frontMat.emissiveMap = photoTex;
          frontMat.needsUpdate = true;
        };
        img.src = mem.image;
      }
    }
    this.scene.add(this.polaroidGroup);
  }

  _initSnow() {
    const count = this.isMobile ? 750 : 1300;
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    const phases = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 68;
      positions[i * 3 + 1] = Math.random() * 34;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 68;
      speeds[i] = 0.7 + Math.random() * 1.5;
      phases[i] = Math.random() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.snowPositions = positions;
    this.snowSpeeds = speeds;
    this.snowPhases = phases;

    const snowCanvas = document.createElement('canvas');
    snowCanvas.width = 64;
    snowCanvas.height = 64;
    const sctx = snowCanvas.getContext('2d');
    const sg = sctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    sg.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    sg.addColorStop(0.5, 'rgba(215, 240, 255, 0.45)');
    sg.addColorStop(1, 'rgba(255, 255, 255, 0)');
    sctx.fillStyle = sg;
    sctx.fillRect(0, 0, 64, 64);

    const snowMat = new THREE.PointsMaterial({
      size: 0.34,
      map: new THREE.CanvasTexture(snowCanvas),
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.snowPoints = new THREE.Points(geo, snowMat);
    this.scene.add(this.snowPoints);
  }

  _initEvents() {
    window.addEventListener('resize', () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const isPortrait = h > w;
      this.camera.fov = isPortrait ? 52 : 46;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.composer.setSize(w, h);
      const bloomScale = this.isMobile ? 0.5 : 1;
      this.bloomPass.setSize(w * bloomScale, h * bloomScale);
    });

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
    });

    dom.addEventListener('pointerup', (e) => {
      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      if (Math.hypot(dx, dy) > 8) return; // Was a drag, not a click

      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.pointer, this.camera);
      const meshes = this.polaroids.map((p) => p.mesh);
      const hits = this.raycaster.intersectObjects(meshes, false);

      if (hits.length > 0) {
        const idx = hits[0].object.userData.polaroidIndex;
        if (this.mode === 'focus' && this.focusedIndex === idx) {
          this.setMode('scatter');
        } else {
          this.focusedIndex = idx;
          this.setMode('focus');
        }
      } else if (this.mode === 'focus') {
        this.setMode('scatter');
      }
    });
  }

  setMode(newMode) {
    if (!['tree', 'scatter', 'focus'].includes(newMode)) return;
    const prevMode = this.mode;
    this.mode = newMode;
    this.targetMorph = newMode === 'scatter' || newMode === 'focus' ? 1 : 0;
    this.targetHeart = 0;
    this.controls.autoRotate = newMode !== 'focus';
    this.controls.autoRotateSpeed = newMode === 'scatter' ? 0.65 : 0.42;

    if (prevMode !== newMode && newMode === 'scatter') {
      this._spawnShockwave('#ffd875');
      this.launchFirework();
    }

    if (this.callbacks.onModeChange) {
      this.callbacks.onModeChange(newMode, this.getFocusedCaption());
    }
  }

  cycleTheme() {
    this.themeIndex = (this.themeIndex + 1) % this.themes.length;
    const t = this.themes[this.themeIndex];
    this._spawnShockwave(t.ring.getStyle());
    this.launchFirework();
    return t.name;
  }

  _spawnShockwave(colorHex = '#ffd875') {
    const geo = new THREE.RingGeometry(0.4, 0.72, 48);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(geo, mat);
    ring.position.set(0, 5.5, 0);
    this.scene.add(ring);
    this.shockwaves.push({ mesh: ring, mat, life: 0, duration: 1.15 });
  }

  launchFirework() {
    const count = this.isMobile ? 75 : 130;
    const positions = new Float32Array(count * 3);
    const velocities = [];
    const origin = new THREE.Vector3(
      (Math.random() - 0.5) * 26,
      14 + Math.random() * 10,
      -18 - Math.random() * 18
    );

    const palettes = [
      ['#ffdf7e', '#ff9f43', '#fff5d6'],
      ['#ff7eb6', '#ff4d88', '#ffd6e8'],
      ['#59f0c8', '#4fd1ff', '#e0fff9'],
      ['#c084fc', '#f472b6', '#fde047'],
    ];
    const pal = palettes[Math.floor(Math.random() * palettes.length)];
    const colors = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = origin.x;
      positions[i * 3 + 1] = origin.y;
      positions[i * 3 + 2] = origin.z;

      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 4.5 + Math.random() * 6.5;
      velocities.push(
        new THREE.Vector3(
          speed * Math.sin(phi) * Math.cos(theta),
          speed * Math.cos(phi),
          speed * Math.sin(phi) * Math.sin(theta)
        )
      );

      const c = new THREE.Color(pal[i % pal.length]);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.42,
      vertexColors: true,
      transparent: true,
      opacity: 1,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(geo, mat);
    this.scene.add(points);
    this.fireworks.push({ points, geo, mat, positions, velocities, life: 0, duration: 1.7 });
  }

  cyclePhoto(delta) {
    const len = this.polaroids.length;
    this.focusedIndex = (this.focusedIndex + delta + len) % len;
    if (this.mode !== 'focus') {
      this.setMode('focus');
    } else if (this.callbacks.onModeChange) {
      this.callbacks.onModeChange('focus', this.getFocusedCaption());
    }
  }

  focusNearestPhoto() {
    if (this.polaroids.length === 0) return;
    let bestIdx = this.focusedIndex;
    let bestDist = Infinity;
    for (let i = 0; i < this.polaroids.length; i++) {
      const d = this.polaroids[i].mesh.position.distanceTo(this.camera.position);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    this.focusedIndex = bestIdx;
    this.setMode('focus');
  }

  getFocusedCaption() {
    return this.polaroids[this.focusedIndex]?.caption || '';
  }

  setHandRotation(normalizedX) {
    // normalizedX in [-1, 1], gently spins camera azimuth when palm is open
    this.handYawVelocity = normalizedX * 0.032;
  }

  addCustomPhotos(files) {
    if (!files || files.length === 0) return Promise.resolve(0);
    const promises = Array.from(files).map((file) => {
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => {
          const img = new Image();
          img.onload = () => {
            const slot = this.customPhotoCount % this.polaroids.length;
            this.customPhotoCount++;
            const cleanName = file.name.replace(/\.[^/.]+$/, '').slice(0, 14) || '我们的圣诞回忆';
            const tex = this._createMemoryTexture(DEFAULT_MEMORIES[slot], img, cleanName);
            const item = this.polaroids[slot];
            if (item.frontMat.map) item.frontMat.map.dispose();
            item.frontMat.map = tex;
            item.frontMat.emissiveMap = tex;
            item.frontMat.needsUpdate = true;
            item.caption = cleanName;
            resolve(slot);
          };
          img.src = reader.result;
        };
        reader.readAsDataURL(file);
      });
    });

    return Promise.all(promises).then((slots) => {
      if (slots.length > 0) {
        this.focusedIndex = slots[0];
      }
      return slots.length;
    });
  }

  _animate() {
    requestAnimationFrame(() => this._animate());

    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;

    // Smooth morph & theme interpolation
    this.morphValue += (this.targetMorph - this.morphValue) * Math.min(1, dt * 3.2);
    this.heartValue += (this.targetHeart - this.heartValue) * Math.min(1, dt * 3.0);
    const m = this.morphValue;
    const h = this.heartValue;

    const activeTheme = this.themes[this.themeIndex];
    const themeLerp = Math.min(1, dt * 2.5);
    this.auroraUniforms.uCol1.value.lerp(activeTheme.aurora1, themeLerp);
    this.auroraUniforms.uCol2.value.lerp(activeTheme.aurora2, themeLerp);
    this.auroraUniforms.uCol3.value.lerp(activeTheme.aurora3, themeLerp);
    this.treeParticleMat.uniforms.uTint.value.lerp(activeTheme.tint, themeLerp);

    // Update shader uniforms
    this.starFieldMat.uniforms.uTime.value = this.elapsed;
    this.auroraUniforms.uTime.value = this.elapsed;
    this.groundMat.uniforms.uTime.value = this.elapsed;
    this.groundMat.uniforms.uMorph.value = Math.max(m, h);
    this.treeParticleMat.uniforms.uTime.value = this.elapsed;
    this.treeParticleMat.uniforms.uMorph.value = m;
    this.treeParticleMat.uniforms.uHeart.value = h;

    // Apply hand-gesture horizontal rotation when active
    if (Math.abs(this.handYawVelocity) > 0.0005 && this.mode !== 'focus') {
      const offset = this.camera.position.clone().sub(this.controls.target);
      offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.handYawVelocity);
      this.camera.position.copy(this.controls.target).add(offset);
      this.handYawVelocity *= 0.92;
    }

    // Star topper animation (softly rises above heart in heart mode)
    this.starGroup.rotation.y = this.elapsed * 0.75;
    this.starGroup.position.y = 13.15 + m * 1.4 + h * 1.1 + Math.sin(this.elapsed * 2.2) * 0.12;
    const starScale = (1.0 + Math.sin(this.elapsed * 3.0) * 0.07) * (1.0 - h * 0.25);
    this.starGroup.scale.setScalar(starScale);
    this.starLight.intensity = 3.2 + Math.sin(this.elapsed * 2.8) * 0.45;

    // Update expanding shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life += dt;
      const p = sw.life / sw.duration;
      if (p >= 1) {
        this.scene.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        sw.mat.dispose();
        this.shockwaves.splice(i, 1);
      } else {
        const s = 1 + p * 26;
        sw.mesh.scale.set(s, s, s);
        sw.mat.opacity = (1 - p) * (1 - p) * 0.85;
      }
    }

    // Update 3D sky fireworks
    for (let i = this.fireworks.length - 1; i >= 0; i--) {
      const fw = this.fireworks[i];
      fw.life += dt;
      const p = fw.life / fw.duration;
      if (p >= 1) {
        this.scene.remove(fw.points);
        fw.geo.dispose();
        fw.mat.dispose();
        this.fireworks.splice(i, 1);
      } else {
        for (let k = 0; k < fw.velocities.length; k++) {
          const v = fw.velocities[k];
          v.multiplyScalar(0.975);
          v.y -= 3.8 * dt;
          fw.positions[k * 3] += v.x * dt;
          fw.positions[k * 3 + 1] += v.y * dt;
          fw.positions[k * 3 + 2] += v.z * dt;
        }
        fw.geo.attributes.position.needsUpdate = true;
        fw.mat.opacity = Math.max(0, 1 - Math.pow(p, 1.6));
      }
    }

    // Baubles morphing
    const dummy = new THREE.Object3D();
    const tmpVec = new THREE.Vector3();
    for (let i = 0; i < this.baubleData.length; i++) {
      const b = this.baubleData[i];
      tmpVec.lerpVectors(b.treePos, b.scatterPos, m);
      tmpVec.y += Math.sin(this.elapsed * 1.6 + b.phase) * (0.04 + 0.25 * m);
      dummy.position.copy(tmpVec);
      dummy.scale.setScalar(b.scale * (1.0 + m * 0.18));
      dummy.updateMatrix();
      this.baubleMesh.setMatrixAt(i, dummy.matrix);
    }
    this.baubleMesh.instanceMatrix.needsUpdate = true;

    // Gift boxes morphing & zero-gravity floating
    for (let i = 0; i < this.giftData.length; i++) {
      const g = this.giftData[i];
      g.mesh.position.lerpVectors(g.treePos, g.scatterPos, m);
      g.mesh.position.y += Math.sin(this.elapsed * 1.3 + g.phase) * 0.35 * m;
      g.mesh.rotation.y = g.baseRotY + this.elapsed * g.spinSpeed * m;
      g.mesh.rotation.x = Math.sin(this.elapsed * 0.9 + g.phase) * 0.45 * m;
      g.mesh.rotation.z = Math.cos(this.elapsed * 0.8 + g.phase) * 0.35 * m;
    }

    // Polaroids orbital drift / scatter / center-stage focus
    const isPortrait = window.innerHeight > window.innerWidth;
    const camDir = new THREE.Vector3();
    this.camera.getWorldDirection(camDir);
    const focusDist = isPortrait ? 7.6 : 6.2;
    const focusScale = isPortrait ? 1.38 : 1.68;
    const focusAnchor = this.camera.position.clone().addScaledVector(camDir, focusDist);

    for (let i = 0; i < this.polaroids.length; i++) {
      const p = this.polaroids[i];
      const isFocused = this.mode === 'focus' && i === this.focusedIndex;

      if (isFocused) {
        p.mesh.position.lerp(focusAnchor, Math.min(1, dt * 6.0));
        p.mesh.quaternion.slerp(this.camera.quaternion, Math.min(1, dt * 6.5));
        p.mesh.scale.lerp(new THREE.Vector3(focusScale, focusScale, focusScale), Math.min(1, dt * 6.0));
        p.frontMat.emissiveIntensity = 0.24;
      } else {
        const orbitSpeed = 0.12 + 0.08 * m;
        const a = p.orbitAngle + this.elapsed * orbitSpeed;
        const r = THREE.MathUtils.lerp(p.treeRadius, p.scatterRadius, m);
        const y = THREE.MathUtils.lerp(p.treeY, p.scatterY, m) + Math.sin(this.elapsed * 1.4 + p.phase) * 0.28;

        const targetPos = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
        p.mesh.position.lerp(targetPos, Math.min(1, dt * 3.8));
        p.mesh.lookAt(this.camera.position);
        const s = 1.0 + m * 0.12;
        p.mesh.scale.lerp(new THREE.Vector3(s, s, s), Math.min(1, dt * 4.5));
        p.frontMat.emissiveIntensity = 0.12;
      }
    }

    // Floating golden stardust motes & rotating ground ring
    if (this.stardustPositions && this.stardustMeta) {
      const sd = this.stardustPositions;
      for (let i = 0; i < this.stardustMeta.length; i++) {
        const item = this.stardustMeta[i];
        if (item.isGroundRing) {
          item.angle += dt * item.speed * 0.55;
          const r = item.radius + m * 3.5;
          sd[i * 3] = Math.cos(item.angle) * r;
          sd[i * 3 + 1] = 0.08 + Math.sin(this.elapsed * 2.0 + item.phase) * 0.18 + m * 2.5;
          sd[i * 3 + 2] = Math.sin(item.angle) * r;
        } else {
          sd[i * 3 + 1] += dt * item.speed * 0.75;
          sd[i * 3] += Math.sin(this.elapsed * 0.9 + item.phase) * dt * 0.25;
          if (sd[i * 3 + 1] > 14.5) {
            sd[i * 3 + 1] = 0.3;
          }
        }
      }
      this.stardustPoints.geometry.attributes.position.needsUpdate = true;
    }

    // Periodic shooting stars streaking across the night sky
    for (let i = 0; i < this.shootingStars.length; i++) {
      const s = this.shootingStars[i];
      if (!s.active) {
        s.cooldown -= dt;
        if (s.cooldown <= 0) {
          s.active = true;
          s.life = 0;
          s.duration = 0.85 + Math.random() * 0.5;
          s.startPos.set((Math.random() - 0.5) * 48, 22 + Math.random() * 14, -46 - Math.random() * 16);
          s.vel.set(22 + Math.random() * 14, -(8 + Math.random() * 5), 0);
          s.line.position.copy(s.startPos);
        }
      } else {
        s.life += dt;
        const p = s.life / s.duration;
        if (p >= 1) {
          s.active = false;
          s.mat.opacity = 0;
          s.cooldown = 3.5 + Math.random() * 5.5;
        } else {
          s.line.position.addScaledVector(s.vel, dt);
          s.mat.opacity = Math.sin(p * Math.PI) * 0.92;
        }
      }
    }

    // Falling snow animation
    const posArr = this.snowPositions;
    for (let i = 0; i < this.snowSpeeds.length; i++) {
      posArr[i * 3 + 1] -= this.snowSpeeds[i] * dt;
      posArr[i * 3] += Math.sin(this.elapsed * 0.7 + this.snowPhases[i]) * 0.35 * dt;
      if (posArr[i * 3 + 1] < -0.5) {
        posArr[i * 3 + 1] = 33;
        posArr[i * 3] = (Math.random() - 0.5) * 68;
        posArr[i * 3 + 2] = (Math.random() - 0.5) * 68;
      }
    }
    this.snowPoints.geometry.attributes.position.needsUpdate = true;

    this.controls.update();
    this.composer.render();
  }
}
