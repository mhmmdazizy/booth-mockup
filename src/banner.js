import * as THREE from 'three';
import { FLOOR_HEIGHT, SPOTLIGHT_X_POSITIONS } from './config.js';

// Menghasilkan daftar titik kontur stadium 2D (x, z, nx, nz, s) searah left-to-right dari luar
export function sampleStadiumPerimeter(specs, curveSegments = 48, flatSubdivisions = 24) {
  const { L, R } = specs;
  const a = L / 2 - R; // setengah panjang bidang datar
  const pts = [];
  let s = 0;

  const pushPt = (x, z, nx, nz) => {
    if (pts.length > 0) {
      const prev = pts[pts.length - 1];
      s += Math.hypot(x - prev.x, z - prev.z);
    }
    pts.push({ x, z, nx, nz, s });
  };

  // 1. Sisi Depan A (+Z): dari (-a, +R) ke (+a, +R)
  for (let i = 0; i <= flatSubdivisions; i++) {
    const t = i / flatSubdivisions;
    pushPt(-a + t * (2 * a), R, 0, 1);
  }

  // 2. Lengkung Kanan (+X): center (+a, 0), theta dari +PI/2 turun ke -PI/2
  for (let i = 1; i <= curveSegments; i++) {
    const t = i / curveSegments;
    const theta = Math.PI / 2 - t * Math.PI;
    const nx = Math.cos(theta);
    const nz = Math.sin(theta);
    pushPt(a + R * nx, R * nz, nx, nz);
  }

  // 3. Sisi Belakang B (-Z): dari (+a, -R) ke (-a, -R)
  for (let i = 1; i <= flatSubdivisions; i++) {
    const t = i / flatSubdivisions;
    pushPt(a - t * (2 * a), -R, 0, -1);
  }

  // 4. Lengkung Kiri (-X): center (-a, 0), theta dari -PI/2 turun ke -3*PI/2
  for (let i = 1; i <= curveSegments; i++) {
    const t = i / curveSegments;
    const theta = -Math.PI / 2 - t * Math.PI;
    const nx = Math.cos(theta);
    const nz = Math.sin(theta);
    pushPt(-a + R * nx, R * nz, nx, nz);
  }

  return { pts, totalPerimeter: s };
}

// Membuat 2D THREE.Shape berbentuk kapsul/stadium di bidang XZ (dimapping ke XY shape)
function createStadiumShape(L, R, inset = 0) {
  const r = Math.max(0.02, R - inset);
  const a = Math.max(0.02, L / 2 - R);
  const shape = new THREE.Shape();
  shape.absarc(a, 0, r, -Math.PI / 2, Math.PI / 2, false);
  shape.absarc(-a, 0, r, Math.PI / 2, (3 * Math.PI) / 2, false);
  shape.closePath();
  return shape;
}

// Membuat geometri selubung banner seamless 360° dengan UV arc-length eksak
// uScale < 1 memotong rapi zona bleed di ujung kanan file cetak (mis. 20,51 m aktif dari file 21,00 m)
function createSeamlessBannerGeometry(specs, radialOffset = 0, uScale = 1.0) {
  const { H } = specs;
  const geoSpecs = radialOffset > 0
    ? { ...specs, R: specs.R + radialOffset, L: specs.L + radialOffset * 2 }
    : specs;
  const { pts, totalPerimeter } = sampleStadiumPerimeter(geoSpecs, 56, 36);
  const count = pts.length;

  const positions = new Float32Array(count * 2 * 3);
  const normals = new Float32Array(count * 2 * 3);
  const uvs = new Float32Array(count * 2 * 2);
  const indices = [];

  for (let i = 0; i < count; i++) {
    const p = pts[i];
    const u = (p.s / totalPerimeter) * uScale;

    // Vertex bawah (i * 2)
    const bIdx = i * 2;
    positions[bIdx * 3] = p.x;
    positions[bIdx * 3 + 1] = 0;
    positions[bIdx * 3 + 2] = p.z;
    normals[bIdx * 3] = p.nx;
    normals[bIdx * 3 + 1] = 0;
    normals[bIdx * 3 + 2] = p.nz;
    uvs[bIdx * 2] = u;
    uvs[bIdx * 2 + 1] = 0;

    // Vertex atas (i * 2 + 1)
    const tIdx = i * 2 + 1;
    positions[tIdx * 3] = p.x;
    positions[tIdx * 3 + 1] = H;
    positions[tIdx * 3 + 2] = p.z;
    normals[tIdx * 3] = p.nx;
    normals[tIdx * 3 + 1] = 0;
    normals[tIdx * 3 + 2] = p.nz;
    uvs[tIdx * 2] = u;
    uvs[tIdx * 2 + 1] = 1;
  }

  for (let i = 0; i < count - 1; i++) {
    const bl = i * 2;
    const tl = i * 2 + 1;
    const br = (i + 1) * 2;
    const tr = (i + 1) * 2 + 1;

    // Outward winding: (bl, br, tr) dan (bl, tr, tl)
    indices.push(bl, br, tr);
    indices.push(bl, tr, tl);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

// Membuat tekstur cahaya sorot lembut (warm-white studio LED wall-wash) untuk tiap lampu spotlight
function createLightWashTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  // Soft downward fan cone glow (warm daylight agar warna banner tetap natural)
  const grad = ctx.createRadialGradient(128, 12, 4, 128, 110, 128);
  grad.addColorStop(0.0, 'rgba(255, 250, 240, 0.50)');
  grad.addColorStop(0.24, 'rgba(255, 244, 224, 0.24)');
  grad.addColorStop(0.56, 'rgba(255, 238, 210, 0.07)');
  grad.addColorStop(1.0, 'rgba(255, 238, 210, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.persistent = true;
  return tex;
}

let cachedWashTex = null;

// Membuat unit lampu sorot LED hitam ala Mockup 3D (jepit atas + lengan + kepala LED + efek light wash)
function createSpotlightUnit(washMat, height) {
  const unit = new THREE.Group();

  const housingMat = new THREE.MeshStandardMaterial({
    color: 0x1e2228,
    roughness: 0.38,
    metalness: 0.55,
  });

  const lensMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff5e4,
    emissiveIntensity: 2.0,
    roughness: 0.1,
  });

  // Base clamp di tepi atas frame
  const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.024, 0.055), housingMat);
  clamp.position.set(0, 0.012, -0.015);
  clamp.castShadow = true;
  unit.add(clamp);

  // Arm extending outward (+Z)
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.014, 0.13), housingMat);
  arm.position.set(0, 0.02, 0.055);
  arm.castShadow = true;
  unit.add(arm);

  // Lamp head angled slightly inward toward banner
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.016, 0.125);
  headGroup.rotation.x = 0.28;

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.024, 0.068), housingMat);
  head.castShadow = true;
  headGroup.add(head);

  // Glowing LED diffuser underneath
  const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.118, 0.036), lensMat);
  lens.rotation.x = Math.PI / 2;
  lens.position.set(0, -0.013, 0);
  headGroup.add(lens);

  unit.add(headGroup);

  // Subtle wall-wash glow plane flush 4mm in front of banner surface (diperlebar untuk 5 lampu merata per 9m)
  const washH = Math.min(height * 0.74, 1.42);
  const washW = 1.55;
  const washPlane = new THREE.Mesh(new THREE.PlaneGeometry(washW, washH), washMat);
  washPlane.position.set(0, -washH / 2 - 0.015, 0.004);
  unit.add(washPlane);

  return unit;
}

// Builder utama untuk Central Seamless Banner Capsule + Trim + Lampu Sorot
export function buildBannerAssembly(specs, bannerTexture, options) {
  const { L, R, H } = specs;
  const { showSpotlights } = options;

  const assembly = new THREE.Group();
  assembly.position.y = FLOOR_HEIGHT;

  // 1. Selubung Banner Seamless 360° (UV aktif 20,51 m dari file 21,00 m, matte murni 100% simetris 360°)
  const wallGeo = createSeamlessBannerGeometry(specs, 0, specs.activeU ?? 1.0);
  const wallMat = new THREE.MeshStandardMaterial({
    map: bannerTexture,
    roughness: 0.94, // Matte/doff seragam di semua sisi 360° (anti-silau & warna pekat natural)
    metalness: 0.0,
    envMapIntensity: 0.0, // Bebas refleksi IBL agar warna Sisi A, Sisi B, dan lengkung 100% identik
    side: THREE.DoubleSide,
  });

  const wallMesh = new THREE.Mesh(wallGeo, wallMat);
  wallMesh.castShadow = true;
  wallMesh.receiveShadow = false; // Cegah bayangan tipis list atas jatuh asimetris ke dinding banner
  wallMesh.name = 'seamless-banner-wall';
  assembly.add(wallMesh);

  // 2. Top Cap & Bottom Base Rail (rangka tepi hitam tipis ala Mockup 3D)
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x1b1f26,
    roughness: 0.42,
    metalness: 0.35,
  });

  const capShape = createStadiumShape(L, R, -0.004);
  const capExtrude = new THREE.ExtrudeGeometry(capShape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 48,
  });
  // Extrude menghasilkan geometri di bidang XY extruding +Z -> rotasi ke bidang XZ
  capExtrude.rotateX(-Math.PI / 2);

  const topCap = new THREE.Mesh(capExtrude, trimMat);
  topCap.position.y = H - 0.002;
  topCap.castShadow = true;
  topCap.receiveShadow = true;
  assembly.add(topCap);

  // Base plinth rail tipis di bawah banner
  const baseCap = new THREE.Mesh(capExtrude, trimMat);
  baseCap.scale.y = 0.6;
  baseCap.position.y = 0.0;
  assembly.add(baseCap);

  // 3. 10 Lampu Sorot LED (5 unit per sisi, jarak merata 1,80 m sepanjang 9 m)
  if (showSpotlights) {
    if (!cachedWashTex) cachedWashTex = createLightWashTexture();
    const washMat = new THREE.MeshBasicMaterial({
      map: cachedWashTex,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.FrontSide,
    });

    const a = L / 2 - R;

    [
      { z: R, rotY: 0 },
      { z: -R, rotY: Math.PI },
    ].forEach((side) => {
      SPOTLIGHT_X_POSITIONS.forEach((wx) => {
        const clampedX = Math.max(-a + 0.08, Math.min(a - 0.08, wx));
        const lamp = createSpotlightUnit(washMat, H);
        lamp.position.set(clampedX, H + 0.018, side.z);
        lamp.rotation.y = side.rotY;
        assembly.add(lamp);
      });
    });
  }

  return { assembly, wallMesh };
}
