import { formatM, getBoothDefinitions } from './config.js';

// Controller UI minimalis: binding menu tampilan, kamera, simulasi explore 360°, & info booth
export function initUI(state, handlers) {
  const els = {
    camBtns: document.querySelectorAll('[data-cam]'),

    drawer: document.getElementById('inspector-drawer'),
    drawerToggle: document.getElementById('drawer-toggle'),

    toggles: {
      showDimensions: document.getElementById('toggle-dimensions'),
      showFurniture: document.getElementById('toggle-furniture'),
      showSpotlights: document.getElementById('toggle-spotlights'),
      showHumans: document.getElementById('toggle-humans'),
      exploreSim: document.getElementById('toggle-explore-sim'),
      explorePOV: document.getElementById('toggle-explore-pov'),
    },

    // Floating Explore 360° control bar
    exploreBar: document.getElementById('explore-bar'),
    exploreZone: document.getElementById('explore-zone-label'),
    explorePauseBtn: document.getElementById('explore-pause-btn'),
    explorePovBtn: document.getElementById('explore-pov-btn'),
    exploreStopBtn: document.getElementById('explore-stop-btn'),

    mFootprint: document.getElementById('metric-footprint'),
    mBanner: document.getElementById('metric-banner'),
    mCornerFlat: document.getElementById('metric-corner-flat'),
    mDepth: document.getElementById('metric-depth'),
    mDepthCard: document.getElementById('metric-depth-card'),

    boothCard: document.getElementById('booth-detail-card'),
    boothCardTitle: document.getElementById('booth-card-title'),
    boothCardSub: document.getElementById('booth-card-sub'),
    boothCardSpecs: document.getElementById('booth-card-specs'),
    boothCardClose: document.getElementById('booth-card-close'),

    hint: document.getElementById('interaction-hint'),
  };

  els.camBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      handlers.onSelectCamera(btn.dataset.cam);
    });
  });

  els.drawerToggle.addEventListener('click', () => {
    const collapsed = els.drawer.classList.toggle('collapsed');
    els.drawerToggle.setAttribute('aria-expanded', String(!collapsed));
  });

  Object.entries(els.toggles).forEach(([key, input]) => {
    if (!input) return;
    input.addEventListener('change', (e) => {
      handlers.onUpdateState({ [key]: e.target.checked });
    });
  });

  // Floating Explore Controls
  els.explorePauseBtn.addEventListener('click', () => handlers.onToggleExplorePause());
  els.explorePovBtn.addEventListener('click', () => handlers.onToggleExplorePOV());
  els.exploreStopBtn.addEventListener('click', () => handlers.onStopExplore());

  els.boothCardClose.addEventListener('click', () => handlers.onSelectBooth(null));

  function sync(currentState, specs) {
    els.camBtns.forEach((b) => {
      const isExploreBtn = b.dataset.cam === 'explore';
      const active = isExploreBtn
        ? currentState.exploreSim
        : b.dataset.cam === currentState.activeCamera && !currentState.explorePOV;
      b.classList.toggle('active', active);
    });

    Object.entries(els.toggles).forEach(([key, input]) => {
      if (input) input.checked = Boolean(currentState[key]);
    });

    // Explore floating bar
    els.exploreBar.classList.toggle('visible', Boolean(currentState.exploreSim));
    document.body.classList.toggle('explore-active', Boolean(currentState.exploreSim));
    els.explorePovBtn.textContent = currentState.explorePOV ? 'Mode: Tur POV' : 'Mode: Orbit Bebas';
    els.explorePovBtn.classList.toggle('active', Boolean(currentState.explorePOV));

    // Bottom live metrics strip (Datar 9 m + Lengkung = 9,8 m · Keliling 20,51 m · File 21×2 m)
    els.mFootprint.textContent = `${formatM(specs.lotL, 1)} × ${formatM(specs.totalWidth, 2)} m`;
    els.mBanner.textContent = `${formatM(specs.perimeter, 2)} m (+49 cm bleed)`;
    els.mCornerFlat.textContent = `${formatM(specs.cornerBoothFlat, 2)} m`;
    els.mDepth.textContent = `${formatM(specs.walkway, 2)} m`;
    els.mDepthCard.classList.toggle('warn', Boolean(specs.walkwayTight));

    if (currentState.selectedBooth) {
      const def = getBoothDefinitions(specs).find((b) => b.num === currentState.selectedBooth);
      if (def) {
        els.boothCard.classList.add('visible');
        els.boothCardTitle.textContent = def.label;
        els.boothCardSub.textContent = `Sisi ${def.side} · ${def.positionType}`;
        els.boothCardSpecs.innerHTML = `
          <div class="b-spec"><span>Area Booth</span><strong>3,00 × ${formatM(specs.boothDepth)} m</strong></div>
          <div class="b-spec"><span>Backdrop Datar</span><strong>${formatM(def.flatWidth)} m</strong></div>
          <div class="b-spec"><span>Furnitur</span><strong>2 Kursi · Rak · Poster</strong></div>
          <div class="b-spec"><span>Pencahayaan</span><strong>5 Lampu / Sisi</strong></div>
        `;
      }
    } else {
      els.boothCard.classList.remove('visible');
    }
  }

  let lastZoneText = '';
  function setExploreZoneText(text) {
    if (text !== lastZoneText) {
      lastZoneText = text;
      els.exploreZone.textContent = text;
    }
  }

  function setExplorePaused(paused) {
    els.explorePauseBtn.textContent = paused ? 'Lanjut' : 'Jeda';
  }

  function hideHint() {
    if (els.hint) els.hint.classList.add('hidden');
  }

  return { sync, hideHint, setExploreZoneText, setExplorePaused };
}
