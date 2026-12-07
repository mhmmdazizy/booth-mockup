// Konfigurasi & kalkulasi geometri untuk 6 Booth Exhibition (2×3 m) pada Kavling 11 m + Banner Seamless 360° (Datar 9 m + Lengkung, File 21×2 m)

export const BOOTH_LENGTH = 3.0;          // 3m lebar muka per booth (datar penuh di ke-6 booth)
export const BOOTHS_PER_SIDE = 3;
export const BANNER_LENGTH = BOOTH_LENGTH * BOOTHS_PER_SIDE; // 9.0m panjang bidang datar 3 booth per sisi
export const LOT_LENGTH = 11.0;           // 11.0m total panjang kavling/flooring
export const TOTAL_LENGTH = BANNER_LENGTH; // Alias kompatibilitas bidang datar 9m
export const FLOOR_HEIGHT = 0.055;        // 5.5cm tinggi panggung lantai kayu

// 10 unit lampu sorot total: 5 unit per sisi, terdistribusi merata (jarak 1,80 m) pada bentangan datar 9 m
export const SPOTLIGHT_X_POSITIONS = [-3.6, -1.8, 0.0, 1.8, 3.6];
export const TOTAL_SPOTLIGHTS = SPOTLIGHT_X_POSITIONS.length * 2; // 10 unit

// Asset gambar yang dapat diganti langsung di folder proyek
export const BANNER_IMAGE_PATH = './Banner-Booth.jpg';
export const STANDING_POSTER_IMAGE_PATH = './Standing-Poster.jpg';

// Dimensi terkunci (fix): tebal struktur tengah 80 cm, tinggi banner 2 m, kedalaman booth penuh 2 m, file cetak 21×2 m
export const FIXED_CORE_THICKNESS = 0.80;
export const FIXED_BANNER_HEIGHT = 2.00;
export const FIXED_BOOTH_DEPTH = 2.00;
export const PRINT_FILE_LENGTH = 21.00;

export const DEFAULT_STATE = {
  showDimensions: true,
  showFurniture: true,
  showSpotlights: true,
  showHumans: false,
  exploreSim: false,        // Simulasi pengunjung muterin booth di lantai 11m
  explorePOV: false,        // Kamera tur eye-level mengikuti jalur explore 360°
  selectedBooth: null,      // null | 1..6
  activeCamera: 'iso',      // 'iso' | 'top' | 'single' | 'curve' | 'eye' | 'explore'
};

export function computeSpecs() {
  const lotL = LOT_LENGTH;         // 11.0m (panjang total kavling/flooring)
  const D = FIXED_CORE_THICKNESS;  // 0.80m
  const R = D / 2;                 // 0.40m
  const H = FIXED_BANNER_HEIGHT;   // 2.00m
  const boothDepth = FIXED_BOOTH_DEPTH; // 2.00m (kavling booth penuh 2 m)
  const totalWidth = boothDepth * 2 + D; // 4.80m

  // Bidang datar penuh 9,00 m per sisi + 2 lengkung (R = 0,40 m) menjorok keluar => struktur 9,80 m, lorong 0,60 m
  const flatSideLength = BANNER_LENGTH;                // 9.00m
  const L = flatSideLength + D;                        // 9.80m
  const walkway = (lotL - L) / 2;                      // 0.60m
  const cornerBoothFlat = BOOTH_LENGTH;                // 3.00m (penuh)
  const centerBoothFlat = BOOTH_LENGTH;                // 3.00m (penuh)
  const arcEndLength = Math.PI * R;                    // 1.2566m
  const perimeter = 2 * flatSideLength + 2 * arcEndLength; // 20.5133m
  const printFileLength = PRINT_FILE_LENGTH;           // 21.00m
  const bleedLength = Math.max(0, printFileLength - perimeter); // 0.4867m (48,7 cm)
  const activeU = perimeter / printFileLength;
  const totalArea = lotL * totalWidth;
  const bannerArea = perimeter * H;

  // Pembagian 8 zona berurutan pada bentangan aktif [0 .. perimeter]
  const rawZones = [
    { id: 'B1', label: 'Booth 01', short: 'B1', type: 'corner', side: 'A', length: cornerBoothFlat, boothNum: 1 },
    { id: 'B2', label: 'Booth 02', short: 'B2', type: 'center', side: 'A', length: centerBoothFlat, boothNum: 2 },
    { id: 'B3', label: 'Booth 03', short: 'B3', type: 'corner', side: 'A', length: cornerBoothFlat, boothNum: 3 },
    { id: 'CR', label: 'Lengkung Kanan', short: 'R-Cap', type: 'curve', side: 'R', length: arcEndLength, boothNum: null },
    { id: 'B4', label: 'Booth 04', short: 'B4', type: 'corner', side: 'B', length: cornerBoothFlat, boothNum: 4 },
    { id: 'B5', label: 'Booth 05', short: 'B5', type: 'center', side: 'B', length: centerBoothFlat, boothNum: 5 },
    { id: 'B6', label: 'Booth 06', short: 'B6', type: 'corner', side: 'B', length: cornerBoothFlat, boothNum: 6 },
    { id: 'CL', label: 'Lengkung Kiri', short: 'L-Cap', type: 'curve', side: 'L', length: arcEndLength, boothNum: null },
  ];

  let cursor = 0;
  const zones = rawZones.map((z) => {
    const start = cursor;
    const end = cursor + z.length;
    cursor = end;
    return { ...z, start, end, uStart: start / perimeter, uEnd: end / perimeter };
  });

  return {
    L,
    lotL,
    walkway,
    walkwayTight: walkway < 0.75,
    D,
    R,
    H,
    boothDepth,
    totalWidth,
    totalArea,
    flatSideLength,
    cornerBoothFlat,
    centerBoothFlat,
    arcEndLength,
    perimeter,
    printFileLength,
    bleedLength,
    activeU,
    bannerArea,
    zones,
    depthTight: false,
  };
}

// Koordinat 6 booth di ruang 3D (tetap berada di rentang X = -4.5 .. +4.5 m, dengan lorong 1 m di kiri & kanan)
export function getBoothDefinitions(specs) {
  const { R, boothDepth, cornerBoothFlat, centerBoothFlat } = specs;
  const halfDepth = boothDepth / 2;
  return [
    {
      num: 1, label: 'Booth 01', side: 'A', positionType: 'Ujung Kiri',
      cx: -3.0, cz: R + halfDepth, wallZ: R, rotY: 0,
      flatWidth: cornerBoothFlat, isCorner: true,
    },
    {
      num: 2, label: 'Booth 02', side: 'A', positionType: 'Tengah',
      cx: 0.0, cz: R + halfDepth, wallZ: R, rotY: 0,
      flatWidth: centerBoothFlat, isCorner: false,
    },
    {
      num: 3, label: 'Booth 03', side: 'A', positionType: 'Ujung Kanan',
      cx: 3.0, cz: R + halfDepth, wallZ: R, rotY: 0,
      flatWidth: cornerBoothFlat, isCorner: true,
    },
    {
      num: 4, label: 'Booth 04', side: 'B', positionType: 'Ujung Kanan (Belakang)',
      cx: 3.0, cz: -(R + halfDepth), wallZ: -R, rotY: Math.PI,
      flatWidth: cornerBoothFlat, isCorner: true,
    },
    {
      num: 5, label: 'Booth 05', side: 'B', positionType: 'Tengah (Belakang)',
      cx: 0.0, cz: -(R + halfDepth), wallZ: -R, rotY: Math.PI,
      flatWidth: centerBoothFlat, isCorner: false,
    },
    {
      num: 6, label: 'Booth 06', side: 'B', positionType: 'Ujung Kiri (Belakang)',
      cx: -3.0, cz: -(R + halfDepth), wallZ: -R, rotY: Math.PI,
      flatWidth: cornerBoothFlat, isCorner: true,
    },
  ];
}

export function formatM(val, digits = 2) {
  return val.toFixed(digits).replace('.', ',');
}

export function formatCm(val) {
  return Math.round(val * 100).toString();
}
