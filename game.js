
import * as THREE from "three";

/* =========================================================
   INDIA EXPLORER — THIRD PERSON WALKING GAME
   Bengaluru-inspired procedural 3D environment
   No Google Maps API key required
========================================================= */

const mount = document.getElementById("game");
const statusEl = document.getElementById("status");
const startScreen = document.getElementById("startScreen");
const startButton = document.getElementById("startButton");

// SCENE
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fc5d6);
scene.fog = new THREE.Fog(0x9fc5d6, 65, 230);

// CAMERA
const camera = new THREE.PerspectiveCamera(
    65, innerWidth / innerHeight, 0.1, 500
);
camera.position.set(0, 5, 9);

// RENDERER
const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance"
});

renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

mount.appendChild(renderer.domElement);

// LIGHTING
const hemi = new THREE.HemisphereLight(
    0xdceeff, 0x66704d, 2.0
);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xffe4bd, 3.0);
sun.position.set(-45, 75, 35);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -100;
sun.shadow.camera.right = 100;
sun.shadow.camera.top = 100;
sun.shadow.camera.bottom = -100;
scene.add(sun);

// MATERIALS
const mat = (color, roughness = 0.9) =>
    new THREE.MeshStandardMaterial({ color, roughness });

const grassMat = mat(0x657b4d);
const roadMat = mat(0x30363a);
const sidewalkMat = mat(0xaaa99e);
const stoneMat = mat(0xb9a98c);
const paleStone = mat(0xd0c1a1);
const darkStone = mat(0x796c57);

const glassMat = new THREE.MeshStandardMaterial({
    color: 0x385967,
    roughness: 0.25,
    metalness: 0.35
});

const leafMat = mat(0x315b39);
const trunkMat = mat(0x59402b);
const whiteLineMat = mat(0xe8e3c9);
const playerCloth = mat(0x147ca5);
const playerDark = mat(0x17232d);
const skinMat = mat(0xb97c56);
const shoeMat = mat(0x171b20);

// HELPER: BOX
function box(
    parent, w, h, d, material,
    x, y, z, cast = true, receive = true
) {
    const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        material
    );

    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    parent.add(mesh);

    return mesh;
}

// HELPER: CYLINDER
function cylinder(
    parent, rt, rb, h, material,
    x, y, z, segments = 12
) {
    const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(rt, rb, h, segments),
        material
    );

    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);

    return mesh;
}

// GROUND
const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(420, 420),
    grassMat
);

ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.08;
ground.receiveShadow = true;
scene.add(ground);

// ROADS
box(scene, 26, 0.12, 210, roadMat, 0, 0, 0, false);
box(scene, 4, 0.18, 210, sidewalkMat, -15, 0.02, 0, false);
box(scene, 4, 0.18, 210, sidewalkMat, 15, 0.02, 0, false);

box(scene, 210, 0.12, 18, roadMat, 0, 0.01, -42);
box(scene, 210, 0.18, 3, sidewalkMat, 0, 0.03, -52);
box(scene, 210, 0.18, 3, sidewalkMat, 0, 0.03, -32);

// ROAD MARKINGS
for (let z = -100; z < 100; z += 12) {
    box(
        scene, 0.22, 0.025, 5.5,
        whiteLineMat, 0, 0.085, z, false, false
    );
}

for (let x = -100; x < 100; x += 14) {
    box(
        scene, 5, 0.025, 0.18,
        whiteLineMat, x, 0.085, -42, false, false
    );
}

// VIDHANA SOUDHA-INSPIRED BUILDING
const landmark = new THREE.Group();
landmark.position.set(0, 0, -78);
scene.add(landmark);

// BASE
box(landmark, 62, 2.1, 28, darkStone, 0, 1.05, 0);
box(landmark, 58, 1.4, 25, paleStone, 0, 2.8, 0);

// STEPS
for (let i = 0; i < 5; i++) {
    box(
        landmark,
        17 + i * 3,
        0.35,
        3,
        stoneMat,
        0,
        0.25 + i * 0.32,
        17 + i * 1.2
    );
}

// MAIN BUILDING
box(landmark, 43, 17, 17, paleStone, 0, 12, -1);
box(landmark, 49, 2, 19, stoneMat, 0, 21, -1);
box(landmark, 45, 1, 18, paleStone, 0, 22.3, -1);

// BUILDING WINGS
box(landmark, 16, 12, 15, paleStone, -29, 9.5, 0);
box(landmark, 16, 12, 15, paleStone, 29, 9.5, 0);

box(landmark, 18, 1.5, 17, stoneMat, -29, 16, 0);
box(landmark, 18, 1.5, 17, stoneMat, 29, 16, 0);

// FRONT COLUMNS
for (let x = -19; x <= 19; x += 4.2) {
    cylinder(
        landmark, 0.58, 0.72, 12.5,
        paleStone, x, 9.5, 8.1, 16
    );

    cylinder(
        landmark, 0.82, 0.82, 0.55,
        stoneMat, x, 3.2, 8.1, 16
    );

    cylinder(
        landmark, 0.82, 0.82, 0.55,
        stoneMat, x, 15.8, 8.1, 16
    );
}

box(landmark, 44, 1, 1.2, stoneMat, 0, 16.2, 8.1);

// WINDOWS
for (let x = -18; x <= 18; x += 6) {
    box(
        landmark, 2.1, 4.1, 0.18,
        glassMat, x, 11.3, 7.65, false
    );

    box(
        landmark, 2.6, 0.35, 0.25,
        darkStone, x, 13.55, 7.6, false
    );
}

// CENTRAL DOME
cylinder(
    landmark, 6.8, 7.8, 2,
    stoneMat, 0, 24, -1, 32
);

const dome = new THREE.Mesh(
    new THREE.SphereGeometry(
        7, 32, 18, 0, Math.PI * 2, 0, Math.PI / 2
    ),
    paleStone
);

dome.position.set(0, 25, -1);
dome.scale.y = 0.72;
dome.castShadow = true;
landmark.add(dome);

cylinder(
    landmark, 0.38, 0.55, 4.2,
    darkStone, 0, 32.2, -1, 16
);

const finial = new THREE.Mesh(
    new THREE.SphereGeometry(0.75, 16, 12),
    stoneMat
);

finial.position.set(0, 34.5, -1);
landmark.add(finial);

// CORNER DOMES
for (const x of [-27, 27]) {
    const d = new THREE.Mesh(
        new THREE.SphereGeometry(
            3.1, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2
        ),
        paleStone
    );

    d.position.set(x, 17.2, -1);
    d.scale.y = 0.75;
    d.castShadow = true;
    landmark.add(d);

    cylinder(
        landmark, 0.2, 0.28, 1.8,
        darkStone, x, 19.2, -1, 12
    );
}

// BUILDING SIGN
function makeSign(text, x, y, z, width = 20) {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 180;

    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#243a32";
    ctx.fillRect(0, 0, 1024, 180);

    ctx.strokeStyle = "#d6c59e";
    ctx.lineWidth = 12;
    ctx.strokeRect(8, 8, 1008, 164);

    ctx.fillStyle = "#f2e5c4";
    ctx.font = "bold 66px Georgia";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 512, 92);

    const texture = new THREE.CanvasTexture(canvas);

    const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(width, width * 0.176),
        new THREE.MeshBasicMaterial({ map: texture })
    );

    sign.position.set(x, y, z);
    landmark.add(sign);
}

makeSign("VIDHANA SOUDHA", 0, 18.5, 9, 22);

// TREES
function addTree(x, z, scale = 1) {
    const g = new THREE.Group();

    g.position.set(x, 0, z);
    g.scale.setScalar(scale);
    scene.add(g);

    cylinder(g, 0.35, 0.48, 4.2, trunkMat, 0, 2.1, 0, 10);

    const crown = new THREE.Mesh(
        new THREE.SphereGeometry(2.5, 12, 10),
        leafMat
    );

    crown.position.set(0, 5, 0);
    crown.scale.set(1.15, 1, 1);
    crown.castShadow = true;
    g.add(crown);

    const crown2 = new THREE.Mesh(
        new THREE.SphereGeometry(1.7, 12, 10),
        mat(0x416b42)
    );

    crown2.position.set(1.2, 5.5, 0.3);
    crown2.castShadow = true;
    g.add(crown2);
}

for (let z = -100; z <= 65; z += 17) {
    addTree(-22, z, 1);
    addTree(22, z + 5, 0.9);
}

for (let x = -90; x <= 90; x += 18) {
    addTree(x, -58, 0.85);
    addTree(x, -20, 0.8);
}

// CITY BUILDINGS
const buildingColors = [
    0x9b9a8c,
    0xc0b7a2,
    0x8d9b9c,
    0xb4a48d,
    0x7f9291,
    0xc5c0b0
];

function cityBlock(x, z, w, h, d, color) {
    const group = new THREE.Group();

    group.position.set(x, 0, z);
    scene.add(group);

    box(
        group, w, h, d,
        mat(color), 0, h / 2, 0
    );

    for (let yy = 2.5; yy < h - 1; yy += 3.3) {
        for (let xx = -w / 2 + 2; xx < w / 2 - 1; xx += 3.2) {
            box(
                group, 1.25, 1.45, 0.08,
                glassMat, xx, yy, d / 2 + 0.045, false
            );
        }
    }

    box(
        group, w + 0.5, 0.45, d + 0.5,
        darkStone, 0, h + 0.2, 0, false
    );
}

for (let i = 0; i < 18; i++) {
    const z = -115 + i * 13;

    if (z > -68 && z < -20) continue;

    cityBlock(
        -43 - (i % 3) * 7,
        z,
        12 + (i % 2) * 4,
        9 + (i % 4) * 3,
        11,
        buildingColors[i % buildingColors.length]
    );

    cityBlock(
        43 + (i % 2) * 8,
        z + 4,
        13,
        10 + (i % 5) * 2.5,
        12,
        buildingColors[(i + 2) % buildingColors.length]
    );
}

// STREET LIGHTS
function addLamp(x, z) {
    cylinder(
        scene, 0.09, 0.12, 6,
        darkStone, x, 3, z, 8
    );

    box(
        scene, 1.4, 0.12, 0.12,
        darkStone,
        x + (x < 0 ? 0.6 : -0.6),
        5.7, z
    );

    const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xffe6a8 })
    );

    bulb.position.set(
        x + (x < 0 ? 1.2 : -1.2),
        5.6,
        z
    );

    scene.add(bulb);
}

for (let z = -90; z < 70; z += 24) {
    addLamp(-17.5, z);
    addLamp(17.5, z);
}

// PLAYER CHARACTER
const player = new THREE.Group();
scene.add(player);
player.position.set(0, 0, 14);

const visual = new THREE.Group();
player.add(visual);

// BODY
const torso = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.48, 0.9, 5, 10),
    playerCloth
);

torso.position.y = 1.65;
torso.castShadow = true;
visual.add(torso);

// WAIST
const waist = new THREE.Mesh(
    new THREE.BoxGeometry(0.72, 0.35, 0.42),
    playerDark
);

waist.position.y = 1.05;
waist.castShadow = true;
visual.add(waist);

// HEAD
const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.34, 18, 14),
    skinMat
);

head.position.y = 2.65;
head.castShadow = true;
visual.add(head);

// HAIR
const hair = new THREE.Mesh(
    new THREE.SphereGeometry(
        0.35, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2
    ),
    playerDark
);

hair.position.y = 2.76;
visual.add(hair);

// ARMS AND LEGS
function limb(radius, length, material, x, y) {
    const pivot = new THREE.Group();

    pivot.position.set(x, y, 0);

    const mesh = new THREE.Mesh(
        new THREE.CapsuleGeometry(radius, length, 4, 8),
        material
    );

    mesh.position.y = -length * 0.35;
    mesh.castShadow = true;

    pivot.add(mesh);
    visual.add(pivot);

    return pivot;
}

const leftArm = limb(0.16, 0.72, playerCloth, -0.62, 2.05);
const rightArm = limb(0.16, 0.72, playerCloth, 0.62, 2.05);

const leftLeg = limb(0.19, 0.78, playerDark, -0.25, 0.95);
const rightLeg = limb(0.19, 0.78, playerDark, 0.25, 0.95);

box(visual, 0.34, 0.16, 0.55, shoeMat, -0.25, 0.12, 0.12);
box(visual, 0.34, 0.16, 0.55, shoeMat, 0.25, 0.12, 0.12);

// GAME VARIABLES
const keys = Object.create(null);

let started = false;
let yaw = 0;
let pitch = 0.12;
let verticalVelocity = 0;
let grounded = true;
let isRunning = false;

let joystickX = 0;
let joystickY = 0;

let dragActive = false;
let lastPointerX = 0;
let lastPointerY = 0;
let runTouch = false;

const clock = new THREE.Clock();

// THIRD-PERSON CAMERA
function updateCamera(dt) {
    const target = player.position.clone().add(
        new THREE.Vector3(0, 1.8, 0)
    );

    const distance = 7.2;
    const horizontal = Math.cos(pitch) * distance;

    const offset = new THREE.Vector3(
        Math.sin(yaw) * horizontal,
        2.4 + Math.sin(pitch) * distance,
        Math.cos(yaw) * horizontal
    );

    const desired = target.clone().add(offset);

    camera.position.lerp(
        desired,
        1 - Math.pow(0.001, dt)
    );

    camera.lookAt(target);
}

// PLAYER INPUT
function getInput() {
    let forward = 0;
    let side = 0;

    if (keys.KeyW || keys.ArrowUp) forward += 1;
    if (keys.KeyS || keys.ArrowDown) forward -= 1;
    if (keys.KeyD || keys.ArrowRight) side += 1;
    if (keys.KeyA || keys.ArrowLeft) side -= 1;

    forward += -joystickY;
    side += joystickX;

    const length = Math.hypot(forward, side);

    if (length > 1) {
        forward /= length;
        side /= length;
    }

    return {
        forward,
        side,
        moving: length > 0.08
    };
}

// PLAYER MOVEMENT AND ANIMATION
function updatePlayer(dt, elapsed) {
    const input = getInput();

    isRunning =
        !!keys.ShiftLeft ||
        !!keys.ShiftRight ||
        runTouch;

    const speed = isRunning ? 10.2 : 5.2;

    if (input.moving) {
        const forwardAngle = yaw + Math.PI;

        const forward = new THREE.Vector3(
            Math.sin(forwardAngle), 0,
            Math.cos(forwardAngle)
        );

        const right = new THREE.Vector3(
            Math.cos(forwardAngle), 0,
            -Math.sin(forwardAngle)
        );

        const move = forward.multiplyScalar(input.forward)
            .add(right.multiplyScalar(input.side));

        if (move.lengthSq() > 0) {
            move.normalize();

            player.position.addScaledVector(
                move,
                speed * dt
            );

            const targetYaw = Math.atan2(move.x, move.z);

            const diff =
                THREE.MathUtils.euclideanModulo(
                    targetYaw - player.rotation.y + Math.PI,
                    Math.PI * 2
                ) - Math.PI;

            player.rotation.y += diff * Math.min(1, dt * 12);
        }
    }

    // PLAY AREA
    player.position.x = THREE.MathUtils.clamp(
        player.position.x, -105, 105
    );

    player.position.z = THREE.MathUtils.clamp(
        player.position.z, -135, 95
    );

    // GRAVITY
    verticalVelocity -= 22 * dt;
    player.position.y += verticalVelocity * dt;

    if (player.position.y <= 0) {
        player.position.y = 0;
        verticalVelocity = 0;
        grounded = true;
    }

    // WALKING ANIMATION
    const walking = input.moving;

    const swing = walking
        ? Math.sin(elapsed * (isRunning ? 13 : 8)) *
          (isRunning ? 0.75 : 0.48)
        : 0;

    leftLeg.rotation.x = swing;
    rightLeg.rotation.x = -swing;

    leftArm.rotation.x = -swing * 0.7;
    rightArm.rotation.x = swing * 0.7;

    torso.position.y =
        1.65 + (walking ? Math.abs(Math.sin(elapsed * 8)) * 0.035 : 0);

    visual.position.y =
        walking ? Math.abs(Math.sin(elapsed * 8)) * 0.045 : 0;
}

// JUMP
function jump() {
    if (grounded && started) {
        verticalVelocity = 8.5;
        grounded = false;
    }
}

// KEYBOARD
window.addEventListener("keydown", (e) => {
    keys[e.code] = true;

    if ([
        "Space",
        "ArrowUp",
        "ArrowDown",
        "ArrowLeft",
        "ArrowRight"
    ].includes(e.code)) {
        e.preventDefault();
    }

    if (e.code === "Space" && !e.repeat) {
        jump();
    }
});

window.addEventListener("keyup", (e) => {
    keys[e.code] = false;
});

// MOUSE CAMERA
renderer.domElement.addEventListener("click", () => {
    if (
        started &&
        matchMedia("(pointer: fine)").matches &&
        document.pointerLockElement !== renderer.domElement
    ) {
        renderer.domElement.requestPointerLock?.();
    }
});

document.addEventListener("mousemove", (e) => {
    if (!started) return;

    if (document.pointerLockElement === renderer.domElement) {
        yaw -= e.movementX * 0.0025;

        pitch = THREE.MathUtils.clamp(
            pitch + e.movementY * 0.0018,
            -0.35, 0.75
        );

    } else if (dragActive) {
        yaw -= (e.clientX - lastPointerX) * 0.006;

        pitch = THREE.MathUtils.clamp(
            pitch + (e.clientY - lastPointerY) * 0.004,
            -0.35, 0.75
        );

        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
    }
});

// TOUCH / RIGHT-CLICK CAMERA
renderer.domElement.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch") {
        dragActive = true;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;

    } else if (e.button === 2) {
        dragActive = true;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
    }
});

window.addEventListener("pointerup", () => {
    dragActive = false;
});

renderer.domElement.addEventListener("contextmenu", e => {
    e.preventDefault();
});

// MOBILE JOYSTICK
const joystick = document.getElementById("joystick");
const stick = document.getElementById("stick");

let joystickPointer = null;

function setStick(clientX, clientY) {
    const rect = joystick.getBoundingClientRect();

    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    const dx = clientX - cx;
    const dy = clientY - cy;

    const max = 36;
    const len = Math.hypot(dx, dy);
    const scale = len > max ? max / len : 1;

    const x = dx * scale;
    const y = dy * scale;

    stick.style.transform =
        `translate(${x}px, ${y}px)`;

    joystickX = x / max;
    joystickY = y / max;
}

joystick.addEventListener("pointerdown", e => {
    joystickPointer = e.pointerId;
    joystick.setPointerCapture(e.pointerId);

    setStick(e.clientX, e.clientY);
});

joystick.addEventListener("pointermove", e => {
    if (e.pointerId === joystickPointer) {
        setStick(e.clientX, e.clientY);
    }
});

function releaseJoystick(e) {
    if (e.pointerId !== joystickPointer) return;

    joystickPointer = null;
    joystickX = 0;
    joystickY = 0;

    stick.style.transform = "translate(0px, 0px)";
}

joystick.addEventListener("pointerup", releaseJoystick);
joystick.addEventListener("pointercancel", releaseJoystick);

// MOBILE JUMP
document.getElementById("jumpButton")
    .addEventListener("pointerdown", e => {
        e.preventDefault();
        jump();
    });

// MOBILE RUN
document.getElementById("runButton")
    .addEventListener("pointerdown", () => {
        runTouch = true;
    });

["pointerup", "pointercancel", "pointerleave"].forEach(evt => {
    document.getElementById("runButton")
        .addEventListener(evt, () => {
            runTouch = false;
        });
});

// START GAME
startButton.addEventListener("click", () => {
    started = true;

    startScreen.style.display = "none";

    statusEl.textContent =
        "Free roaming · Vidhana Soudha district";

    if (matchMedia("(pointer: fine)").matches) {
        renderer.domElement.requestPointerLock?.();
    }
});

// RESIZE
window.addEventListener("resize", () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();

    renderer.setSize(innerWidth, innerHeight);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
});

// MAIN GAME LOOP
function animate() {
    requestAnimationFrame(animate);

    const dt = Math.min(clock.getDelta(), 0.04);
    const elapsed = clock.elapsedTime;

    if (started) {
        updatePlayer(dt, elapsed);
        updateCamera(dt);
    } else {
        camera.lookAt(0, 5, -45);
    }

    renderer.render(scene, camera);
}

animate();

statusEl.textContent = "3D world ready";
