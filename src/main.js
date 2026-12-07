import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

import {
  DEFAULT_STATE,
  BANNER_IMAGE_PATH,
  STANDING_POSTER_IMAGE_PATH,
  computeSpecs,
  getBoothDefinitions,
} from './config.js';
import {
  createWoodTexture,
  createBannerPlaceholderTexture,
  loadImageAsset,
  createImageCanvasTexture,
} from './textures.js';
import { buildBannerAssembly } from './banner.js';
import { buildFlooring, buildAllBoothFurniture } from './furniture.js';
import { buildDimensions, OverlayManager } from './dimensions.js';
import { ExploreController } from './explore.js';
import { initUI } from './ui.js';

// --- App State ---
const state = { ...DEFAULT_STATE };
const currentSpecs = computeSpecs();

// --- DOM Mounts ---
const canvasContainer = document.getElementById('viewport');
const overlayContainer = document.getElementById('labels-layer');

// --- Three.js Core Setup ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xeef1f6);
scene.fog = new THREE.Fog(0xeef1f6, 26, 56);

const camera = new THREE.PerspectiveCamera(
  38,
  window.innerWidth / window.innerHeight,
  0.1,
  130
);
camera.position.set(-11.8, 9.0, 14.4);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.98;
renderer.outputColorSpace = THREE.SRGBColorSpace;
canvasContainer.appendChild(renderer.domElement);

// Environment studio 100% simetris dari atas (menggantikan RoomEnvironment yang memiliki panel +Z 10× lebih terang dari -Z)
function createSymmetricOverheadEnvironment() {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0xdce3ee);

  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  // Softbox plafon utama tepat di atas tengah (+Y)
  const ceilingLight = new THREE.Mesh(
    boxGeo,
    new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 3.2, 3.2) })
  );
  ceilingLight.position.set(0, 14, 0);
  ceilingLight.scale.set(16, 0.2, 10);
  envScene.add(ceilingLight);

  // 4 pantulan dinding lembut yang 100% identik di +Z, -Z, +X, -X
  const sidePanelMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.05, 1.05, 1.05) });
  [
    { pos: [0, 7, 14], scale: [18, 6, 0.2] },
    { pos: [0, 7, -14], scale: [18, 6, 0.2] },
    { pos: [14, 7, 0], scale: [0.2, 6, 18] },
    { pos: [-14, 7, 0], scale: [0.2, 6, 18] },
  ].forEach(({ pos, scale }) => {
    const p = new THREE.Mesh(boxGeo, sidePanelMat);
    p.position.set(pos[0], pos[1], pos[2]);
    p.scale.set(scale[0], scale[1], scale[2]);
    envScene.add(p);
  });

  return envScene;
}

const pmrem = new THREE.PMREMGenerator(renderer);
const symEnvScene = createSymmetricOverheadEnvironment();
scene.environment = pmrem.fromScene(symEnvScene, 0.04).texture;
scene.environmentIntensity = 0.48;
pmrem.dispose();

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.maxPolarAngle = Math.PI / 2 - 0.025;
controls.minDistance = 2.0;
controls.maxDistance = 30.0;
controls.target.set(0.85, 0.72, 0.25);

// --- Overhead Exhibition Hall Lighting (100% simetris dari atas — warna B1–B3 identik hangat & pekat seperti B4–B6) ---
const ambientLight = new THREE.AmbientLight(0xffffff, 0.34);
scene.add(ambientLight);

const hemiLight = new THREE.HemisphereLight(0xffffff, 0xe4eaf2, 1.02);
hemiLight.position.set(0, 18, 0);
scene.add(hemiLight);

// Sumber cahaya utama tepat tegak lurus di atas (0, 18, 0) — nol bias +Z/-Z, bayangan lembut jatuh lurus ke bawah
const overheadKey = new THREE.DirectionalLight(0xffffff, 0.90);
overheadKey.position.set(0, 18.0, 0.0);
overheadKey.castShadow = true;
overheadKey.shadow.camera.up.set(0, 0, -1);
overheadKey.shadow.mapSize.set(2048, 2048);
overheadKey.shadow.camera.near = 4;
overheadKey.shadow.camera.far = 28;
overheadKey.shadow.camera.left = -9.5;
overheadKey.shadow.camera.right = 9.5;
overheadKey.shadow.camera.top = 6.5;
overheadKey.shadow.camera.bottom = -6.5;
overheadKey.shadow.bias = -0.0004;
overheadKey.shadow.normalBias = 0.02;
scene.add(overheadKey);

// 4 ceiling-wash lights lembut & simetris sudut tinggi (intensitas identik di B1–B3, B4–B6, dan kedua lengkung)
const ceilingWashPositions = [
  [0, 13.0, 8.5],    // Atas Sisi A (+Z / Booth 1–3)
  [0, 13.0, -8.5],   // Atas Sisi B (-Z / Booth 4–6)
  [10.5, 13.0, 0],   // Atas Lengkung Kanan (+X)
  [-10.5, 13.0, 0],  // Atas Lengkung Kiri (-X)
];
ceilingWashPositions.forEach(([x, y, z]) => {
  const wash = new THREE.DirectionalLight(0xffffff, 0.24);
  wash.position.set(x, y, z);
  scene.add(wash);
});

// --- Studio Ground Floor ---
const groundGeo = new THREE.PlaneGeometry(90, 90);
const groundMat = new THREE.MeshStandardMaterial({
  color: 0xeef1f6,
  roughness: 0.94,
  metalness: 0.0,
});
const groundMesh = new THREE.Mesh(groundGeo, groundMat);
groundMesh.rotation.x = -Math.PI / 2;
groundMesh.position.y = -0.001;
groundMesh.receiveShadow = true;
scene.add(groundMesh);

const floorGrid = new THREE.GridHelper(36, 36, 0xcbd5e1, 0xdce3ee);
floorGrid.position.y = 0.0005;
floorGrid.material.opacity = 0.45;
floorGrid.material.transparent = true;
scene.add(floorGrid);

// --- Cached Assets & Dynamic Scene Root ---
const woodTexture = createWoodTexture();
let currentBannerTex = createBannerPlaceholderTexture();
let standingPosterTexture = null;
let dynamicRoot = new THREE.Group();
scene.add(dynamicRoot);

// --- Explore 360° Controller ---
const exploreController = new ExploreController();
scene.add(exploreController.group);

let clickTargets = [];

// --- Overlay Labels ---
const overlayManager = new OverlayManager(overlayContainer, (boothNum) => {
  selectBooth(boothNum, true);
});

// --- Camera Smooth Transition Engine ---
let camAnim = null;

function animateCameraTo(targetPos, targetLookAt, durationMs = 680) {
  camAnim = {
    startPos: camera.position.clone(),
    endPos: targetPos.clone(),
    startTarget: controls.target.clone(),
    endTarget: targetLookAt.clone(),
    startTime: performance.now(),
    duration: durationMs,
  };
}

function goToCameraPreset(preset) {
  if (preset === 'explore') {
    // Aktivasi Simulasi Explore 360° (pengunjung berjalan muterin booth + jalur lantai)
    state.exploreSim = true;
    state.explorePOV = true;
    state.activeCamera = 'explore';
    exploreController.paused = false;
    exploreController.resetPOVLook();
    camAnim = null;
    exploreController.rebuild(currentSpecs, true);
    ui.sync(state, currentSpecs);
    ui.setExplorePaused(false);
    return;
  }

  // Pindah ke preset kamera statis mematikan POV auto-follow (simulasi walker boleh tetap jalan jika aktif)
  state.explorePOV = false;
  state.activeCamera = preset;
  const specs = currentSpecs;

  if (preset === 'iso') {
    animateCameraTo(new THREE.Vector3(-11.8, 9.0, 14.4), new THREE.Vector3(0.85, 0.72, 0.25));
  } else if (preset === 'top') {
    animateCameraTo(new THREE.Vector3(1.4, 21.4, 0.02), new THREE.Vector3(1.4, 0, 0));
  } else if (preset === 'single') {
    const targetNum = state.selectedBooth || 2;
    const def = getBoothDefinitions(specs).find((b) => b.num === targetNum) || getBoothDefinitions(specs)[1];
    focusOnBoothCamera(def, specs);
  } else if (preset === 'curve') {
    const endX = specs.L / 2;
    animateCameraTo(
      new THREE.Vector3(endX + 3.5, 2.55, 4.1),
      new THREE.Vector3(endX + 0.15, specs.H * 0.45, -0.15)
    );
  } else if (preset === 'eye') {
    animateCameraTo(
      new THREE.Vector3(-5.2, 1.65, specs.totalWidth / 2 + 2.9),
      new THREE.Vector3(0.3, Math.min(1.22, specs.H * 0.56), 0.2)
    );
  }

  ui.sync(state, specs);
}

function focusOnBoothCamera(boothDef, specs) {
  const dir = boothDef.side === 'A' ? 1 : -1;
  const camX = boothDef.cx - 2.05 * dir;
  const camY = Math.max(2.55, specs.H * 1.24);
  const camZ = boothDef.wallZ + (specs.boothDepth + 3.25) * dir;

  const lookX = boothDef.cx + 0.15 * dir;
  const lookY = specs.H * 0.48;
  const lookZ = boothDef.wallZ + specs.boothDepth * 0.22 * dir;

  animateCameraTo(new THREE.Vector3(camX, camY, camZ), new THREE.Vector3(lookX, lookY, lookZ));
}

function selectBooth(boothNum, moveCamera = false) {
  state.selectedBooth = state.selectedBooth === boothNum && !moveCamera ? null : boothNum;
  if (state.selectedBooth && moveCamera) {
    state.explorePOV = false;
    state.activeCamera = 'single';
    const def = getBoothDefinitions(currentSpecs).find((b) => b.num === state.selectedBooth);
    if (def) focusOnBoothCamera(def, currentSpecs);
  }
  rebuildScene();
}

function disposeGroup(group) {
  group.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (m.map && !(m.map.userData && m.map.userData.persistent)) {
          m.map.dispose();
        }
        m.dispose();
      });
    }
  });
}

let rebuildScheduled = false;

function scheduleRebuild() {
  if (rebuildScheduled) return;
  rebuildScheduled = true;
  requestAnimationFrame(() => {
    rebuildScheduled = false;
    rebuildScene();
  });
}

function rebuildScene() {
  scene.remove(dynamicRoot);
  disposeGroup(dynamicRoot);

  dynamicRoot = new THREE.Group();

  // 1. Central Capsule Banner (Datar 9 m + Lengkung = 9,8 m, File 21×2 m) + Trim + 10 Spotlights
  const { assembly } = buildBannerAssembly(currentSpecs, currentBannerTex, {
    showSpotlights: state.showSpotlights,
  });
  dynamicRoot.add(assembly);

  // 2. Flooring Platform 11 m (+1 m kiri & +1 m kanan) + Hitbox Booth
  const { floorGroup, clickTargets: targets } = buildFlooring(
    currentSpecs,
    woodTexture,
    state.selectedBooth
  );
  dynamicRoot.add(floorGroup);
  clickTargets = targets;

  // 3. Furnitur 6 Booth (2 kursi, rak publikasi, standing poster, TV, counter cokelat, dokumen hijau, tanaman)
  const furnGroup = buildAllBoothFurniture(currentSpecs, woodTexture, {
    showFurniture: state.showFurniture,
    showHumans: state.showHumans,
    standingPosterTexture,
  });
  dynamicRoot.add(furnGroup);

  // 4. Garis Dimensi 3D & Anchor Label HTML
  const { dimGroup, anchors } = buildDimensions(currentSpecs, state.showDimensions);
  dynamicRoot.add(dimGroup);
  overlayManager.setAnchors(anchors, state.selectedBooth);

  // 5. Rebuild lintasan & pengunjung Explore 360° jika aktif
  exploreController.rebuild(currentSpecs, state.exploreSim);

  scene.add(dynamicRoot);
  ui.sync(state, currentSpecs);
}

// --- Load External Replaceable Textures (Banner 21×2 m & Standing Poster) ---
function loadExternalDesignAssets() {
  const maxTexSize = renderer.capabilities.maxTextureSize || 4096;
  const maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy());

  loadImageAsset(BANNER_IMAGE_PATH)
    .then((img) => {
      const targetW = Math.min(maxTexSize, 8192);
      const ratio = img.naturalHeight && img.naturalWidth
        ? img.naturalHeight / img.naturalWidth
        : currentSpecs.H / currentSpecs.printFileLength;
      const targetH = Math.max(256, Math.round(targetW * ratio));
      const nextTex = createImageCanvasTexture(img, targetW, targetH, {
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.ClampToEdgeWrapping,
        anisotropy: maxAniso,
      });
      if (currentBannerTex) currentBannerTex.dispose();
      currentBannerTex = nextTex;
      scheduleRebuild();
    })
    .catch((err) => {
      console.warn(`Gagal memuat ${BANNER_IMAGE_PATH} ke WebGL (pastikan dibuka lewat local server/HTTP):`, err);
    });

  loadImageAsset(STANDING_POSTER_IMAGE_PATH)
    .then((img) => {
      const targetW = Math.min(maxTexSize, 1080);
      const targetH = Math.round(targetW * (0.76 / 0.54));
      const nextTex = createImageCanvasTexture(img, targetW, targetH, {
        wrapS: THREE.ClampToEdgeWrapping,
        wrapT: THREE.ClampToEdgeWrapping,
        anisotropy: maxAniso,
      });
      if (standingPosterTexture) standingPosterTexture.dispose();
      standingPosterTexture = nextTex;
      scheduleRebuild();
    })
    .catch((err) => {
      console.warn(`Gagal memuat ${STANDING_POSTER_IMAGE_PATH} ke WebGL (menggunakan tampilan cadangan):`, err);
    });
}

// --- Init UI Controller ---
const ui = initUI(state, {
  getSpecs: () => currentSpecs,
  onSelectCamera: (cam) => goToCameraPreset(cam),
  onSelectBooth: (num) => selectBooth(num, Boolean(num)),
  onUpdateState: (patch) => {
    // Sinkronisasi logika antara exploreSim & explorePOV
    if (patch.explorePOV === true) {
      patch.exploreSim = true;
      patch.activeCamera = 'explore';
      exploreController.paused = false;
      exploreController.resetPOVLook();
      camAnim = null;
    } else if (patch.explorePOV === false && state.activeCamera === 'explore') {
      patch.activeCamera = 'iso';
      animateCameraTo(new THREE.Vector3(-11.8, 9.0, 14.4), new THREE.Vector3(0.85, 0.72, 0.25));
    }
    if (patch.exploreSim === false) {
      patch.explorePOV = false;
      if (state.activeCamera === 'explore') {
        patch.activeCamera = 'iso';
        animateCameraTo(new THREE.Vector3(-11.8, 9.0, 14.4), new THREE.Vector3(0.85, 0.72, 0.25));
      }
    }
    Object.assign(state, patch);
    scheduleRebuild();
  },
  onToggleExplorePause: () => {
    exploreController.paused = !exploreController.paused;
    ui.setExplorePaused(exploreController.paused);
  },
  onToggleExplorePOV: () => {
    if (!state.exploreSim) {
      state.exploreSim = true;
      state.explorePOV = true;
      state.activeCamera = 'explore';
      exploreController.resetPOVLook();
      rebuildScene();
      return;
    }
    state.explorePOV = !state.explorePOV;
    if (state.explorePOV) {
      state.activeCamera = 'explore';
      exploreController.resetPOVLook();
      camAnim = null;
    } else {
      state.activeCamera = 'iso';
      animateCameraTo(new THREE.Vector3(-11.8, 9.0, 14.4), new THREE.Vector3(0.85, 0.72, 0.25));
    }
    ui.sync(state, currentSpecs);
  },
  onStopExplore: () => {
    state.exploreSim = false;
    state.explorePOV = false;
    if (state.activeCamera === 'explore') {
      state.activeCamera = 'iso';
      animateCameraTo(new THREE.Vector3(-11.8, 9.0, 14.4), new THREE.Vector3(0.85, 0.72, 0.25));
    }
    rebuildScene();
  },
});

// --- Pointer Interaction ---
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pointerDownPos = null;

renderer.domElement.addEventListener('pointerdown', (e) => {
  pointerDownPos = { x: e.clientX, y: e.clientY };
  camAnim = null;
  // Jika user menyeret layar saat mode POV, lepaskan kunci kamera POV agar bebas orbit (walker tetap jalan!)
  if (state.explorePOV) {
    state.explorePOV = false;
    if (state.activeCamera === 'explore') state.activeCamera = 'iso';
    ui.sync(state, currentSpecs);
  }
  ui.hideHint();
});

renderer.domElement.addEventListener('pointerup', (e) => {
  if (!pointerDownPos) return;
  const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
  pointerDownPos = null;
  if (dist > 6) return;

  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(clickTargets, false);
  if (hits.length > 0 && hits[0].object.userData.boothNum) {
    selectBooth(hits[0].object.userData.boothNum, true);
  }
});

// --- Window Resize ---
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
});

// --- Main Render Loop ---
let lastTime = performance.now();

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (state.exploreSim) {
    const zoneLabel = exploreController.update(dt, camera, controls, state.explorePOV);
    if (zoneLabel) ui.setExploreZoneText(zoneLabel);
  }

  if (camAnim && !state.explorePOV) {
    const t = Math.min(1, (now - camAnim.startTime) / camAnim.duration);
    const ease = 1 - Math.pow(1 - t, 3);
    camera.position.lerpVectors(camAnim.startPos, camAnim.endPos, ease);
    controls.target.lerpVectors(camAnim.startTarget, camAnim.endTarget, ease);
    if (t >= 1) camAnim = null;
  }

  controls.update();
  renderer.render(scene, camera);
  overlayManager.update(camera, window.innerWidth, window.innerHeight, currentSpecs);
}

// Initial Build & Start
rebuildScene();
loadExternalDesignAssets();
requestAnimationFrame(animate);
