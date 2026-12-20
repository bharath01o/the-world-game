// ==========================================
// APEX 3D - OPEN WORLD DRIVING SIMULATOR
// ==========================================

let scene, camera, renderer;
let playerCar, wheels = [], flameMeshes = [];
let buildings = [], coins = [], trafficCars = [];
let isGameRunning = false;
let score = 0;
let coinCount = 0;
let cameraMode = 0; // 0: Chase, 1: Hood, 2: Far Overhead

// World Dimensions
const WORLD_SIZE = 800;
const BLOCK_SIZE = 80;
const ROAD_WIDTH = 16;

// Car Physics State
const car = {
  x: 0,
  z: 0,
  speed: 0,
  maxSpeed: 1.65,
  boostMaxSpeed: 2.55,
  reverseMaxSpeed: -0.65,
  accel: 0.032,
  brakeForce: 0.065,
  friction: 0.982,
  angle: 0,
  steerSpeed: 0.042,
  nitro: 100,
  isBoosting: false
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

// Initialize 3D Scene
function init() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0f172a);
  scene.fog = new THREE.FogExp2(0x0f172a, 0.0042);

  camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 600);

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
  spawnTraffic(18);
  setupControls();

  window.addEventListener('resize', onWindowResize);
  animate();
}

function setupLights() {
  const ambientLight = new THREE.AmbientLight(0x94a3b8, 0.85);
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0xf8fafc, 1.15);
  dirLight.position.set(120, 220, 100);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 2048;
  dirLight.shadow.mapSize.height = 2048;
  dirLight.shadow.camera.near = 10;
  dirLight.shadow.camera.far = 600;
  const d = 220;
  dirLight.shadow.camera.left = -d;
  dirLight.shadow.camera.right = d;
  dirLight.shadow.camera.top = d;
  dirLight.shadow.camera.bottom = -d;
  scene.add(dirLight);
}

// Build City Grid, Roads, Buildings, Trees & Boundary Walls
function buildOpenWorld() {
  // Base Grass / Terrain
  const groundGeo = new THREE.PlaneGeometry(WORLD_SIZE + 200, WORLD_SIZE + 200);
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.9 });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const roadMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 });

  // Grid Roads
  for (let pos = -WORLD_SIZE / 2; pos <= WORLD_SIZE / 2; pos += BLOCK_SIZE) {
    // North-South Road
    const roadNS = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, WORLD_SIZE), roadMat);
    roadNS.rotation.x = -Math.PI / 2;
    roadNS.position.set(pos, 0.03, 0);
    roadNS.receiveShadow = true;
    scene.add(roadNS);

    // East-West Road
    const roadEW = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_SIZE, ROAD_WIDTH), roadMat);
    roadEW.rotation.x = -Math.PI / 2;
    roadEW.position.set(0, 0.035, pos);
    roadEW.receiveShadow = true;
    scene.add(roadEW);

    // Dashed Center Lines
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
  }

  // City Blocks: Buildings & Trees
  const buildingColors = [0x334155, 0x1e3a8a, 0x312e81, 0x374151, 0x0f766e, 0x4c1d95];
  const winMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  for (let bx = -WORLD_SIZE / 2 + BLOCK_SIZE / 2; bx < WORLD_SIZE / 2; bx += BLOCK_SIZE) {
    for (let bz = -WORLD_SIZE / 2 + BLOCK_SIZE / 2; bz < WORLD_SIZE / 2; bz += BLOCK_SIZE) {
      // Leave center spawn intersection clear
      if (Math.abs(bx) < 50 && Math.abs(bz) < 50) continue;

      // Sidewalk pad
      const padSize = BLOCK_SIZE - ROAD_WIDTH - 2;
      const pad = new THREE.Mesh(new THREE.BoxGeometry(padSize, 0.3, padSize), sidewalkMat);
      pad.position.set(bx, 0.15, bz);
      pad.receiveShadow = true;
      scene.add(pad);

      // Randomly create either a Park Block or Skyscraper Block
      if ((Math.abs(bx + bz)) % 160 === 0) {
        createPark(bx, bz, padSize);
      } else {
        const bWidth = 22 + Math.random() * 18;
        const bDepth = 22 + Math.random() * 18;
        const bHeight = 20 + Math.random() * 55;
        const color = buildingColors[Math.floor(Math.random() * buildingColors.length)];

        const bMat = new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.2 });
        const building = new THREE.Mesh(new THREE.BoxGeometry(bWidth, bHeight, bDepth), bMat);
        building.position.set(bx, bHeight / 2 + 0.3, bz);
        building.castShadow = true;
        building.receiveShadow = true;
        scene.add(building);

        // Glowing Roof Trim
        const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(bWidth + 0.4, 0.8, bDepth + 0.4), winMat);
        roofTrim.position.set(bx, bHeight + 0.3, bz);
        scene.add(roofTrim);

        // Store collider box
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
  const walls = [
    { x: 0, z: -half, w: WORLD_SIZE + 20, d: 4 },
    { x: 0, z: half, w: WORLD_SIZE + 20, d: 4 },
    { x: -half, z: 0, w: 4, d: WORLD_SIZE + 20 },
    { x: half, z: 0, w: 4, d: WORLD_SIZE + 20 }
  ];
  walls.forEach(w => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w.w, 6, w.d), wallMat);
    mesh.position.set(w.x, 3, w.z);
    scene.add(mesh);
  });
}

function createPark(cx, cz, size) {
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x22c55e });

  for (let i = 0; i < 6; i++) {
    const tx = cx + (Math.random() - 0.5) * (size - 12);
    const tz = cz + (Math.random() - 0.5) * (size - 12);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.8, 4, 8), trunkMat);
    trunk.position.set(tx, 2.2, tz);
    trunk.castShadow = true;
    scene.add(trunk);

    const leaves = new THREE.Mesh(new THREE.ConeGeometry(3.2, 7, 8), leafMat);
    leaves.position.set(tx, 6.5, tz);
    leaves.castShadow = true;
    scene.add(leaves);
  }
}

// Build Player Sports Car
function createPlayerCar() {
  playerCar = new THREE.Group();

  // Chassis
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, metalness: 0.6, roughness: 0.25 });
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.8, 4.6), bodyMat);
  chassis.position.y = 0.75;
  chassis.castShadow = true;
  playerCar.add(chassis);

  // Cabin
  const cabinMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8, roughness: 0.1 });
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.65, 2.3), cabinMat);
  cabin.position.set(0, 1.4, -0.2);
  cabin.castShadow = true;
  playerCar.add(cabin);

  // Spoiler
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.15, 0.45), bodyMat);
  spoiler.position.set(0, 1.35, -2.1);
  playerCar.add(spoiler);

  // Headlights
  const headMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  [-0.75, 0.75].forEach(xPos => {
    const light = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.2, 0.1), headMat);
    light.position.set(xPos, 0.8, 2.31);
    playerCar.add(light);
  });

  // Taillights
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  [-0.75, 0.75].forEach(xPos => {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.2, 0.1), tailMat);
    tail.position.set(xPos, 0.8, -2.31);
    playerCar.add(tail);
  });

  // Nitro Exhaust Flames
  const flameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  [-0.55, 0.55].forEach(xPos => {
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.2, 8), flameMat);
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(xPos, 0.55, -2.8);
    flame.visible = false;
    playerCar.add(flame);
    flameMeshes.push(flame);
  });

  // 4 Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.38, 16);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 });
  const wheelPositions = [
    [-1.2, 0.48, 1.4],
    [1.2, 0.48, 1.4],
    [-1.2, 0.48, -1.4],
    [1.2, 0.48, -1.4]
  ];

  wheelPositions.forEach(pos => {
    const wheel = new THREE.Mesh(wheelGeo, wheelMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(...pos);
    playerCar.add(wheel);
    wheels.push(wheel);
  });

  scene.add(playerCar);
}

// Collectible Coins Across Roads
function spawnCoins(count) {
  const coinGeo = new THREE.CylinderGeometry(0.9, 0.9, 0.25, 16);
  const coinMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xca8a04,
    emissiveIntensity: 0.5,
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
    coin.position.set(roadCoord + (Math.random() - 0.5) * 6, 1.2, randomAlong);
  } else {
    coin.position.set(randomAlong, 1.2, roadCoord + (Math.random() - 0.5) * 6);
  }
}

// Autonomous Traffic Cars
function spawnTraffic(count) {
  const colors = [0xef4444, 0xf59e0b, 0x10b981, 0xa855f7, 0xec4899];

  for (let i = 0; i < count; i++) {
    const group = new THREE.Group();
    const color = colors[i % colors.length];
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.9, 4.2),
      new THREE.MeshStandardMaterial({ color, roughness: 0.4 })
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
    trafficCars.push({
      mesh: group,
      axis,
      dir,
      speed: 0.35 + Math.random() * 0.25
    });
  }
}

// Controls Setup (Keyboard + Touch + Landscape Fullscreen Lock)
function setupControls() {
  document.getElementById('start-btn').addEventListener('click', () => {
    startScreen.classList.add('hidden');
    hud.classList.remove('hidden');
    isGameRunning = true;

    // Request fullscreen & lock to landscape on supported mobile browsers
    const el = document.documentElement;
    if (el.requestFullscreen) {
      el.requestFullscreen().then(() => {
        if (screen.orientation && screen.orientation.lock) {
          screen.orientation.lock('landscape').catch(() => {});
        }
      }).catch(() => {});
    }
  });

  document.getElementById('cam-btn').addEventListener('click', () => {
    cameraMode = (cameraMode + 1) % 3;
  });

  document.getElementById('reset-btn').addEventListener('click', resetCar);

  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (code === 'KeyW' || code === 'ArrowUp') keys.forward = true;
    if (code === 'KeyS' || code === 'ArrowDown') keys.backward = true;
    if (code === 'KeyA' || code === 'ArrowLeft') keys.left = true;
    if (code === 'KeyD' || code === 'ArrowRight') keys.right = true;
    if (code === 'ShiftLeft' || code === 'ShiftRight') keys.nitro = true;
    if (code === 'Space') keys.drift = true;
    if (code === 'KeyC') cameraMode = (cameraMode + 1) % 3;
    if (code === 'KeyR') resetCar();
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

  // Mobile Touch Bindings
  bindTouch('btn-gas', 'forward');
  bindTouch('btn-brake', 'backward');
  bindTouch('btn-left', 'left');
  bindTouch('btn-right', 'right');
  bindTouch('btn-nitro', 'nitro');
}

function bindTouch(btnId, keyName) {
  const el = document.getElementById(btnId);
  if (!el) return;
  el.addEventListener('touchstart', (e) => { e.preventDefault(); keys[keyName] = true; });
  el.addEventListener('touchend', (e) => { e.preventDefault(); keys[keyName] = false; });
  el.addEventListener('mousedown', () => { keys[keyName] = true; });
  el.addEventListener('mouseup', () => { keys[keyName] = false; });
  el.addEventListener('mouseleave', () => { keys[keyName] = false; });
}

function resetCar() {
  car.x = 0;
  car.z = 0;
  car.speed = 0;
  car.angle = 0;
}

// Physics & Game Loop Update
function updatePhysics() {
  if (!isGameRunning) return;

  // Nitro Boost Logic
  if (keys.nitro && car.nitro > 1 && keys.forward) {
    car.isBoosting = true;
    car.nitro = Math.max(0, car.nitro - 0.65);
  } else {
    car.isBoosting = false;
    car.nitro = Math.min(100, car.nitro + 0.18);
  }

  flameMeshes.forEach(f => {
    f.visible = car.isBoosting;
    if (car.isBoosting) {
      f.scale.y = 0.8 + Math.random() * 0.6;
    }
  });

  const currentMax = car.isBoosting ? car.boostMaxSpeed : car.maxSpeed;
  const currentAccel = car.isBoosting ? car.accel * 1.7 : car.accel;

  // Acceleration & Braking
  if (keys.forward) {
    car.speed = Math.min(currentMax, car.speed + currentAccel);
  } else if (keys.backward) {
    car.speed = Math.max(car.reverseMaxSpeed, car.speed - car.brakeForce);
  } else {
    car.speed *= car.friction;
    if (Math.abs(car.speed) < 0.005) car.speed = 0;
  }

  // Handbrake Drift
  if (keys.drift) {
    car.speed *= 0.96;
  }

  // Steering (only when moving)
  if (Math.abs(car.speed) > 0.01) {
    const reverseFactor = car.speed >= 0 ? 1 : -1;
    const turnRate = keys.drift ? car.steerSpeed * 1.45 : car.steerSpeed;
    if (keys.left) car.angle += turnRate * reverseFactor;
    if (keys.right) car.angle -= turnRate * reverseFactor;
  }

  // Proposed Next Position
  const nextX = car.x + Math.sin(car.angle) * car.speed;
  const nextZ = car.z + Math.cos(car.angle) * car.speed;

  // World Boundary Collision
  const limit = WORLD_SIZE / 2 - 2;
  let collided = false;
  if (nextX < -limit || nextX > limit || nextZ < -limit || nextZ > limit) {
    collided = true;
  }

  // Building AABB Collision Check
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    if (nextX > b.minX && nextX < b.maxX && nextZ > b.minZ && nextZ < b.maxZ) {
      collided = true;
      break;
    }
  }

  if (!collided) {
    car.x = nextX;
    car.z = nextZ;
  } else {
    car.speed = -car.speed * 0.45; // Bounce back
  }

  // Apply Transform to Player Car
  playerCar.position.set(car.x, 0, car.z);
  playerCar.rotation.y = car.angle;

  // Spin Wheels
  wheels.forEach(w => {
    w.rotation.x += car.speed * 0.5;
  });

  // Update Traffic Cars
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

    // Traffic Collision
    const dx = car.x - t.mesh.position.x;
    const dz = car.z - t.mesh.position.z;
    if (Math.hypot(dx, dz) < 3.4) {
      car.speed = -car.speed * 0.6;
      car.x += dx * 0.35;
      car.z += dz * 0.35;
    }
  });

  // Coin Collection & Rotation
  coins.forEach(coin => {
    coin.rotation.y += 0.05;
    if (Math.hypot(car.x - coin.position.x, car.z - coin.position.z) < 2.8) {
      coinCount++;
      score += 100;
      car.nitro = Math.min(100, car.nitro + 25);
      placeCoinOnRoad(coin);
    }
  });

  // Distance Score & HUD Updates
  if (Math.abs(car.speed) > 0.1) {
    score += Math.abs(car.speed) * 0.5;
  }

  scoreVal.textContent = Math.floor(score);
  coinsVal.textContent = coinCount;
  speedVal.textContent = Math.round(Math.abs(car.speed) * 115);
  nitroFill.style.width = `${car.nitro}%`;
}

// Smooth Multi-Mode Camera Follow
function updateCamera() {
  if (!isGameRunning) {
    // Orbit camera around car on start screen
    const t = Date.now() * 0.0005;
    camera.position.set(Math.sin(t) * 14, 6, Math.cos(t) * 14);
    camera.lookAt(0, 1, 0);
    return;
  }

  if (cameraMode === 0) {
    // Dynamic Chase Camera
    const dist = car.isBoosting ? 11.5 : 9.5;
    const targetX = car.x - Math.sin(car.angle) * dist;
    const targetZ = car.z - Math.cos(car.angle) * dist;
    camera.position.lerp(new THREE.Vector3(targetX, 4.4, targetZ), 0.14);
    camera.lookAt(
      car.x + Math.sin(car.angle) * 8,
      1.3,
      car.z + Math.cos(car.angle) * 8
    );
  } else if (cameraMode === 1) {
    // Hood / First-Person Camera
    camera.position.set(
      car.x + Math.sin(car.angle) * 0.8,
      1.85,
      car.z + Math.cos(car.angle) * 0.8
    );
    camera.lookAt(
      car.x + Math.sin(car.angle) * 20,
      1.5,
      car.z + Math.cos(car.angle) * 20
    );
  } else {
    // High Aerial Open-World View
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
  updatePhysics();
  updateCamera();
  renderer.render(scene, camera);
}

// Boot Game
init();
