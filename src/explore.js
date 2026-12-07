import * as THREE from 'three';
import { FLOOR_HEIGHT } from './config.js';
import { createHumanScaleFigure } from './furniture.js';

// Membangun loop jalur explore 360° berbentuk rounded-rectangle di atas flooring 11 m
// Melewati lorong +1 m kiri (x = -5.0), depan Sisi A (B1→B2→B3), lorong +1 m kanan (x = +5.0), belakang Sisi B (B4→B5→B6)
function createRoundedRectLoop(halfX, halfZ, radius, samplesPerCorner = 14) {
  const r = Math.min(radius, halfX * 0.4, halfZ * 0.4);
  const pts = [];

  const pushArc = (cx, cz, startAng, endAng) => {
    for (let i = 0; i <= samplesPerCorner; i++) {
      const t = i / samplesPerCorner;
      const ang = startAng + (endAng - startAng) * t;
      pts.push(new THREE.Vector3(cx + Math.cos(ang) * r, 0, cz + Math.sin(ang) * r));
    }
  };

  // Urutan agar berjalan left-to-right di depan Sisi A (-X → +X), lalu belok kiri ke lorong kanan (+X, +Z → -Z),
  // lalu left-to-right di belakang Sisi B (+X → -X), lalu belok ke lorong kiri (-X, -Z → +Z)
  // Sudut (0 = +X, +PI/2 = +Z, PI = -X, -PI/2 = -Z)

  // Sudut kanan-depan (+halfX - r, +halfZ - r): dari +PI/2 ke 0
  pushArc(halfX - r, halfZ - r, Math.PI / 2, 0);
  // Sudut kanan-belakang (+halfX - r, -halfZ + r): dari 0 ke -PI/2
  pushArc(halfX - r, -halfZ + r, 0, -Math.PI / 2);
  // Sudut kiri-belakang (-halfX + r, -halfZ + r): dari -PI/2 ke -PI
  pushArc(-halfX + r, -halfZ + r, -Math.PI / 2, -Math.PI);
  // Sudut kiri-depan (-halfX + r, +halfZ - r): dari PI ke +PI/2
  pushArc(-halfX + r, halfZ - r, Math.PI, Math.PI / 2);

  // Tutup loop & hitung panjang kumulatif (arc-length parameterization agar kecepatan 100% konstan!)
  pts.push(pts[0].clone());

  const cumLen = [0];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += pts[i].distanceTo(pts[i - 1]);
    cumLen.push(total);
  }

  return { pts, cumLen, totalLength: total };
}

function sampleLoopAt(loop, uNorm) {
  const u = ((uNorm % 1) + 1) % 1;
  const targetS = u * loop.totalLength;
  const { pts, cumLen } = loop;

  let idx = 0;
  for (let i = 1; i < cumLen.length; i++) {
    if (cumLen[i] >= targetS) {
      idx = i - 1;
      break;
    }
  }

  const segLen = Math.max(1e-5, cumLen[idx + 1] - cumLen[idx]);
  const alpha = (targetS - cumLen[idx]) / segLen;
  const pos = new THREE.Vector3().lerpVectors(pts[idx], pts[idx + 1], alpha);
  const tangent = new THREE.Vector3().subVectors(pts[idx + 1], pts[idx]).normalize();
  return { pos, tangent };
}

// Menentukan nama zona yang sedang dilewati pengunjung POV untuk label informatif
function describeExploreZone(pos, specs) {
  const halfBanner = specs.L / 2;
  const wTxt = specs.walkway.toFixed(2).replace('.', ',');
  if (pos.x > halfBanner - 0.15) return `Lorong Kanan (+${wTxt} m) · Lengkung Kanan`;
  if (pos.x < -(halfBanner - 0.15)) return `Lorong Kiri (+${wTxt} m) · Lengkung Kiri`;
  if (pos.z >= 0) {
    if (pos.x < -1.5) return 'Sisi A · Melewati Booth 01';
    if (pos.x <= 1.5) return 'Sisi A · Melewati Booth 02';
    return 'Sisi A · Melewati Booth 03';
  } else {
    if (pos.x > 1.5) return 'Sisi B · Melewati Booth 04';
    if (pos.x >= -1.5) return 'Sisi B · Melewati Booth 05';
    return 'Sisi B · Melewati Booth 06';
  }
}

export class ExploreController {
  constructor() {
    this.group = new THREE.Group();
    this.walkers = [];
    this.loop = null;
    this.specs = null;
    this.phase = 0.78; // Mulai mendekati Booth 01 dari lorong kiri agar tur langsung dramatis!
    this.walkTime = 0;
    this.speedMps = 1.15; // Kecepatan jalan santai pameran ~1,15 m/detik
    this.paused = false;
    this._smoothLook = new THREE.Vector3(0, 1.2, 0);
    this._lookInitialized = false;
  }

  rebuild(specs, enabled) {
    this.specs = specs;
    // Bersihkan objek lama
    while (this.group.children.length > 0) {
      const child = this.group.children[0];
      child.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
      this.group.remove(child);
    }
    this.walkers = [];
    this.loop = null;

    if (!enabled) return;

    const { L, walkway, R, boothDepth } = specs;
    // Center lorong kiri & kanan berada di ±(4.5 + 0.5) = ±5.0 m (persis di tengah tambahan 1 m!)
    const halfX = L / 2 + walkway * 0.52;
    // Jalur depan/belakang: berada di tepi luar lantai kayu (bebas dari kursi, counter & standing poster)
    const walkZ = boothDepth >= 1.85 ? R + boothDepth - 0.16 : R + boothDepth + 0.16;
    const cornerR = 0.55;

    this.loop = createRoundedRectLoop(halfX, walkZ, cornerR, 14);

    // 1. Garis lintasan putus-putus biru halus di lantai untuk memvisualkan jalur explore 360°
    const pathPts = this.loop.pts.map((p) => new THREE.Vector3(p.x, FLOOR_HEIGHT + 0.008, p.z));
    const pathGeo = new THREE.BufferGeometry().setFromPoints(pathPts);
    const pathMat = new THREE.LineDashedMaterial({
      color: 0x0a58ca,
      dashSize: 0.24,
      gapSize: 0.16,
      transparent: true,
      opacity: 0.65,
    });
    const pathLine = new THREE.Line(pathGeo, pathMat);
    pathLine.computeLineDistances();
    this.group.add(pathLine);

    // 2. Chevron penunjuk arah kecil sepanjang lintasan (8 penanda arah)
    const chevronShape = new THREE.Shape();
    chevronShape.moveTo(0, 0.11);
    chevronShape.lineTo(0.08, -0.05);
    chevronShape.lineTo(0, -0.01);
    chevronShape.lineTo(-0.08, -0.05);
    chevronShape.closePath();
    const chevronGeo = new THREE.ShapeGeometry(chevronShape);
    chevronGeo.rotateX(-Math.PI / 2);
    const chevronMat = new THREE.MeshBasicMaterial({
      color: 0x0a58ca,
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
    });

    for (let i = 0; i < 8; i++) {
      const { pos, tangent } = sampleLoopAt(this.loop, i / 8 + 0.04);
      const chev = new THREE.Mesh(chevronGeo, chevronMat);
      chev.position.set(pos.x, FLOOR_HEIGHT + 0.009, pos.z);
      chev.rotation.y = Math.atan2(tangent.x, tangent.z) + Math.PI;
      this.group.add(chev);
    }

    // 3. 4 Pengunjung animasi (skala manusia 1,70 m) mengelilingi booth secara berkesinambungan
    const walkerColors = [0x0a58ca, 0x1e293b, 0x334155, 0x475569];
    for (let i = 0; i < 4; i++) {
      const fig = createHumanScaleFigure(walkerColors[i], 0.88);
      fig.userData = {
        offset: i * 0.25,
        stridePhase: i * 1.6,
      };
      this.group.add(fig);
      this.walkers.push(fig);
    }

    this._lookInitialized = false;
  }

  resetPOVLook() {
    this._lookInitialized = false;
  }

  update(dt, camera, controls, povMode) {
    if (!this.loop || this.walkers.length === 0) return null;

    if (!this.paused) {
      const du = (this.speedMps * dt) / this.loop.totalLength;
      this.phase = (this.phase + du) % 1;
      this.walkTime += dt;
    }

    let povZoneLabel = null;

    for (let i = 0; i < this.walkers.length; i++) {
      const w = this.walkers[i];
      const u = (this.phase + w.userData.offset) % 1;
      const { pos, tangent } = sampleLoopAt(this.loop, u);

      // Sembunyikan figur #0 ketika kamera POV sedang berada di posisi matanya
      const isPOVWalker = i === 0 && povMode;
      w.visible = !isPOVWalker;

      const stride = this.walkTime * 5.2 + w.userData.stridePhase;
      const bob = this.paused ? 0 : Math.abs(Math.sin(stride)) * 0.024;
      const swing = this.paused ? 0 : Math.sin(stride) * 0.36;

      w.position.set(pos.x, FLOOR_HEIGHT + bob, pos.z);
      w.rotation.y = Math.atan2(tangent.x, tangent.z);

      const leftLeg = w.getObjectByName('leftLeg');
      const rightLeg = w.getObjectByName('rightLeg');
      const leftArm = w.getObjectByName('leftArm');
      const rightArm = w.getObjectByName('rightArm');
      if (leftLeg) leftLeg.rotation.x = swing;
      if (rightLeg) rightLeg.rotation.x = -swing;
      if (leftArm) leftArm.rotation.x = -swing * 0.65;
      if (rightArm) rightArm.rotation.x = swing * 0.65;

      // Update kamera Tur POV 360° mengikuti pengunjung #0 pada ketinggian mata 1,64 m
      if (isPOVWalker && camera && controls) {
        // Geser sedikit ke luar (0.28 m) agar pandangan booth & banner lebih lega
        const outDir = new THREE.Vector3(-tangent.z, 0, tangent.x); // normal ke arah luar loop
        const eyePos = new THREE.Vector3(
          pos.x + outDir.x * 0.28,
          FLOOR_HEIGHT + 1.62 + bob * 0.4,
          pos.z + outDir.z * 0.28
        );

        // Arah pandang: gabungan maju 2.2 m + menoleh halus ke arah struktur banner tengah
        const ahead = sampleLoopAt(this.loop, (u + 0.065) % 1).pos;
        const inwardTarget = new THREE.Vector3(
          THREE.MathUtils.clamp(ahead.x * 0.72, -4.3, 4.3),
          FLOOR_HEIGHT + Math.min(1.28, this.specs.H * 0.58),
          THREE.MathUtils.clamp(ahead.z * 0.15, -this.specs.R, this.specs.R)
        );
        const rawLook = new THREE.Vector3().lerpVectors(
          new THREE.Vector3(ahead.x, FLOOR_HEIGHT + 1.38, ahead.z),
          inwardTarget,
          0.56
        );

        if (!this._lookInitialized) {
          this._smoothLook.copy(rawLook);
          this._lookInitialized = true;
        } else {
          const smoothAlpha = Math.min(1, dt * 4.2);
          this._smoothLook.lerp(rawLook, smoothAlpha);
        }

        camera.position.lerp(eyePos, Math.min(1, dt * 6.0));
        controls.target.copy(this._smoothLook);
        povZoneLabel = describeExploreZone(pos, this.specs);
      }
    }

    if (!povZoneLabel) {
      const lead = sampleLoopAt(this.loop, this.phase).pos;
      povZoneLabel = describeExploreZone(lead, this.specs);
    }

    return povZoneLabel;
  }
}
