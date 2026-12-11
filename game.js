import * as THREE from './vendor/three.module.js';

// Real-world road map tiles are supplied by OpenStreetMap. This is a flat map
// surface with a 3D third-person avatar; it is not a photorealistic 3D city.
const START = { lat: 13.0012, lon: 77.5906 }; // Vidhana Soudha, Bengaluru
const ZOOM = 16;
const TILE_METERS = 40075016.686 * Math.cos(START.lat * Math.PI / 180) / (2 ** ZOOM);
const keys = new Set();
let originTile, playerX = 0, playerZ = 0, heading = 0, lastTime = 0;
let tileGroup, player, camera, renderer, scene;
let currentVehicle = null;
let health = 100;
let cash = 250;
const vehicles = [];
const tileMeshes = new Map();
const statusEl = document.querySelector('#status');
const coordsEl = document.querySelector('#coords');
const placeEl = document.querySelector('#place');
const healthEl = document.querySelector('#health');
const cashEl = document.querySelector('#cash');
const vehicleActionEl = document.querySelector('#vehicle-action');
const textureLoader = new THREE.TextureLoader();

function lonLatToTile(lon, lat, zoom) {
  const n = 2 ** zoom;
  const x = Math.floor((lon + 180) / 360 * n);
  const latRad = lat * Math.PI / 180;
  const y = Math.floor((1 - Math.asinh(Math.tan(latRad)) / Math.PI) / 2 * n);
  return { x, y };
}
function tileToLonLat(x, y, zoom) {
  const n = 2 ** zoom;
  const lon = x / n * 360 - 180;
  const lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))) * 180 / Math.PI;
  return { lat, lon };
}
function tileUrl(x, y) { return `https://tile.openstreetmap.org/${ZOOM}/${x}/${y}.png`; }

function makeAvatar() {
  const root = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: 0xc98f68, roughness: .8 });
  const shirt = new THREE.MeshStandardMaterial({ color: 0x13a9a0, roughness: .75 });
  const pants = new THREE.MeshStandardMaterial({ color: 0x26364d, roughness: .85 });
  const shoes = new THREE.MeshStandardMaterial({ color: 0x171b22, roughness: .8 });
  const sphere = (r, mat, x,y,z, sx=1,sy=1,sz=1) => { const m=new THREE.Mesh(new THREE.SphereGeometry(r,16,12),mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;root.add(m);return m; };
  const capsule = (radius,length,mat,x,y,z) => { const m=new THREE.Mesh(new THREE.CapsuleGeometry(radius,length,4,8),mat);m.position.set(x,y,z);m.castShadow=true;root.add(m);return m; };
  capsule(.27,.55,shirt,0,1.05,0);
  sphere(.22,skin,0,1.72,0,1,1.08,.95);
  // simple hair cap
  const hair = new THREE.Mesh(new THREE.SphereGeometry(.225,16,10,0,Math.PI*2,0,Math.PI*.55),new THREE.MeshStandardMaterial({color:0x202027}));hair.position.set(0,1.79,-.01);root.add(hair);
  capsule(.105,.55,pants,-.14,.48,0); capsule(.105,.55,pants,.14,.48,0);
  const armL=capsule(.085,.5,shirt,-.34,1.08,0); armL.rotation.z=-.16;
  const armR=capsule(.085,.5,shirt,.34,1.08,0); armR.rotation.z=.16;
  sphere(.105,shoes,-.14,.13,.04,1,.55,1.4); sphere(.105,shoes,.14,.13,.04,1,.55,1.4);
  root.userData.limbs=[armL,armR];
  return root;
}

function makeVehicle(color) {
  const root = new THREE.Group();
  const bodyMaterial = new THREE.MeshStandardMaterial({ color, roughness: .6, metalness: .15 });
  const glassMaterial = new THREE.MeshStandardMaterial({ color: 0x172838, roughness: .25, metalness: .3 });
  const tireMaterial = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: .85 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(2.4, .7, 4.4), bodyMaterial);
  body.position.y = .65;
  body.castShadow = true;
  root.add(body);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.05, .75, 2.2), glassMaterial);
  cabin.position.set(0, 1.28, -.35);
  cabin.castShadow = true;
  root.add(cabin);

  for (const x of [-1.22, 1.22]) {
    for (const z of [-1.35, 1.35]) {
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(.38, .38, .22, 16), tireMaterial);
      tire.position.set(x, .48, z);
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true;
      root.add(tire);
    }
  }

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.7, 24),
    new THREE.MeshBasicMaterial({ color: 0x18232b, transparent: true, opacity: .22 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = .03;
  root.add(shadow);
  root.userData.heading = 0;
  return root;
}

function addTile(tx, ty) {
  const key = `${tx},${ty}`;
  if (tileMeshes.has(key)) return;
  const geometry = new THREE.PlaneGeometry(TILE_METERS, TILE_METERS);
  const material = new THREE.MeshBasicMaterial({ color: 0xd8ddd8 });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.x = -Math.PI/2;
  mesh.position.set((tx-originTile.x)*TILE_METERS, -0.035, (originTile.y-ty)*TILE_METERS);
  mesh.receiveShadow = true;
  tileGroup.add(mesh);
  tileMeshes.set(key, mesh);
  textureLoader.load(tileUrl(tx,ty), tex => {
    tex.colorSpace = THREE.SRGBColorSpace;
    material.map = tex; material.color.set(0xffffff); material.needsUpdate = true;
  }, undefined, () => { material.color.set(0xd4d8d1); });
}
function rebuildTiles() {
  for (const mesh of tileMeshes.values()) { tileGroup.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); }
  tileMeshes.clear();
  for(let dx=-2;dx<=2;dx++) for(let dy=-2;dy<=2;dy++) addTile(originTile.x+dx,originTile.y+dy);
}
function currentLatLon() {
  const center = tileToLonLat(originTile.x + 0.5, originTile.y + 0.5, ZOOM);
  const lat = center.lat + (playerZ / 111320);
  const lon = center.lon + (playerX / (111320*Math.cos(center.lat*Math.PI/180)));
  return {lat,lon};
}
function updateReadout() {
  const p=currentLatLon();
  coordsEl.textContent=`${Math.abs(p.lat).toFixed(5)}° ${p.lat>=0?'N':'S'}, ${Math.abs(p.lon).toFixed(5)}° ${p.lon>=0?'E':'W'}`;
  const dLat=p.lat-START.lat, dLon=p.lon-START.lon;
  if(Math.hypot(dLat*111320,dLon*111320*Math.cos(START.lat*Math.PI/180))<900) placeEl.textContent='Vidhana Soudha area, Bengaluru';
  else placeEl.textContent='Exploring Karnataka';
}
function recenterIfNeeded() {
  const dx=Math.round(playerX/TILE_METERS), dy=Math.round(-playerZ/TILE_METERS);
  if(dx===0 && dy===0) return;
  originTile.x+=dx; originTile.y+=dy;
  playerX-=dx*TILE_METERS; playerZ+=dy*TILE_METERS;
  for (const vehicle of vehicles) {
    vehicle.position.x -= dx*TILE_METERS;
    vehicle.position.z += dy*TILE_METERS;
  }
  rebuildTiles();
}
function init() {
  scene=new THREE.Scene(); scene.background=new THREE.Color(0x91b9c7); scene.fog=new THREE.Fog(0x91b9c7,900,2600);
  camera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,.1,6000);
  renderer=new THREE.WebGLRenderer({antialias:true, powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2)); renderer.setSize(innerWidth,innerHeight); renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap; document.querySelector('#game').appendChild(renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xe7f6ff,0x66705c,2.0));
  const sun=new THREE.DirectionalLight(0xffffff,2.1);sun.position.set(-300,600,250);sun.castShadow=true;scene.add(sun);
  tileGroup=new THREE.Group();scene.add(tileGroup);
  originTile=lonLatToTile(START.lon,START.lat,ZOOM);
  const tileCenter=tileToLonLat(originTile.x+0.5,originTile.y+0.5,ZOOM);
  playerX=(START.lon-tileCenter.lon)*111320*Math.cos(START.lat*Math.PI/180);
  playerZ=(START.lat-tileCenter.lat)*111320;
  rebuildTiles();
  player=makeAvatar(); player.position.set(playerX,0,playerZ); scene.add(player);
  const shadow=new THREE.Mesh(new THREE.CircleGeometry(.55,24),new THREE.MeshBasicMaterial({color:0x18232b,transparent:true,opacity:.23}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.01;player.add(shadow);
  const playerVehicle = makeVehicle(0xc62828);
  playerVehicle.name = 'Player vehicle';
  playerVehicle.position.set(playerX + 4.5, 0, playerZ - 3);
  scene.add(playerVehicle);
  vehicles.push(playerVehicle);
  const trafficVehicle = makeVehicle(0x247ba0);
  trafficVehicle.name = 'Traffic vehicle';
  trafficVehicle.position.set(playerX - 16, 0, playerZ - 8);
  scene.add(trafficVehicle);
  vehicles.push(trafficVehicle);
  camera.position.set(0,4.2,8); camera.lookAt(0,1,0);
  statusEl.textContent='Map loaded • Starting at Vidhana Soudha'; updateReadout(); updateHud();
  addEventListener('resize',onResize);
  requestAnimationFrame(animate);
}
function onResize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);}
function updateHud() {
  healthEl.textContent = `${health}%`;
  cashEl.textContent = `$${cash}`;
}
function nearestVehicle() {
  let nearest = null;
  let nearestDistance = 5.5;
  for (const vehicle of vehicles) {
    const dx = vehicle.position.x - playerX;
    const dz = vehicle.position.z - playerZ;
    const distance = Math.hypot(dx, dz);
    if (distance < nearestDistance) {
      nearest = vehicle;
      nearestDistance = distance;
    }
  }
  return nearest;
}
function toggleVehicle() {
  if (currentVehicle) {
    playerX = currentVehicle.position.x + Math.cos(currentVehicle.userData.heading) * 3;
    playerZ = currentVehicle.position.z - Math.sin(currentVehicle.userData.heading) * 3;
    player.position.set(playerX, 0, playerZ);
    player.rotation.y = heading;
    player.visible = true;
    currentVehicle = null;
    statusEl.textContent = 'Exited vehicle';
  } else {
    const vehicle = nearestVehicle();
    if (!vehicle) {
      statusEl.textContent = 'Move closer to a vehicle';
      return;
    }
    currentVehicle = vehicle;
    player.visible = false;
    playerX = vehicle.position.x;
    playerZ = vehicle.position.z;
    heading = vehicle.userData.heading;
    statusEl.textContent = `Entered ${vehicle.name}`;
  }
  updateVehicleAction();
}
function updateVehicleAction() {
  if (currentVehicle) {
    vehicleActionEl.textContent = 'Exit vehicle';
    vehicleActionEl.classList.add('visible');
  } else if (nearestVehicle()) {
    vehicleActionEl.textContent = 'Enter vehicle';
    vehicleActionEl.classList.add('visible');
  } else {
    vehicleActionEl.classList.remove('visible');
  }
}
function animate(t){requestAnimationFrame(animate);const dt=Math.min((t-lastTime)/1000||0,.04);lastTime=t;
  let forward=(keys.has('w')||keys.has('arrowup')?1:0)-(keys.has('s')||keys.has('arrowdown')?1:0);
  let side=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0);
  const moving=forward!==0||side!==0;
  let actor;

  if (currentVehicle) {
    actor = currentVehicle;
    heading = currentVehicle.userData.heading;
    if (forward !== 0) {
      const speed = forward > 0 ? 42 : -24;
      playerX += Math.sin(heading) * speed * dt * forward;
      playerZ -= Math.cos(heading) * speed * dt * forward;
    }
    if (side !== 0 && forward !== 0) {
      heading += side * 0.9 * dt * Math.sign(forward);
      heading = ((heading + Math.PI) % (Math.PI * 2)) - Math.PI;
    }
    currentVehicle.userData.heading = heading;
    currentVehicle.position.set(playerX, 0, playerZ);
    currentVehicle.rotation.y = heading;
  } else {
    actor = player;
    if(moving){
      const len=Math.hypot(forward,side);forward/=len;side/=len;
      const speed=keys.has('shift')?115:62;
      const vx=side*speed*dt, vz=-forward*speed*dt;
      playerX+=vx; playerZ-=vz;
      heading=Math.atan2(vx,-vz); player.rotation.y=heading;
      const swing=Math.sin(t*.014)*.42;player.userData.limbs[0].rotation.x=swing;player.userData.limbs[1].rotation.x=-swing;
    } else {
      player.userData.limbs.forEach(a=>a.rotation.x=0);
    }
    player.position.set(playerX,0,playerZ);
  }

  recenterIfNeeded();
  updateVehicleAction();
  const behind=new THREE.Vector3(Math.sin(heading)*8,4.4,Math.cos(heading)*8);
  const targetCam=actor.position.clone().add(behind);targetCam.y=currentVehicle ? 5.2 : 4.4;
  camera.position.lerp(targetCam,1-Math.pow(.001,dt));
  const look=actor.position.clone().add(new THREE.Vector3(0,1.15,0));camera.lookAt(look);
  if(moving) updateReadout();
  renderer.render(scene,camera);
}
vehicleActionEl.addEventListener('click',toggleVehicle);
addEventListener('keydown',e=>{
  const k=e.key.toLowerCase();
  if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift'].includes(k)){keys.add(k);e.preventDefault();}
  if(k==='e') toggleVehicle();
  if(k==='h'){health=Math.max(0,health-10);cash=Math.max(0,cash-25);updateHud();statusEl.textContent='Test damage applied';}
  if(k==='r'){
    originTile=lonLatToTile(START.lon,START.lat,ZOOM);
    const c=tileToLonLat(originTile.x+0.5,originTile.y+0.5,ZOOM);
    playerX=(START.lon-c.lon)*111320*Math.cos(START.lat*Math.PI/180);
    playerZ=(START.lat-c.lat)*111320;
    heading=0;
    if(currentVehicle){currentVehicle=null;player.visible=true;}
    player.position.set(playerX,0,playerZ);
    vehicles[0].position.set(playerX + 4.5, 0, playerZ - 3);
    vehicles[0].userData.heading = 0;
    vehicles[0].rotation.y = 0;
    vehicles[1].position.set(playerX - 16, 0, playerZ - 8);
    vehicles[1].userData.heading = 0;
    vehicles[1].rotation.y = 0;
    rebuildTiles();updateReadout();updateVehicleAction();
  }
});
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
addEventListener('blur',()=>keys.clear());
document.querySelectorAll('.mobile-controls button').forEach(btn=>{
  const k=btn.dataset.key;
  const start=e=>{e.preventDefault();keys.add(k);};const stop=e=>{e.preventDefault();keys.delete(k);};
  btn.addEventListener('pointerdown',start);btn.addEventListener('pointerup',stop);btn.addEventListener('pointerleave',stop);btn.addEventListener('pointercancel',stop);
});
init();
