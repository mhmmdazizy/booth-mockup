import * as THREE from 'three';
import { FLOOR_HEIGHT, getBoothDefinitions, formatM, formatCm } from './config.js';

// Membuat garis dimensi arsitektural 3D (garis utama + 2 tick ujung tegak lurus)
function createDimensionLine(p1, p2, tickDir, tickLen, color = 0x334155) {
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.72 });
  const pts = [
    p1, p2,
    p1.clone().addScaledVector(tickDir, -tickLen),
    p1.clone().addScaledVector(tickDir, tickLen),
    p2.clone().addScaledVector(tickDir, -tickLen),
    p2.clone().addScaledVector(tickDir, tickLen),
  ];
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  return new THREE.LineSegments(geo, mat);
}

// Builder semua garis dimensi 3D (Kavling 11m = 1m + 9m + 1m) + anchor label HTML
export function buildDimensions(specs, showDimensions) {
  const group = new THREE.Group();
  const anchors = [];

  if (!showDimensions) {
    return { dimGroup: group, anchors };
  }

  const { L, lotL, walkway, R, D, H, boothDepth, totalWidth, depthTight } = specs;
  const halfLotL = lotL / 2; // 5.5 m
  const halfL = L / 2;       // 4.5 m
  const halfW = totalWidth / 2;
  const yFloor = 0.018;

  // 1. Panjang Total Kavling 11,00 m (di depan Sisi A luar dengan jarak lega dari garis 9 m)
  const outerFrontZ = halfW + 0.96;
  group.add(
    createDimensionLine(
      new THREE.Vector3(-halfLotL, yFloor, outerFrontZ),
      new THREE.Vector3(halfLotL, yFloor, outerFrontZ),
      new THREE.Vector3(0, 0, 1),
      0.11,
      0x0f172a
    )
  );
  anchors.push({
    id: 'dim-total-lot',
    pos: new THREE.Vector3(0, yFloor, outerFrontZ),
    text: `Kavling ${formatM(lotL)} m`,
    kind: 'dim-strong',
  });

  // 1b. Breakdown depan dalam: 1,00 m (kiri) + 9,00 m (zona booth/banner) + 1,00 m (kanan)
  const innerFrontZ = halfW + 0.34;
  group.add(
    createDimensionLine(
      new THREE.Vector3(-halfLotL, yFloor, innerFrontZ),
      new THREE.Vector3(-halfL, yFloor, innerFrontZ),
      new THREE.Vector3(0, 0, 1),
      0.08,
      0x2563eb
    )
  );
  anchors.push({
    id: 'dim-walk-l',
    pos: new THREE.Vector3(-halfL - walkway / 2, yFloor, innerFrontZ),
    text: `+${formatM(walkway, 2)} m`,
    kind: specs.walkwayTight ? 'dim-warn' : 'dim-accent',
  });

  group.add(
    createDimensionLine(
      new THREE.Vector3(-halfL, yFloor, innerFrontZ),
      new THREE.Vector3(halfL, yFloor, innerFrontZ),
      new THREE.Vector3(0, 0, 1),
      0.08,
      0x475569
    )
  );
  anchors.push({
    id: 'dim-banner-l',
    pos: new THREE.Vector3(0, yFloor, innerFrontZ),
    text: `Struktur ${formatM(L, 2)} m`,
    kind: 'dim-subtle',
  });

  group.add(
    createDimensionLine(
      new THREE.Vector3(halfL, yFloor, innerFrontZ),
      new THREE.Vector3(halfLotL, yFloor, innerFrontZ),
      new THREE.Vector3(0, 0, 1),
      0.08,
      0x2563eb
    )
  );
  anchors.push({
    id: 'dim-walk-r',
    pos: new THREE.Vector3(halfL + walkway / 2, yFloor, innerFrontZ),
    text: `+${formatM(walkway, 2)} m`,
    kind: specs.walkwayTight ? 'dim-warn' : 'dim-accent',
  });

  // 2. Segmen 3,00 m per booth (di sisi belakang B)
  const backZ = -(halfW + 0.38);
  [-3, 0, 3].forEach((cx, idx) => {
    group.add(
      createDimensionLine(
        new THREE.Vector3(cx - 1.5, yFloor, backZ),
        new THREE.Vector3(cx + 1.5, yFloor, backZ),
        new THREE.Vector3(0, 0, 1),
        0.08,
        0x64748b
      )
    );
    anchors.push({
      id: `dim-seg-${idx}`,
      pos: new THREE.Vector3(cx, yFloor, backZ),
      text: '3,00 m',
      kind: 'dim-subtle',
    });
  });

  // 3. Kedalaman Booth & Tebal Struktur Tengah D (di sisi kiri luar kavling 11 m)
  const leftX = -halfLotL - 0.42;
  const depthColor = depthTight ? 0xd97706 : 0x334155;

  group.add(
    createDimensionLine(
      new THREE.Vector3(leftX, yFloor, R),
      new THREE.Vector3(leftX, yFloor, R + boothDepth),
      new THREE.Vector3(1, 0, 0),
      0.09,
      depthColor
    )
  );
  anchors.push({
    id: 'dim-depth-a',
    pos: new THREE.Vector3(leftX, yFloor, R + boothDepth / 2),
    text: `${formatM(boothDepth)} m`,
    kind: depthTight ? 'dim-warn' : 'dim-normal',
  });

  group.add(
    createDimensionLine(
      new THREE.Vector3(leftX, yFloor, -R),
      new THREE.Vector3(leftX, yFloor, R),
      new THREE.Vector3(1, 0, 0),
      0.09,
      0x2563eb
    )
  );
  anchors.push({
    id: 'dim-core-d',
    pos: new THREE.Vector3(leftX - 0.12, yFloor, 0),
    text: `Core ${formatCm(D)} cm`,
    kind: 'dim-accent',
  });

  // 4. Total Lebar Lahan Island (di sisi kanan luar kavling 11 m)
  const rightX = halfLotL + 0.48;
  group.add(
    createDimensionLine(
      new THREE.Vector3(rightX, yFloor, -halfW),
      new THREE.Vector3(rightX, yFloor, halfW),
      new THREE.Vector3(1, 0, 0),
      0.11,
      0x1e293b
    )
  );
  anchors.push({
    id: 'dim-total-w',
    pos: new THREE.Vector3(rightX, yFloor, 0),
    text: `Total ${formatM(totalWidth)} m`,
    kind: 'dim-strong',
  });

  // 5. Tinggi Banner Vertikal H (di ujung kiri struktur kapsul 9 m)
  const hX = -halfL - 0.18;
  const hZ = R + 0.08;
  group.add(
    createDimensionLine(
      new THREE.Vector3(hX, FLOOR_HEIGHT, hZ),
      new THREE.Vector3(hX, FLOOR_HEIGHT + H, hZ),
      new THREE.Vector3(1, 0, 0),
      0.08,
      0x2563eb
    )
  );
  anchors.push({
    id: 'dim-height',
    pos: new THREE.Vector3(hX, FLOOR_HEIGHT + H / 2, hZ),
    text: `Tinggi ${formatM(H)} m`,
    kind: 'dim-accent',
  });

  // 6. Badge interaktif untuk ke-6 booth di tepi depan masing-masing booth
  const booths = getBoothDefinitions(specs);
  booths.forEach((b) => {
    const sign = b.side === 'A' ? 1 : -1;
    anchors.push({
      id: `booth-pin-${b.num}`,
      pos: new THREE.Vector3(b.cx, FLOOR_HEIGHT + 0.04, b.wallZ + sign * (boothDepth - 0.18)),
      text: `B${b.num}`,
      boothNum: b.num,
      kind: 'booth-pin',
    });
  });

  return { dimGroup: group, anchors };
}

// Memproyeksikan anchor 3D ke elemen DOM 2D dengan oklusi analitik terhadap banner tengah
export class OverlayManager {
  constructor(containerEl, onSelectBooth) {
    this.container = containerEl;
    this.onSelectBooth = onSelectBooth;
    this.items = [];
    this._vec = new THREE.Vector3();
  }

  setAnchors(anchors, selectedBooth) {
    this.container.innerHTML = '';
    this.items = anchors.map((a) => {
      const el = document.createElement(a.kind === 'booth-pin' ? 'button' : 'div');
      el.className = `label-pill ${a.kind}`;
      if (a.kind === 'booth-pin' && a.boothNum === selectedBooth) {
        el.classList.add('active');
      }
      el.textContent = a.text;
      if (a.kind === 'booth-pin') {
        el.type = 'button';
        el.title = `Fokus ke Booth 0${a.boothNum}`;
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          this.onSelectBooth(a.boothNum);
        });
      }
      this.container.appendChild(el);
      return { anchor: a, el };
    });
  }

  update(camera, width, height, specs) {
    const camPos = camera.position;
    const bannerTopY = FLOOR_HEIGHT + (specs ? specs.H : 2.0) + 0.08;
    const halfBannerL = (specs ? specs.L : 9.0) / 2 + 0.05;

    for (let i = 0; i < this.items.length; i++) {
      const { anchor, el } = this.items[i];
      const pos = anchor.pos;

      let occluded = false;
      if (camPos.z * pos.z < -0.02) {
        const t = camPos.z / (camPos.z - pos.z);
        if (t > 0 && t < 1) {
          const ix = camPos.x + t * (pos.x - camPos.x);
          const iy = camPos.y + t * (pos.y - camPos.y);
          if (Math.abs(ix) <= halfBannerL && iy >= -0.05 && iy <= bannerTopY) {
            occluded = true;
          }
        }
      }

      if (occluded) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        continue;
      }

      this._vec.copy(pos).project(camera);

      if (this._vec.z > 1) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        continue;
      }

      const x = (this._vec.x * 0.5 + 0.5) * width;
      const y = (-this._vec.y * 0.5 + 0.5) * height;

      el.style.opacity = '1';
      if (anchor.kind === 'booth-pin') {
        el.style.pointerEvents = 'auto';
      }
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
    }
  }
}
