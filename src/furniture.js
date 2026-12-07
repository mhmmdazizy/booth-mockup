import * as THREE from 'three';
import { FLOOR_HEIGHT, BOOTH_LENGTH, getBoothDefinitions } from './config.js';
import {
  createTVScreenTexture,
  createPublicationCoverTexture,
  createStandingPosterTexture,
} from './textures.js';

// Helper membuat 2D Rounded Rectangle Shape
function createRoundedRectShape(width, height, radius) {
  const shape = new THREE.Shape();
  const hw = width / 2;
  const hh = height / 2;
  const r = Math.min(radius, hw, hh);

  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return shape;
}

// Membuat satu platform lantai kayu raised-floor dengan list tepi hitam + garis putih tipis (persis Mockup 3D)
function buildSinglePlatformSlab(width, depth, cornerRadius, woodMat, trimDarkMat, trimWhiteMat) {
  const slab = new THREE.Group();

  const baseShape = createRoundedRectShape(width + 0.016, depth + 0.016, cornerRadius + 0.008);
  const baseGeo = new THREE.ExtrudeGeometry(baseShape, {
    depth: FLOOR_HEIGHT - 0.014,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 2,
    curveSegments: 20,
  });
  baseGeo.rotateX(-Math.PI / 2);
  const baseMesh = new THREE.Mesh(baseGeo, trimDarkMat);
  baseMesh.position.y = 0.004;
  baseMesh.receiveShadow = true;
  baseMesh.castShadow = true;
  slab.add(baseMesh);

  const whiteShape = createRoundedRectShape(width + 0.004, depth + 0.004, cornerRadius + 0.002);
  const whiteGeo = new THREE.ExtrudeGeometry(whiteShape, {
    depth: 0.008,
    bevelEnabled: false,
    curveSegments: 20,
  });
  whiteGeo.rotateX(-Math.PI / 2);
  const whiteMesh = new THREE.Mesh(whiteGeo, trimWhiteMat);
  whiteMesh.position.y = FLOOR_HEIGHT - 0.014;
  slab.add(whiteMesh);

  const topShape = createRoundedRectShape(width - 0.012, depth - 0.012, Math.max(0.02, cornerRadius - 0.006));
  const topGeo = new THREE.ExtrudeGeometry(topShape, {
    depth: 0.01,
    bevelEnabled: false,
    curveSegments: 20,
  });
  topGeo.rotateX(-Math.PI / 2);

  const uv = topGeo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * 0.25, uv.getY(i) * 0.25);
  }

  const topMesh = new THREE.Mesh(topGeo, woodMat);
  topMesh.position.y = FLOOR_HEIGHT - 0.009;
  topMesh.receiveShadow = true;
  slab.add(topMesh);

  return slab;
}

// Builder lantai platform 11 m (9 m area booth + 1 m lorong explore kiri & 1 m kanan)
export function buildFlooring(specs, woodTexture, selectedBooth) {
  const group = new THREE.Group();
  const { lotL, L, walkway, totalWidth, boothDepth, R } = specs;

  const woodMat = new THREE.MeshStandardMaterial({
    map: woodTexture,
    roughness: 0.56,
    metalness: 0.03,
  });
  const trimDarkMat = new THREE.MeshStandardMaterial({
    color: 0x20242b,
    roughness: 0.45,
    metalness: 0.25,
  });
  const trimWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.35,
    metalness: 0.05,
  });

  // 1 hamparan lantai 11 m menyatu agar pengunjung leluasa muterin booth (explore 360°)
  const slab = buildSinglePlatformSlab(lotL, totalWidth, 0.26, woodMat, trimDarkMat, trimWhiteMat);
  group.add(slab);

  // Garis pemisah antar-booth super halus di permukaan lantai (x = -1.5 dan x = +1.5)
  const divMat = new THREE.MeshBasicMaterial({
    color: 0x64748b,
    transparent: true,
    opacity: 0.26,
  });
  [-1.5, 1.5].forEach((dx) => {
    const lineA = new THREE.Mesh(new THREE.PlaneGeometry(0.014, boothDepth - 0.06), divMat);
    lineA.rotation.x = -Math.PI / 2;
    lineA.position.set(dx, FLOOR_HEIGHT + 0.002, R + boothDepth / 2);
    group.add(lineA);

    const lineB = new THREE.Mesh(new THREE.PlaneGeometry(0.014, boothDepth - 0.06), divMat);
    lineB.rotation.x = -Math.PI / 2;
    lineB.position.set(dx, FLOOR_HEIGHT + 0.002, -(R + boothDepth / 2));
    group.add(lineB);
  });

  // Penanda batas halus area lorong explore 1 m di kiri (x = -4.5) & kanan (x = +4.5)
  const walkLineMat = new THREE.MeshBasicMaterial({
    color: 0x0a58ca,
    transparent: true,
    opacity: 0.20,
  });
  const walkTintMat = new THREE.MeshBasicMaterial({
    color: 0x0a58ca,
    transparent: true,
    opacity: 0.045,
    depthWrite: false,
  });
  [-L / 2, L / 2].forEach((edgeX) => {
    const sep = new THREE.Mesh(new THREE.PlaneGeometry(0.016, totalWidth - 0.16), walkLineMat);
    sep.rotation.x = -Math.PI / 2;
    sep.position.set(edgeX, FLOOR_HEIGHT + 0.002, 0);
    group.add(sep);

    const sideSign = edgeX < 0 ? -1 : 1;
    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(walkway - 0.08, totalWidth - 0.18),
      walkTintMat
    );
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(edgeX + sideSign * (walkway / 2), FLOOR_HEIGHT + 0.0018, 0);
    group.add(strip);
  });

  // Highlight halus untuk booth terpilih + hitbox klik
  const booths = getBoothDefinitions(specs);
  const clickTargets = [];

  booths.forEach((b) => {
    const isSel = selectedBooth === b.num;
    const padMat = new THREE.MeshBasicMaterial({
      color: isSel ? 0x2563eb : 0x000000,
      transparent: true,
      opacity: isSel ? 0.14 : 0.0,
      depthWrite: false,
    });
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(BOOTH_LENGTH - 0.08, boothDepth - 0.08), padMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(b.cx, FLOOR_HEIGHT + 0.003, b.cz);
    pad.userData = { boothNum: b.num };
    group.add(pad);
    clickTargets.push(pad);

    if (isSel) {
      const borderGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(BOOTH_LENGTH - 0.06, 0.006, boothDepth - 0.06));
      const borderMat = new THREE.LineBasicMaterial({ color: 0x2563eb });
      const border = new THREE.LineSegments(borderGeo, borderMat);
      border.position.set(b.cx, FLOOR_HEIGHT + 0.006, b.cz);
      group.add(border);
    }
  });

  // Garis batas kavling 11 m di lantai hall
  const lotLineColor = specs.depthTight ? 0xd97706 : 0x94a3b8;
  const lotBorderGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(lotL + 0.04, 0.002, totalWidth + 0.04));
  const lotBorder = new THREE.LineSegments(
    lotBorderGeo,
    new THREE.LineBasicMaterial({ color: lotLineColor, transparent: true, opacity: 0.45 })
  );
  lotBorder.position.set(0, 0.002, 0);
  group.add(lotBorder);

  return { floorGroup: group, clickTargets };
}

// Membuat 1 kursi kayu modern dengan rangka besi hitam (ala Mockup 3D)
function createModernChair(woodMat, metalMat) {
  const chair = new THREE.Group();

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.022, 0.39), woodMat);
  seat.position.set(0, 0.44, 0);
  seat.castShadow = true;
  seat.receiveShadow = true;
  chair.add(seat);

  const backGroup = new THREE.Group();
  backGroup.position.set(0, 0.67, -0.19);
  backGroup.rotation.x = -0.12;
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.24, 0.02), woodMat);
  back.castShadow = true;
  backGroup.add(back);
  chair.add(backGroup);

  const legGeo = new THREE.CylinderGeometry(0.011, 0.009, 0.44, 8);
  const legOffsets = [
    [-0.17, 0.22, 0.16, 0.05, -0.05],
    [0.17, 0.22, 0.16, 0.05, 0.05],
    [-0.17, 0.22, -0.16, -0.05, -0.05],
    [0.17, 0.22, -0.16, -0.05, 0.05],
  ];
  legOffsets.forEach(([x, y, z, rx, rz]) => {
    const leg = new THREE.Mesh(legGeo, metalMat);
    leg.position.set(x, y, z);
    leg.rotation.set(rx, 0, rz);
    leg.castShadow = true;
    chair.add(leg);
  });

  const spineGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.34, 8);
  [-0.14, 0.14].forEach((sx) => {
    const spine = new THREE.Mesh(spineGeo, metalMat);
    spine.position.set(sx, 0.56, -0.185);
    spine.rotation.x = -0.12;
    chair.add(spine);
  });

  return chair;
}

// Membuat meja diskusi kotak hitam + dokumen hijau di atasnya
function createDiscussionTable(metalMat, tabletopMat, documentMat) {
  const table = new THREE.Group();

  const topShape = createRoundedRectShape(0.72, 0.72, 0.055);
  const topGeo = new THREE.ExtrudeGeometry(topShape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 12,
  });
  topGeo.rotateX(-Math.PI / 2);
  const top = new THREE.Mesh(topGeo, tabletopMat);
  top.position.y = 0.715;
  top.castShadow = true;
  top.receiveShadow = true;
  table.add(top);

  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.71, 14), metalMat);
  col.position.y = 0.36;
  col.castShadow = true;
  table.add(col);

  const bar1 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.022, 0.038), metalMat);
  bar1.position.y = 0.016;
  bar1.rotation.y = Math.PI / 4;
  bar1.castShadow = true;
  table.add(bar1);

  const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.022, 0.038), metalMat);
  bar2.position.y = 0.016;
  bar2.rotation.y = -Math.PI / 4;
  bar2.castShadow = true;
  table.add(bar2);

  const brochure = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.014, 0.28), documentMat);
  brochure.position.set(0.03, 0.75, -0.02);
  brochure.rotation.y = 0.22;
  brochure.castShadow = true;
  table.add(brochure);

  return table;
}

// Membuat TV Standing Kiosk 55"
function createStandingTV(boothNum, metalMat, glossyBlackMat) {
  const tv = new THREE.Group();

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.022, 24), glossyBlackMat);
  base.position.y = 0.011;
  base.castShadow = true;
  base.receiveShadow = true;
  tv.add(base);

  const col = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.38, 0.045), metalMat);
  col.position.set(0, 0.70, -0.02);
  col.castShadow = true;
  tv.add(col);

  const shelfMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    roughness: 0.12,
    metalness: 0.05,
    transparent: true,
    opacity: 0.55,
  });
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.01, 0.24), shelfMat);
  shelf.position.set(0, 0.66, 0.09);
  tv.add(shelf);

  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.65, 0.038), glossyBlackMat);
  frame.position.set(0, 1.37, 0.025);
  frame.castShadow = true;
  tv.add(frame);

  const screenTex = createTVScreenTexture(boothNum);
  const screenMat = new THREE.MeshStandardMaterial({
    map: screenTex,
    roughness: 0.14,
    metalness: 0.12,
    emissive: 0x0b1a30,
    emissiveIntensity: 0.45,
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.59), screenMat);
  screen.position.set(0, 1.37, 0.045);
  tv.add(screen);

  return tv;
}

// Membuat Meja Counter Resepsionis Cokelat dengan Top Kayu Oak
function createReceptionCounter(bodyMat, woodMat) {
  const counter = new THREE.Group();

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.80, 0.92, 0.42), bodyMat);
  body.position.y = 0.46;
  body.castShadow = true;
  body.receiveShadow = true;
  counter.add(body);

  const top = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.035, 0.46), woodMat);
  top.position.y = 0.938;
  top.castShadow = true;
  top.receiveShadow = true;
  counter.add(top);

  return counter;
}

// Membuat Pot Tanaman Hijau di Stand Kawat Hitam
function createPottedPlant(metalMat) {
  const plant = new THREE.Group();

  const ringGeo = new THREE.TorusGeometry(0.14, 0.008, 8, 24);
  ringGeo.rotateX(Math.PI / 2);

  const botRing = new THREE.Mesh(ringGeo, metalMat);
  botRing.position.y = 0.01;
  plant.add(botRing);

  const topRing = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.008, 8, 24), metalMat);
  topRing.rotation.x = Math.PI / 2;
  topRing.position.y = 0.42;
  plant.add(topRing);

  const wireLegGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.43, 6);
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + Math.PI / 4;
    const leg = new THREE.Mesh(wireLegGeo, metalMat);
    leg.position.set(Math.cos(ang) * 0.125, 0.215, Math.sin(ang) * 0.125);
    leg.rotation.z = Math.cos(ang) * 0.05;
    leg.rotation.x = -Math.sin(ang) * 0.05;
    plant.add(leg);
  }

  const potMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35, metalness: 0.05 });
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.105, 0.21, 20), potMat);
  pot.position.y = 0.46;
  pot.castShadow = true;
  plant.add(pot);

  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.125, 0.125, 0.02, 16),
    new THREE.MeshStandardMaterial({ color: 0x3b2f26, roughness: 0.95 })
  );
  soil.position.y = 0.56;
  plant.add(soil);

  const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x3d8b2c, roughness: 0.48, side: THREE.DoubleSide });
  const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x52a33a, roughness: 0.45, side: THREE.DoubleSide });

  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.quadraticCurveTo(0.075, 0.10, 0, 0.24);
  leafShape.quadraticCurveTo(-0.075, 0.10, 0, 0);
  const leafGeo = new THREE.ShapeGeometry(leafShape, 8);

  for (let i = 0; i < 11; i++) {
    const isOuter = i >= 4;
    const angle = i * 2.39996;
    const tilt = isOuter ? 0.55 + (i % 3) * 0.14 : 0.20 + (i % 2) * 0.12;
    const scale = isOuter ? 0.92 + (i % 3) * 0.09 : 0.78;

    const leafPivot = new THREE.Group();
    leafPivot.position.set(0, 0.56, 0);
    leafPivot.rotation.y = angle;

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.006, 0.12, 5), leafMat1);
    stem.position.set(0, 0.06, 0.02);
    stem.rotation.x = tilt * 0.4;
    leafPivot.add(stem);

    const leaf = new THREE.Mesh(leafGeo, i % 2 === 0 ? leafMat1 : leafMat2);
    leaf.position.set(0, 0.10, 0.04);
    leaf.rotation.x = tilt;
    leaf.scale.setScalar(scale);
    leaf.castShadow = true;
    leafPivot.add(leaf);

    plant.add(leafPivot);
  }

  return plant;
}

// Membuat Rak Display Publikasi 4-Tier Zig-Zag Hitam sesuai referensi `rak display publikasi.webp`
let cachedPubTextures = null;

function createPublicationRack(metalMat) {
  if (!cachedPubTextures) {
    cachedPubTextures = [0, 1, 2, 3].map((i) => createPublicationCoverTexture(i));
  }

  const rack = new THREE.Group();

  // Base kotak besi hitam tebal (0.28 × 0.35 × 0.024 m) + 4 kaki karet kecil
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.024, 0.35), metalMat);
  base.position.set(0, 0.018, 0);
  base.castShadow = true;
  base.receiveShadow = true;
  rack.add(base);

  const footGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.01, 8);
  [
    [-0.12, -0.15],
    [0.12, -0.15],
    [-0.12, 0.15],
    [0.12, 0.15],
  ].forEach(([fx, fz]) => {
    const foot = new THREE.Mesh(footGeo, metalMat);
    foot.position.set(fx, 0.005, fz);
    rack.add(foot);
  });

  // 4 susun kantong brosur/majalah A4 berpola zig-zag miring (tinggi total ~1.40 m)
  const trayW = 0.245;
  const trayH = 0.325;
  const trayPitchY = 0.315;
  const baseY = 0.205;

  const lipMat = new THREE.MeshStandardMaterial({
    color: 0x181b21,
    roughness: 0.42,
    metalness: 0.65,
  });

  for (let i = 0; i < 4; i++) {
    const tierGroup = new THREE.Group();
    // Posisi zig-zag halus maju-mundur agar menyerupai rak lipat Z-frame
    const zOffset = i % 2 === 0 ? 0.025 : -0.015;
    tierGroup.position.set(0, baseY + i * trayPitchY, zOffset);
    tierGroup.rotation.x = -0.24; // miring ke belakang agar majalah bersandar rapi

    // Backplate & rangka tepi hitam
    const backplate = new THREE.Mesh(new THREE.BoxGeometry(trayW, trayH, 0.008), metalMat);
    backplate.castShadow = true;
    tierGroup.add(backplate);

    // Side rails kiri-kanan tipis
    [-trayW / 2 + 0.007, trayW / 2 - 0.007].forEach((sx) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.014, trayH, 0.032), metalMat);
      rail.position.set(sx, 0, 0.012);
      tierGroup.add(rail);
    });

    // Bibir penahan bawah (lip tray)
    const lip = new THREE.Mesh(new THREE.BoxGeometry(trayW, 0.022, 0.038), lipMat);
    lip.position.set(0, -trayH / 2 + 0.011, 0.016);
    tierGroup.add(lip);

    // Bar penahan depan tipis agar majalah tidak jatuh ke depan
    const retainBar = new THREE.Mesh(new THREE.BoxGeometry(trayW - 0.01, 0.014, 0.008), lipMat);
    retainBar.position.set(0, -trayH / 2 + 0.026, 0.034);
    tierGroup.add(retainBar);

    // Majalah / publikasi A4 di dalam kantong
    const magMat = new THREE.MeshStandardMaterial({
      map: cachedPubTextures[i],
      roughness: 0.42,
      metalness: 0.02,
    });
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.285, 0.010), magMat);
    mag.position.set(0, -0.005, 0.014);
    mag.castShadow = true;
    tierGroup.add(mag);

    rack.add(tierGroup);
  }

  // Batang penopang zig-zag kiri & kanan menghubungkan base hingga tier atas
  const strutGeo = new THREE.CylinderGeometry(0.006, 0.006, 1.32, 8);
  [-trayW / 2 - 0.008, trayW / 2 + 0.008].forEach((sx) => {
    const frontStrut = new THREE.Mesh(strutGeo, metalMat);
    frontStrut.position.set(sx, 0.69, 0.045);
    frontStrut.rotation.x = -0.05;
    rack.add(frontStrut);

    const backStrut = new THREE.Mesh(strutGeo, metalMat);
    backStrut.position.set(sx, 0.68, -0.065);
    backStrut.rotation.x = 0.04;
    rack.add(backStrut);
  });

  return rack;
}

// Membuat Standing Poster Tripod Hitam sesuai referensi `standing poster.png`
function createStandingPoster(boothNum, metalMat, standingPosterTexture) {
  const stand = new THREE.Group();

  // 3 kaki tripod lipat (radius footprint ~0.27 m, collar di ketinggian 0.36 m)
  const collarY = 0.36;
  const legLength = 0.46;

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.048, 14), metalMat);
  collar.position.y = collarY;
  stand.add(collar);

  const lowerHub = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.03, 12), metalMat);
  lowerHub.position.y = 0.14;
  stand.add(lowerHub);

  for (let i = 0; i < 3; i++) {
    const ang = (i * Math.PI * 2) / 3 + Math.PI / 6;
    const dirX = Math.cos(ang);
    const dirZ = Math.sin(ang);

    // Kaki utama miring dari collar (0, 0.36, 0) ke ujung lantai (dirX*0.26, 0.01, dirZ*0.26)
    const pTop = new THREE.Vector3(dirX * 0.02, collarY, dirZ * 0.02);
    const pBot = new THREE.Vector3(dirX * 0.26, 0.012, dirZ * 0.26);
    const legVec = new THREE.Vector3().subVectors(pBot, pTop);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.011, legVec.length(), 8), metalMat);
    leg.position.copy(pTop).addScaledVector(legVec, 0.5);
    leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), legVec.clone().normalize());
    leg.castShadow = true;
    stand.add(leg);

    // Karet ujung kaki
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.024, 8), metalMat);
    tip.position.copy(pBot);
    stand.add(tip);

    // Batang penyangga dalam (spreader) dari lowerHub ke tengah kaki
    const pMid = new THREE.Vector3().lerpVectors(pTop, pBot, 0.55);
    const pHub = new THREE.Vector3(0, 0.14, 0);
    const sprVec = new THREE.Vector3().subVectors(pMid, pHub);
    const spr = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, sprVec.length(), 6), metalMat);
    spr.position.copy(pHub).addScaledVector(sprVec, 0.5);
    spr.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), sprVec.clone().normalize());
    stand.add(spr);
  }

  // Tiang vertikal teleskopik hitam dari lowerHub hingga tepi atas poster (1.66 m)
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 1.54, 12), metalMat);
  pole.position.set(0, 0.89, -0.012);
  pole.castShadow = true;
  stand.add(pole);

  // Papan Poster Portrait (lebar 0.54 m × tinggi 0.76 m, ketinggian 0.88 m .. 1.64 m)
  const posterW = 0.54;
  const posterH = 0.76;
  const posterCenterY = 1.26;

  const posterTex = standingPosterTexture || createStandingPosterTexture(boothNum);
  const frontMat = new THREE.MeshStandardMaterial({
    map: posterTex,
    roughness: 0.45,
    metalness: 0.02,
  });
  const backMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.65,
  });
  const edgeMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.6,
  });

  // BoxGeometry 6 face materials: [+x, -x, +y, -y, +z (front), -z (back)]
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(posterW, posterH, 0.012),
    [edgeMat, edgeMat, edgeMat, edgeMat, frontMat, backMat]
  );
  board.position.set(0, posterCenterY, 0.008);
  board.castShadow = true;
  board.receiveShadow = true;
  stand.add(board);

  // 2 Klip penjepit horizontal hitam (atas & bawah tengah papan — ciri khas referensi standing poster!)
  const clampGeo = new THREE.BoxGeometry(0.18, 0.026, 0.026);
  const topClamp = new THREE.Mesh(clampGeo, metalMat);
  topClamp.position.set(0, posterCenterY + posterH / 2 - 0.004, 0.008);
  stand.add(topClamp);

  const botClamp = new THREE.Mesh(clampGeo, metalMat);
  botClamp.position.set(0, posterCenterY - posterH / 2 + 0.004, 0.008);
  stand.add(botClamp);

  return stand;
}

// Membuat siluet skala manusia arsitektural (tinggi 1,70 m berdiri)
export function createHumanScaleFigure(accentColor = 0x475569, opacity = 0.48) {
  const fig = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.6,
    metalness: 0.05,
    transparent: opacity < 1,
    opacity,
  });

  // Upper body group (untuk animasi ayunan lembut saat jalan)
  const upper = new THREE.Group();
  upper.name = 'upper';

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 16), mat);
  head.position.y = 1.595;
  head.castShadow = true;
  upper.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.08, 10), mat);
  neck.position.y = 1.47;
  upper.add(neck);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.135, 0.42, 6, 12), mat);
  torso.scale.set(1.22, 1.0, 0.72);
  torso.position.y = 1.15;
  torso.castShadow = true;
  upper.add(torso);

  // Lengan kiri & kanan (pivot di bahu Y = 1.34)
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.21, 1.34, 0);
  leftArmPivot.name = 'leftArm';
  const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.44, 5, 10), mat);
  leftArm.position.set(0, -0.24, 0);
  leftArm.rotation.z = 0.07;
  leftArmPivot.add(leftArm);
  upper.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.21, 1.34, 0);
  rightArmPivot.name = 'rightArm';
  const rightArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.44, 5, 10), mat);
  rightArm.position.set(0, -0.24, 0);
  rightArm.rotation.z = -0.07;
  rightArmPivot.add(rightArm);
  upper.add(rightArmPivot);

  fig.add(upper);

  // Kaki kiri & kanan (pivot di pinggul Y = 0.84)
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.085, 0.84, 0);
  leftLegPivot.name = 'leftLeg';
  const leftLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.70, 5, 10), mat);
  leftLeg.position.set(0, -0.42, 0);
  leftLeg.castShadow = true;
  leftLegPivot.add(leftLeg);
  fig.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.085, 0.84, 0);
  rightLegPivot.name = 'rightLeg';
  const rightLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.70, 5, 10), mat);
  rightLeg.position.set(0, -0.42, 0);
  rightLeg.castShadow = true;
  rightLegPivot.add(rightLeg);
  fig.add(rightLegPivot);

  return fig;
}

// Builder semua furnitur untuk 6 booth + optional skala manusia statis
export function buildAllBoothFurniture(specs, woodTexture, options) {
  const root = new THREE.Group();
  const { boothDepth } = specs;
  const booths = getBoothDefinitions(specs);

  const chairWoodMat = new THREE.MeshStandardMaterial({
    map: woodTexture,
    color: 0xf4dec0,
    roughness: 0.48,
    metalness: 0.02,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x1e222a,
    roughness: 0.36,
    metalness: 0.65,
  });
  const tabletopMat = new THREE.MeshStandardMaterial({
    color: 0x262b33,
    roughness: 0.45,
    metalness: 0.15,
  });
  const glossyBlackMat = new THREE.MeshStandardMaterial({
    color: 0x12151a,
    roughness: 0.16,
    metalness: 0.45,
  });
  const counterBrownMat = new THREE.MeshStandardMaterial({
    color: 0x6b4423,
    roughness: 0.50,
    metalness: 0.04,
  });
  const documentGreenMat = new THREE.MeshStandardMaterial({
    color: 0x2d7a47,
    roughness: 0.46,
    metalness: 0.03,
  });

  const depthRatio = Math.min(1.0, boothDepth / 2.0);

  if (options.showFurniture) {
    booths.forEach((b) => {
      const boothGroup = new THREE.Group();
      boothGroup.position.set(b.cx, FLOOR_HEIGHT, b.wallZ);
      boothGroup.rotation.y = b.rotY;

      // 1. Standing Poster Tripod di sisi kiri depan (desain depan dari file Standing-Poster.jpg)
      const poster = createStandingPoster(b.num, metalMat, options.standingPosterTexture);
      poster.position.set(-1.18, 0, Math.max(0.88, 1.18 * depthRatio));
      poster.rotation.y = 0.28;
      boothGroup.add(poster);

      // 2. Meja diskusi hitam + dokumen hijau + 2 kursi
      const tableZ = Math.max(0.74, 0.94 * depthRatio);
      const tableX = -0.34;
      const table = createDiscussionTable(metalMat, tabletopMat, documentGreenMat);
      table.position.set(tableX, 0, tableZ);
      boothGroup.add(table);

      // Kursi 1 (sisi belakang-kiri meja, untuk host/staf)
      const c1 = createModernChair(chairWoodMat, metalMat);
      c1.position.set(tableX - 0.08, 0, tableZ - 0.44);
      c1.rotation.y = 0.18;
      boothGroup.add(c1);

      // Kursi 2 (sisi depan-kanan meja, untuk pengunjung)
      const c2 = createModernChair(chairWoodMat, metalMat);
      c2.position.set(tableX + 0.08, 0, tableZ + 0.44);
      c2.rotation.y = Math.PI + 0.18;
      boothGroup.add(c2);

      // 3. Standing TV 55" di belakang kanan
      const tv = createStandingTV(b.num, metalMat, glossyBlackMat);
      tv.position.set(0.56, 0, 0.34);
      tv.rotation.y = -0.20;
      boothGroup.add(tv);

      // 4. Meja Counter Cokelat di depan kanan
      const counter = createReceptionCounter(counterBrownMat, chairWoodMat);
      counter.position.set(0.56, 0, Math.max(1.02, 1.32 * depthRatio));
      boothGroup.add(counter);

      // 5. Rak Display Publikasi 4-tier zig-zag di kanan (dekat TV & samping counter, mudah dijangkau)
      const pubRack = createPublicationRack(metalMat);
      pubRack.position.set(1.22, 0, Math.max(0.46, 0.56 * depthRatio));
      pubRack.rotation.y = -0.26;
      boothGroup.add(pubRack);

      // 6. Pot Tanaman Hijau di sudut kanan depan
      const plant = createPottedPlant(metalMat);
      plant.position.set(1.24, 0, Math.max(0.96, 1.24 * depthRatio));
      boothGroup.add(plant);

      root.add(boothGroup);
    });
  }

  // Optional: Siluet Skala Manusia Statis (1,70 m) ditempatkan di koridor explore & area booth
  if (options.showHumans) {
    const walkMidX = specs.L / 2 + specs.walkway / 2;
    const placements = [
      { x: -1.10, z: specs.R + Math.min(1.62, boothDepth - 0.22), rotY: -0.45 },
      { x: 0.48, z: specs.R + Math.min(0.92, boothDepth * 0.52), rotY: 0.15 },
      { x: walkMidX, z: 0.10, rotY: -Math.PI / 2 }, // Berdiri tepat di tengah lorong explore kanan
      { x: -walkMidX, z: -0.25, rotY: Math.PI / 2 }, // Berdiri di lorong explore kiri
    ];
    placements.forEach((p) => {
      const h = createHumanScaleFigure();
      h.position.set(p.x, FLOOR_HEIGHT, p.z);
      h.rotation.y = p.rotY;
      root.add(h);
    });
  }

  return root;
}
