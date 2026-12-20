// =====================================================
// APEX 3D - LIVING CITY OPEN WORLD (WITH WEB AUDIO SFX)
// =====================================================

let scene, camera, renderer;
let playerCar, carBodyGroup, wheels = [], flameMeshes = [];
let buildings = [], coins = [], trafficCars = [], pedestrians = [];
let isGameRunning = false;
let score = 0;
let coinCount = 0;
let cameraMode = 0; // 0: Chase, 1: Hood, 2: Aerial
let soundEnabled = true;
let clock = new THREE.Clock();

// Web Audio API Sound Engine
let audioCtx = null;
let engineOsc = null;
let engineGain = null;
let engineFilter = null;
let screechOsc = null;
let screechGain = null;

// World Dimensions
const WORLD_SIZE = 800;
const BLOCK_SIZE = 80;
const ROAD_WIDTH = 16;

// Car Physics State
const car = {
  x: 0,
  z: 0,
  speed: 0,
  maxSpeed: 1.75,
  boostMaxSpeed: 2.75,
  reverseMaxSpeed: -0.65,
  accel: 0.034,
  brakeForce: 0.07,
  friction: 0.982,
  angle: 0,
  steerSpeed: 0.042,
  nitro: 100,
  isBoosting: false,
  tilt: 0,
  pitch: 0
};

// Input States
const keys = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  nitro: false,
  drift: false
};

// DOM Elements
const container = document.getElementById('game-container');
const startScreen = document.getElementById('start-screen');
const hud = document.getElementById('hud');
const scoreVal = document.getElementById('score-val');
const coinsVal = document.getElementById('coins-val');
const speedVal = document.getElementById('speed-val');
const nitroFill = document.getElementById('nitro-fill');
const soundBtn = document.getElementById('sound-btn');

// ==========================================
// 1. WEB AUDIO API SOUND SYSTEM
// ==========================================
function initAudio() {
  if (!audioCtx) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    audioCtx = new AudioContext();

    // Engine Sound (Sawtooth -> Lowpass Filter -> Gain)
    engineOsc = audioCtx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 55;

    engineFilter = audioCtx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 260;

    engineGain = audioCtx.createGain();
    engineGain.gain.value = 0.06;

    engineOsc.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(audioCtx.destination);
    engineOsc.start();

    // Tire Screech (High-frequency triangle)
    screechOsc = audioCtx.createOscillator();
    screechOsc.type = 'triangle';
    screechOsc.frequency.value = 620;

    screechGain = audioCtx.createGain();
    screechGain.gain.value = 0;

    screechOsc.connect(screechGain);
    screechGain.connect(audioCtx.destination);
    screechOsc.start();
  }

  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
}

function updateEngineAudio() {
  if (!audioCtx || !soundEnabled || !isGameRunning) {
    if (engineGain) engineGain.gain.setTargetAtTime(0, audioCtx ? audioCtx.currentTime : 0, 0.08);
    if (screechGain) screechGain.gain.setTargetAtTime(0, audioCtx ? audioCtx.currentTime : 0, 0.05);
    return;
  }

  const speedRatio = Math.min(Math.abs(car.speed) / car.maxSpeed, 1.6);
  const targetFreq = 52 + speedRatio * 135 + (car.isBoosting ? 55 : 0);
  const targetFilter = 240 + speedRatio * 520 + (car.isBoosting ? 400 : 0);
  const targetGain = 0.045 + speedRatio * 0.065;

  engineOsc.frequency.setTargetAtTime(targetFreq, audioCtx.currentTime, 0.06);
  engineFilter.frequency.setTargetAtTime(targetFilter, audioCtx.currentTime, 0.06);
  engineGain.gain.setTargetAtTime(targetGain, audioCtx.currentTime, 0.08);

  // Screech when drifting & moving fast
  const isScreeching = keys.drift && Math.abs(car.speed) > 0.35;
  screechGain.gain.setTargetAtTime(isScreeching ? 0.04 : 0, audioCtx.currentTime, 0.04);
}

function playCoinSound() {
  if (!audioCtx || !soundEnabled) return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(880, now);
  osc.frequency.exponentialRampToValueAtTime(1760, now + 0.14);
  gain.gain.setValueAtTime(0.18, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + 0.22);
}

function playCrashSound() {
  if (!audioCtx || !soundEnabled) return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(130, now);
  osc.frequency.exponentialRampToValueAtTime(35, now + 0.18);
  gain.gain.setValueAtTime(0.22, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + 0.2);
}

// ==========================================
// 2. PROCEDURAL REALISTIC TEXTURES
// ==========================================
function createBuildingTexture(baseColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Building Base Wall
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle horizontal floor bands
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let y = 0; y < canvas.height; y += 32) {
    ctx.fillRect(0, y, canvas.width, 4);
  }

  // Realistic Lit & Unlit Windows
  const cols = 6;
  const rows = 15;
  const winW = 24;
  const winH = 18;
  const padX = (canvas.width - cols * winW) / (cols + 1);
  const padY = 12;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = Math.random();
      if (lit > 0.45) {
        ctx.fillStyle = lit > 0.85 ? '#fef08a' : '#7dd3fc';
      } else {
        ctx.fillStyle = '#0f172a';
      }
      ctx.fillRect(
        padX + c * (winW + padX),
        18 + r * (winH + padY),
        winW,
        winH
      );
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createRoadTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 256, 256);

  // Asphalt Noise Grain
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 20);
  return tex;
}

// ==========================================
// 3. SCENE & WORLD INITIALIZATION
// ==========================================
function init() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0f172a);
  scene.fog = new THREE.FogExp2(0x0f172a, 0.0036);

  camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 650);

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  setupLights();
  buildOpenWorld();
  createPlayerCar();
  spawnCoins(65);
  spawnTraffic(20);
  spawnPedestrians(55);
  setupControls();

  window.addEventListener('resize', onWindowResize);
  animate();
}

function setupLights() {
  const ambientLight = new THREE.AmbientLight(0xcbd5e1, 0.72);
  scene.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight(0x38bdf8, 0x1e293b, 0.45);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xf8fafc, 1.15);
  dirLight.position.set(120, 220, 100);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 2048;
  dirLight.shadow.mapSize.height = 2048;
  const d = 220;
  dirLight.shadow.camera.left = -d;
  dirLight.shadow.camera.right = d;
  dirLight.shadow.camera.top = d;
  dirLight.shadow.camera.bottom = -d;
  scene.add(dirLight);
}

function buildOpenWorld() {
  // Base Terrain
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD_SIZE + 200, WORLD_SIZE + 200),
    new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.92 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const roadTex = createRoadTexture();
  const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.85 });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const crosswalkMat = new THREE.MeshBasicMaterial({ color: 0xf1f5f9 });
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88 });

  // Grid Roads & Crosswalks
  for (let pos = -WORLD_SIZE / 2; pos <= WORLD_SIZE / 2; pos += BLOCK_SIZE) {
    const roadNS = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, WORLD_SIZE), roadMat);
    roadNS.rotation.x = -Math.PI / 2;
    roadNS.position.set(pos, 0.03, 0);
    roadNS.receiveShadow = true;
    scene.add(roadNS);

    const roadEW = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_SIZE, ROAD_WIDTH), roadMat);
    roadEW.rotation.x = -Math.PI / 2;
    roadEW.position.set(0, 0.035, pos);
    roadEW.receiveShadow = true;
    scene.add(roadEW);

    for (let d = -WORLD_SIZE / 2 + 8; d < WORLD_SIZE / 2; d += 16) {
      const dashNS = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 6), lineMat);
      dashNS.rotation.x = -Math.PI / 2;
      dashNS.position.set(pos, 0.05, d);
      scene.add(dashNS);

      const dashEW = new THREE.Mesh(new THREE.PlaneGeometry(6, 0.4), lineMat);
      dashEW.rotation.x = -Math.PI / 2;
      dashEW.position.set(d, 0.05, pos);
      scene.add(dashEW);
    }

    // Zebra Crosswalks at intersections
    for (let pos2 = -WORLD_SIZE / 2; pos2 <= WORLD_SIZE / 2; pos2 += BLOCK_SIZE) {
      for (let s = -5; s <= 5; s += 2.5) {
        const stripe = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 3.6), crosswalkMat);
        stripe.rotation.x = -Math.PI / 2;
        stripe.position.set(pos + s, 0.055, pos2 + ROAD_WIDTH / 2 + 1.8);
        scene.add(stripe);
      }
    }
  }

  // City Blocks: Realistic Textured Skyscrapers, Streetlamps & Parks
  const buildingColors = ['#334155', '#1e3a8a', '#312e81', '#374151', '#0f766e', '#4c1d95', '#3f3f46'];
  const buildingMaterials = buildingColors.map(c => new THREE.MeshStandardMaterial({
    map: createBuildingTexture(c),
    roughness: 0.45,
    metalness: 0.25
  }));
  const roofTrimMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6 });
  const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

  for (let bx = -WORLD_SIZE / 2 + BLOCK_SIZE / 2; bx < WORLD_SIZE / 2; bx += BLOCK_SIZE) {
    for (let bz = -WORLD_SIZE / 2 + BLOCK_SIZE / 2; bz < WORLD_SIZE / 2; bz += BLOCK_SIZE) {
      if (Math.abs(bx) < 50 && Math.abs(bz) < 50) continue;

      const padSize = BLOCK_SIZE - ROAD_WIDTH - 2;
      const pad = new THREE.Mesh(new THREE.BoxGeometry(padSize, 0.3, padSize), sidewalkMat);
      pad.position.set(bx, 0.15, bz);
      pad.receiveShadow = true;
      scene.add(pad);

      // Corner Streetlamps
      const halfPad = padSize / 2 - 2;
      [[-halfPad, -halfPad], [halfPad, -halfPad], [-halfPad, halfPad], [halfPad, halfPad]].forEach(([ox, oz]) => {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 9, 6), poleMat);
        pole.position.set(bx + ox, 4.6, bz + oz);
        scene.add(pole);

        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), lampGlowMat);
        bulb.position.set(bx + ox, 9.2, bz + oz);
        scene.add(bulb);
      });

      if ((Math.abs(bx + bz)) % 160 === 0) {
        createPark(bx, bz, padSize);
      } else {
        const bWidth = 24 + Math.random() * 18;
        const bDepth = 24 + Math.random() * 18;
        const bHeight = 24 + Math.random() * 60;
        const bMat = buildingMaterials[Math.floor(Math.random() * buildingMaterials.length)];

        const building = new THREE.Mesh(new THREE.BoxGeometry(bWidth, bHeight, bDepth), bMat);
        building.position.set(bx, bHeight / 2 + 0.3, bz);
        building.castShadow = true;
        building.receiveShadow = true;
        scene.add(building);

        const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(bWidth + 0.5, 0.9, bDepth + 0.5), roofTrimMat);
        roofTrim.position.set(bx, bHeight + 0.3, bz);
        scene.add(roofTrim);

        buildings.push({
          minX: bx - bWidth / 2 - 1.5,
          maxX: bx + bWidth / 2 + 1.5,
          minZ: bz - bDepth / 2 - 1.5,
          maxZ: bz + bDepth / 2 + 1.5
        });
      }
    }
  }

  // Perimeter Barrier Wall
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xef4444 });
  const half = WORLD_SIZE / 2 + 10;
  [
    { x: 0, z: -half, w: WORLD_SIZE + 20, d: 4 },
    { x: 0, z: half, w: WORLD_SIZE + 20, d: 4 },
    { x: -half, z: 0, w: 4, d: WORLD_SIZE + 20 },
    { x: half, z: 0, w: 4, d: WORLD_SIZE + 20 }
  ].forEach(w => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w.w, 6, w.d), wallMat);
    mesh.position.set(w.x, 3, w.z);
    scene.add(mesh);
  });
}

function createPark(cx, cz, size) {
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x22c55e });

  for (let i = 0; i < 6; i++) {
    const tx = cx + (Math.random() - 0.5) * (size - 14);
    const tz = cz + (Math.random() - 0.5) * (size - 14);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.8, 4, 8), trunkMat);
    trunk.position.set(tx, 2.2, tz);
    trunk.castShadow = true;
    scene.add(trunk);

    const leaves = new THREE.Mesh(new THREE.ConeGeometry(3.4, 7.5, 8), leafMat);
    leaves.position.set(tx, 6.8, tz);
    leaves.castShadow = true;
    scene.add(leaves);
  }
}

// ==========================================
// 4. ANIMATED PEDESTRIANS (PEOPLE)
// ==========================================
function spawnPedestrians(count) {
  const shirtColors = [0xef4444, 0x3b82f6, 0x10b981, 0xf59e0b, 0xa855f7, 0xec4899, 0xf8fafc];
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b });

  for (let i = 0; i < count; i++) {
    const person = new THREE.Group();
    const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColors[i % shirtColors.length] });

    // Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.0, 0.4), shirtMat);
    torso.position.y = 1.4;
    torso.castShadow = true;
    person.add(torso);

    // Head
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), skinMat);
    head.position.y = 2.2;
    person.add(head);

    // Arms
    const armGeo = new THREE.BoxGeometry(0.22, 0.8, 0.22);
    const leftArm = new THREE.Mesh(armGeo, shirtMat);
    leftArm.position.set(-0.48, 1.4, 0);
    person.add(leftArm);

    const rightArm = new THREE.Mesh(armGeo, shirtMat);
    rightArm.position.set(0.48, 1.4, 0);
    person.add(rightArm);

    // Legs
    const legGeo = new THREE.BoxGeometry(0.26, 0.9, 0.26);
    const leftLeg = new THREE.Mesh(legGeo, pantsMat);
    leftLeg.position.set(-0.18, 0.45, 0);
    person.add(leftLeg);

    const rightLeg = new THREE.Mesh(legGeo, pantsMat);
    rightLeg.position.set(0.18, 0.45, 0);
    person.add(rightLeg);

    // Place along sidewalks beside roads
    const axis = i % 2 === 0 ? 'z' : 'x';
    const dir = Math.random() > 0.5 ? 1 : -1;
    const gridIndex = Math.floor((Math.random() * 8) - 4);
    const sidewalkOffset = (Math.random() > 0.5 ? 1 : -1) * (ROAD_WIDTH / 2 + 2.5);

    if (axis === 'z') {
      person.position.set(gridIndex * BLOCK_SIZE + sidewalkOffset, 0.3, (Math.random() - 0.5) * WORLD_SIZE);
      person.rotation.y = dir === 1 ? 0 : Math.PI;
    } else {
      person.position.set((Math.random() - 0.5) * WORLD_SIZE, 0.3, gridIndex * BLOCK_SIZE + sidewalkOffset);
      person.rotation.y = dir === 1 ? Math.PI / 2 : -Math.PI / 2;
    }

    scene.add(person);
    pedestrians.push({
      mesh: person,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      axis,
      dir,
      speed: 0.09 + Math.random() * 0.06,
      phase: Math.random() * Math.PI * 2
    });
  }
}

// ==========================================
// 5. PLAYER CAR, COINS & TRAFFIC
// ==========================================
function createPlayerCar() {
  playerCar = new THREE.Group();
  carBodyGroup = new THREE.Group();
  playerCar.add(carBodyGroup);

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, metalness: 0.65, roughness: 0.22 });
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.8, 4.6), bodyMat);
  chassis.position.y = 0.75;
  chassis.castShadow = true;
  carBodyGroup.add(chassis);

  const cabinMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.85, roughness: 0.1 });
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.65, 2.3), cabinMat);
  cabin.position.set(0, 1.4, -0.2);
  cabin.castShadow = true;
  carBodyGroup.add(cabin);

  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.15, 0.45), bodyMat);
  spoiler.position.set(0, 1.35, -2.1);
  carBodyGroup.add(spoiler);

  // Headlights & Taillights
  const headMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  [-0.75, 0.75].forEach(xPos => {
    const light = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.2, 0.1), headMat);
    light.position.set(xPos, 0.8, 2.31);
    carBodyGroup.add(light);
  });

  const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  [-0.75, 0.75].forEach(xPos => {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.2, 0.1), tailMat);
    tail.position.set(xPos, 0.8, -2.31);
    carBodyGroup.add(tail);
  });

  // Nitro Flames
  const flameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  [-0.55, 0.55].forEach(xPos => {
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.35, 8), flameMat);
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(xPos, 0.55, -2.85);
    flame.visible = false;
    carBodyGroup.add(flame);
    flameMeshes.push(flame);
  });

  // Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.38, 16);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 });
  [[-1.2, 0.48, 1.4], [1.2, 0.48, 1.4], [-1.2, 0.48, -1.4], [1.2, 0.48, -1.4]].forEach(pos => {
    const wheel = new THREE.Mesh(wheelGeo, wheelMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(...pos);
    playerCar.add(wheel);
    wheels.push(wheel);
  });

  scene.add(playerCar);
}

function spawnCoins(count) {
  const coinGeo = new THREE.CylinderGeometry(0.9, 0.9, 0.25, 16);
  const coinMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xca8a04,
    emissiveIntensity: 0.55,
    metalness: 0.8,
    roughness: 0.2
  });

  for (let i = 0; i < count; i++) {
    const coin = new THREE.Mesh(coinGeo, coinMat);
    coin.rotation.z = Math.PI / 2;
    placeCoinOnRoad(coin);
    scene.add(coin);
    coins.push(coin);
  }
}

function placeCoinOnRoad(coin) {
  const gridIndex = Math.floor((Math.random() * (WORLD_SIZE / BLOCK_SIZE)) - (WORLD_SIZE / BLOCK_SIZE) / 2);
  const roadCoord = gridIndex * BLOCK_SIZE;
  const randomAlong = (Math.random() - 0.5) * (WORLD_SIZE - 40);
  if (Math.random() > 0.5) {
    coin.position.set(roadCoord + (Math.random() - 0.5) * 6, 1.3, randomAlong);
  } else {
    coin.position.set(randomAlong, 1.3, roadCoord + (Math.random() - 0.5) * 6);
  }
}

function spawnTraffic(count) {
  const colors = [0xef4444, 0xf59e0b, 0x10b981, 0xa855f7, 0xec4899];
  for (let i = 0; i < count; i++) {
    const group = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.9, 4.2),
      new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.4 })
    );
    body.position.y = 0.8;
    body.castShadow = true;
    group.add(body);

    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.6, 2.0),
      new THREE.MeshStandardMaterial({ color: 0x1e293b })
    );
    roof.position.y = 1.45;
    group.add(roof);

    const axis = i % 2 === 0 ? 'z' : 'x';
    const dir = Math.random() > 0.5 ? 1 : -1;
    const gridIndex = Math.floor((Math.random() * 8) - 4);
    const laneOffset = dir * 3.5;

    if (axis === 'z') {
      group.position.set(gridIndex * BLOCK_SIZE + laneOffset, 0, (Math.random() - 0.5) * WORLD_SIZE);
      group.rotation.y = dir === 1 ? 0 : Math.PI;
    } else {
      group.position.set((Math.random() - 0.5) * WORLD_SIZE, 0, gridIndex * BLOCK_SIZE + laneOffset);
      group.rotation.y = dir === 1 ? Math.PI / 2 : -Math.PI / 2;
    }

    scene.add(group);
    trafficCars.push({ mesh: group, axis, dir, speed: 0.35 + Math.random() * 0.25 });
  }
}

// ==========================================
// 6. CONTROLS
// ==========================================
function setupControls() {
  document.getElementById('start-btn').addEventListener('click', () => {
    initAudio();
    startScreen.classList.add('hidden');
    hud.classList.remove('hidden');
    isGameRunning = true;

    const el = document.documentElement;
    if (el.requestFullscreen) {
      el.requestFullscreen().then(() => {
        if (screen.orientation && screen.orientation.lock) {
          screen.orientation.lock('landscape').catch(() => {});
        }
      }).catch(() => {});
    }
  });

  soundBtn.addEventListener('click', () => {
    initAudio();
    soundEnabled = !soundEnabled;
    soundBtn.textContent = soundEnabled ? 'SFX: ON' : 'SFX: OFF';
  });

  document.getElementById('cam-btn').addEventListener('click', () => {
    cameraMode = (cameraMode + 1) % 3;
  });

  document.getElementById('reset-btn').addEventListener('click', () => {
    car.x = 0; car.z = 0; car.speed = 0; car.angle = 0;
  });

  window.addEventListener('keydown', (e) => {
    initAudio();
    const code = e.code;
    if (code === 'KeyW' || code === 'ArrowUp') keys.forward = true;
    if (code === 'KeyS' || code === 'ArrowDown') keys.backward = true;
    if (code === 'KeyA' || code === 'ArrowLeft') keys.left = true;
    if (code === 'KeyD' || code === 'ArrowRight') keys.right = true;
    if (code === 'ShiftLeft' || code === 'ShiftRight') keys.nitro = true;
    if (code === 'Space') keys.drift = true;
    if (code === 'KeyC') cameraMode = (cameraMode + 1) % 3;
    if (code === 'KeyR') { car.x = 0; car.z = 0; car.speed = 0; car.angle = 0; }
  });

  window.addEventListener('keyup', (e) => {
    const code = e.code;
    if (code === 'KeyW' || code === 'ArrowUp') keys.forward = false;
    if (code === 'KeyS' || code === 'ArrowDown') keys.backward = false;
    if (code === 'KeyA' || code === 'ArrowLeft') keys.left = false;
    if (code === 'KeyD' || code === 'ArrowRight') keys.right = false;
    if (code === 'ShiftLeft' || code === 'ShiftRight') keys.nitro = false;
    if (code === 'Space') keys.drift = false;
  });

  bindTouch('btn-gas', 'forward');
  bindTouch('btn-brake', 'backward');
  bindTouch('btn-left', 'left');
  bindTouch('btn-right', 'right');
  bindTouch('btn-nitro', 'nitro');
}

function bindTouch(btnId, keyName) {
  const el = document.getElementById(btnId);
  if (!el) return;
  el.addEventListener('touchstart', (e) => { e.preventDefault(); initAudio(); keys[keyName] = true; });
  el.addEventListener('touchend', (e) => { e.preventDefault(); keys[keyName] = false; });
  el.addEventListener('mousedown', () => { initAudio(); keys[keyName] = true; });
  el.addEventListener('mouseup', () => { keys[keyName] = false; });
  el.addEventListener('mouseleave', () => { keys[keyName] = false; });
}

// ==========================================
// 7. PHYSICS & FULL ANIMATIONS LOOP
// ==========================================
function updateWorldAnimations(elapsed) {
  // Animate Pedestrians Walking
  pedestrians.forEach(p => {
    if (p.axis === 'z') {
      p.mesh.position.z += p.dir * p.speed;
      if (p.mesh.position.z > WORLD_SIZE / 2) p.mesh.position.z = -WORLD_SIZE / 2;
      if (p.mesh.position.z < -WORLD_SIZE / 2) p.mesh.position.z = WORLD_SIZE / 2;
    } else {
      p.mesh.position.x += p.dir * p.speed;
      if (p.mesh.position.x > WORLD_SIZE / 2) p.mesh.position.x = -WORLD_SIZE / 2;
      if (p.mesh.position.x < -WORLD_SIZE / 2) p.mesh.position.x = WORLD_SIZE / 2;
    }

    const swing = Math.sin(elapsed * 7 + p.phase) * 0.55;
    p.leftArm.rotation.x = swing;
    p.rightArm.rotation.x = -swing;
    p.leftLeg.rotation.x = -swing;
    p.rightLeg.rotation.x = swing;
    p.mesh.position.y = 0.3 + Math.abs(Math.sin(elapsed * 7 + p.phase)) * 0.08;
  });

  // Animate Coins
  coins.forEach((coin, idx) => {
    coin.rotation.y += 0.06;
    coin.position.y = 1.3 + Math.sin(elapsed * 3.5 + idx) * 0.25;
  });
}

function updatePhysics() {
  if (!isGameRunning) return;

  if (keys.nitro && car.nitro > 1 && keys.forward) {
    car.isBoosting = true;
    car.nitro = Math.max(0, car.nitro - 0.65);
  } else {
    car.isBoosting = false;
    car.nitro = Math.min(100, car.nitro + 0.18);
  }

  flameMeshes.forEach(f => {
    f.visible = car.isBoosting;
    if (car.isBoosting) f.scale.y = 0.8 + Math.random() * 0.7;
  });

  const currentMax = car.isBoosting ? car.boostMaxSpeed : car.maxSpeed;
  const currentAccel = car.isBoosting ? car.accel * 1.7 : car.accel;

  if (keys.forward) {
    car.speed = Math.min(currentMax, car.speed + currentAccel);
  } else if (keys.backward) {
    car.speed = Math.max(car.reverseMaxSpeed, car.speed - car.brakeForce);
  } else {
    car.speed *= car.friction;
    if (Math.abs(car.speed) < 0.005) car.speed = 0;
  }

  if (keys.drift) car.speed *= 0.96;

  let steerInput = 0;
  if (Math.abs(car.speed) > 0.01) {
    const reverseFactor = car.speed >= 0 ? 1 : -1;
    const turnRate = keys.drift ? car.steerSpeed * 1.45 : car.steerSpeed;
    if (keys.left) { car.angle += turnRate * reverseFactor; steerInput = -1; }
    if (keys.right) { car.angle -= turnRate * reverseFactor; steerInput = 1; }
  }

  // Body Roll & Pitch Animations
  const targetTilt = steerInput * Math.min(Math.abs(car.speed) / car.maxSpeed, 1) * 0.09;
  const targetPitch = keys.forward ? -0.04 : (keys.backward ? 0.05 : 0);
  car.tilt += (targetTilt - car.tilt) * 0.15;
  car.pitch += (targetPitch - car.pitch) * 0.12;
  carBodyGroup.rotation.z = car.tilt;
  carBodyGroup.rotation.x = car.pitch;

  const nextX = car.x + Math.sin(car.angle) * car.speed;
  const nextZ = car.z + Math.cos(car.angle) * car.speed;

  const limit = WORLD_SIZE / 2 - 2;
  let collided = (nextX < -limit || nextX > limit || nextZ < -limit || nextZ > limit);

  if (!collided) {
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (nextX > b.minX && nextX < b.maxX && nextZ > b.minZ && nextZ < b.maxZ) {
        collided = true;
        break;
      }
    }
  }

  if (!collided) {
    car.x = nextX;
    car.z = nextZ;
  } else {
    if (Math.abs(car.speed) > 0.2) playCrashSound();
    car.speed = -car.speed * 0.45;
  }

  playerCar.position.set(car.x, 0, car.z);
  playerCar.rotation.y = car.angle;
  wheels.forEach(w => { w.rotation.x += car.speed * 0.55; });

  // Traffic Cars & Collisions
  trafficCars.forEach(t => {
    if (t.axis === 'z') {
      t.mesh.position.z += t.dir * t.speed;
      if (t.mesh.position.z > WORLD_SIZE / 2) t.mesh.position.z = -WORLD_SIZE / 2;
      if (t.mesh.position.z < -WORLD_SIZE / 2) t.mesh.position.z = WORLD_SIZE / 2;
    } else {
      t.mesh.position.x += t.dir * t.speed;
      if (t.mesh.position.x > WORLD_SIZE / 2) t.mesh.position.x = -WORLD_SIZE / 2;
      if (t.mesh.position.x < -WORLD_SIZE / 2) t.mesh.position.x = WORLD_SIZE / 2;
    }

    const dx = car.x - t.mesh.position.x;
    const dz = car.z - t.mesh.position.z;
    if (Math.hypot(dx, dz) < 3.4) {
      if (Math.abs(car.speed) > 0.2) playCrashSound();
      car.speed = -car.speed * 0.6;
      car.x += dx * 0.35;
      car.z += dz * 0.35;
    }
  });

  // Coin Collection
  coins.forEach(coin => {
    if (Math.hypot(car.x - coin.position.x, car.z - coin.position.z) < 2.8) {
      playCoinSound();
      coinCount++;
      score += 100;
      car.nitro = Math.min(100, car.nitro + 25);
      placeCoinOnRoad(coin);
    }
  });

  if (Math.abs(car.speed) > 0.1) score += Math.abs(car.speed) * 0.5;

  scoreVal.textContent = Math.floor(score);
  coinsVal.textContent = coinCount;
  speedVal.textContent = Math.round(Math.abs(car.speed) * 115);
  nitroFill.style.width = `${car.nitro}%`;

  updateEngineAudio();
}

function updateCamera() {
  if (!isGameRunning) {
    const t = Date.now() * 0.0005;
    camera.position.set(Math.sin(t) * 14, 6, Math.cos(t) * 14);
    camera.lookAt(0, 1, 0);
    return;
  }

  if (cameraMode === 0) {
    const dist = car.isBoosting ? 11.8 : 9.6;
    const targetX = car.x - Math.sin(car.angle) * dist;
    const targetZ = car.z - Math.cos(car.angle) * dist;
    camera.position.lerp(new THREE.Vector3(targetX, 4.5, targetZ), 0.14);
    camera.lookAt(car.x + Math.sin(car.angle) * 8, 1.3, car.z + Math.cos(car.angle) * 8);
  } else if (cameraMode === 1) {
    camera.position.set(car.x + Math.sin(car.angle) * 0.8, 1.85, car.z + Math.cos(car.angle) * 0.8);
    camera.lookAt(car.x + Math.sin(car.angle) * 20, 1.5, car.z + Math.cos(car.angle) * 20);
  } else {
    camera.position.lerp(new THREE.Vector3(car.x, 34, car.z - 22), 0.12);
    camera.lookAt(car.x, 0, car.z + 6);
  }
}

function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

function animate() {
  requestAnimationFrame(animate);
  const elapsed = clock.getElapsedTime();
  updateWorldAnimations(elapsed);
  updatePhysics();
  updateCamera();
  renderer.render(scene, camera);
}

init();
