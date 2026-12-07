import * as THREE from 'three';

// Membuat tekstur kayu oak muda (blonde wood plank) menyerupai lantai & furnitur Mockup 3D
export function createWoodTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  // Base warm blonde oak
  ctx.fillStyle = '#E5C69D';
  ctx.fillRect(0, 0, 1024, 1024);

  const plankCount = 12;
  const plankH = 1024 / plankCount;

  // Seeded deterministic PRNG agar konsisten
  let seed = 42;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < plankCount; i++) {
    const y = i * plankH;
    const toneShift = (rand() - 0.5) * 14;
    const r = Math.min(255, Math.max(0, 229 + toneShift));
    const g = Math.min(255, Math.max(0, 196 + toneShift * 0.85));
    const b = Math.min(255, Math.max(0, 152 + toneShift * 0.7));

    ctx.fillStyle = `rgb(${r | 0}, ${g | 0}, ${b | 0})`;
    ctx.fillRect(0, y, 1024, plankH);

    // Subtle wood grain fibers
    for (let j = 0; j < 26; j++) {
      const gy = y + rand() * plankH;
      const alpha = 0.03 + rand() * 0.05;
      ctx.strokeStyle = rand() > 0.45
        ? `rgba(148, 105, 58, ${alpha.toFixed(3)})`
        : `rgba(252, 236, 210, ${(alpha * 0.9).toFixed(3)})`;
      ctx.lineWidth = 0.8 + rand() * 1.8;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      const waveAmp = 1.2 + rand() * 2.5;
      const freq = 0.005 + rand() * 0.008;
      for (let x = 0; x <= 1024; x += 64) {
        ctx.lineTo(x, gy + Math.sin(x * freq + i * 1.7) * waveAmp);
      }
      ctx.stroke();
    }

    // Subtle plank seam line
    ctx.fillStyle = 'rgba(130, 94, 56, 0.17)';
    ctx.fillRect(0, y, 1024, 1.5);

    // Staggered vertical plank joint
    const jointX = ((i * 317 + 140) % 900) + 60;
    ctx.fillStyle = 'rgba(130, 94, 56, 0.14)';
    ctx.fillRect(jointX, y, 1.5, plankH);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.2, 1.8);
  tex.anisotropy = 8;
  tex.userData.persistent = true;
  return tex;
}

// Membuat tekstur layar TV presentasi elegan
export function createTVScreenTexture(boothNum) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 288;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 512, 288);
  grad.addColorStop(0, '#0E1726');
  grad.addColorStop(0.55, '#13243F');
  grad.addColorStop(1, '#09111E');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 288);

  // Subtle screen sheen
  const sheen = ctx.createLinearGradient(0, 0, 320, 288);
  sheen.addColorStop(0, 'rgba(255,255,255,0.09)');
  sheen.addColorStop(0.4, 'rgba(255,255,255,0.02)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, 512, 288);

  // Minimal UI graphic on display
  ctx.fillStyle = 'rgba(56, 152, 255, 0.20)';
  ctx.beginPath();
  ctx.arc(395, 145, 76, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(96, 180, 255, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(395, 145, 52, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = '600 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`BOOTH 0${boothNum}`, 42, 118);

  ctx.fillStyle = 'rgba(148, 197, 255, 0.72)';
  ctx.font = '400 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('DISPLAY SHOWCASE · 55" 4K', 42, 146);

  // Minimal progress / bar accents
  ctx.fillStyle = '#2484F5';
  ctx.fillRect(42, 174, 140, 4);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(188, 174, 80, 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Membuat tekstur cover majalah/publikasi A4 untuk 4 rak di Rak Display Publikasi
export function createPublicationCoverTexture(tierIndex) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');

  const palettes = [
    { bg: '#F8FAFC', accent: '#0A58CA', block: '#DBEAFE', title: 'ANNUAL', sub: 'REPORT 2026' },
    { bg: '#FFFFFF', accent: '#1E293B', block: '#E2E8F0', title: 'CATALOG', sub: 'PRODUCT GUIDE' },
    { bg: '#EFF6FF', accent: '#1D4ED8', block: '#BFDBFE', title: 'INSIGHT', sub: 'INNOVATION' },
    { bg: '#F1F5F9', accent: '#0F172A', block: '#CBD5E1', title: 'PROFILE', sub: 'EXHIBITION' },
  ];
  const p = palettes[tierIndex % palettes.length];

  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, 256, 360);

  // Header editorial masthead
  ctx.fillStyle = p.accent;
  ctx.font = '800 32px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(p.title, 20, 52);

  ctx.fillStyle = '#64748B';
  ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(p.sub, 22, 74);

  // Graphic photo/illustration block
  ctx.fillStyle = p.block;
  ctx.fillRect(20, 96, 216, 174);

  ctx.fillStyle = p.accent;
  ctx.globalAlpha = 0.22;
  ctx.beginPath();
  ctx.arc(178, 172, 54, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Minimal editorial lines at bottom
  ctx.fillStyle = '#334155';
  ctx.fillRect(20, 290, 150, 7);
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(20, 308, 198, 5);
  ctx.fillRect(20, 322, 165, 5);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.userData.persistent = true;
  return tex;
}

// Fallback tekstur Standing Poster jika file Standing-Poster.jpg belum tersedia / gagal dimuat
export function createStandingPosterTexture(boothNum) {
  const canvas = document.createElement('canvas');
  canvas.width = 540;
  canvas.height = 760;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 540, 760);
  grad.addColorStop(0, '#16533E');
  grad.addColorStop(1, '#0E3026');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 540, 760);

  const topGrad = ctx.createLinearGradient(0, 0, 540, 150);
  topGrad.addColorStop(0, '#EA7016');
  topGrad.addColorStop(1, '#F59A23');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, 540, 150);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 18px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('CLOSING NASIONAL', 38, 52);
  ctx.font = '800 44px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Land4Lives', 36, 108);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.fillRect(38, 196, 210, 34);
  ctx.fillStyle = '#E6F4EC';
  ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`STANDING POSTER · 0${boothNum}`, 50, 218);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 48px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Desain Depan', 36, 304);
  ctx.fillText('Standing', 36, 360);
  ctx.fillText('Poster', 36, 416);

  ctx.fillStyle = '#F5A623';
  ctx.fillRect(38, 444, 92, 7);

  ctx.fillStyle = 'rgba(230, 244, 236, 0.88)';
  ctx.font = '500 20px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Ganti file Standing-Poster.jpg', 38, 496);

  ctx.fillStyle = '#F5A623';
  ctx.fillRect(0, 744, 540, 16);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Placeholder halus saat Banner-Booth.jpg sedang dimuat
export function createBannerPlaceholderTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, 0, canvas.height);
  bg.addColorStop(0, '#EA7619');
  bg.addColorStop(0.58, '#D97B29');
  bg.addColorStop(1, '#266852');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.userData.persistent = true;
  return tex;
}

// Loader gambar lokal asinkron
export function loadImageAsset(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = url;
  });
}

// Mengonversi gambar lokal menjadi THREE.CanvasTexture yang aman terhadap batas MAX_TEXTURE_SIZE GPU
export function createImageCanvasTexture(img, targetW, targetH, options = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(targetW));
  canvas.height = Math.max(1, Math.round(targetH));
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  // Verifikasi canvas tidak terkena restriksi CORS/file:// sebelum diunggah ke WebGL
  ctx.getImageData(0, 0, 1, 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = options.wrapS ?? THREE.ClampToEdgeWrapping;
  tex.wrapT = options.wrapT ?? THREE.ClampToEdgeWrapping;
  tex.anisotropy = options.anisotropy ?? 8;
  tex.needsUpdate = true;
  tex.userData.persistent = true;
  return tex;
}
