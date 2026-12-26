// Real-time rear camera scanner, freeze frame, zoom, reticle, and interactive alignment markers
import { getState, updateState, resetCameraMarkers } from './storage.js';

const MARKER_META = {
  pulley: {
    name: 'Polea del cigüeñal',
    short: 'Polea',
    color: '#38BDF8',
    guide: 'Encuadra el borde exterior de la polea inferior del cigüeñal. Ajusta el radio para igualar su tamaño.'
  },
  pointer: {
    name: 'Indicador fijo del motor',
    short: 'Indicador',
    color: '#F97316',
    guide: 'Ubica la punta o placa fija con grados en la tapa de distribución. Gira su ángulo si es necesario.'
  },
  tdc: {
    name: 'Marca de PMS (0°)',
    short: 'PMS 0°',
    color: '#F59E0B',
    guide: 'Señala la muesca o ranura principal de 0° (PMS) en el borde de la polea del cigüeñal.'
  },
  advance: {
    name: 'Marcas de avance',
    short: 'Avance',
    color: '#22C55E',
    guide: 'Marca la referencia visual de avance en la escala o polea. Solo guía visual (no medición estroboscópica).'
  }
};

export function initCameraModule({ onToast }) {
  const els = {
    video: document.getElementById('camera-video'),
    canvas: document.getElementById('camera-canvas'),
    viewportFrame: document.getElementById('viewport-frame'),
    startOverlay: document.getElementById('camera-start-overlay'),
    errorBox: document.getElementById('camera-error-box'),
    btnStartCam: document.getElementById('btn-start-camera'),
    btnStartPractice: document.getElementById('btn-start-practice'),
    btnToggleCam: document.getElementById('btn-cam-power'),
    btnFreeze: document.getElementById('btn-cam-freeze'),
    btnReticle: document.getElementById('btn-cam-reticle'),
    btnAlign: document.getElementById('btn-cam-align'),
    btnTorch: document.getElementById('btn-cam-torch'),
    btnSwitchLens: document.getElementById('btn-cam-switch'),
    btnSaveSnap: document.getElementById('btn-cam-snapshot'),
    btnResetMarkers: document.getElementById('btn-reset-markers'),
    hudModeDot: document.getElementById('hud-mode-dot'),
    hudModeText: document.getElementById('hud-mode-text'),
    hudZoomText: document.getElementById('hud-zoom-text'),
    hudAlignBadge: document.getElementById('hud-align-badge'),
    zoomSlider: document.getElementById('zoom-slider'),
    zoomOutBtn: document.getElementById('btn-zoom-out'),
    zoomInBtn: document.getElementById('btn-zoom-in'),
    zoomPresetBtns: document.querySelectorAll('[data-zoom-preset]'),
    markerTabs: document.querySelectorAll('[data-marker-key]'),
    guideTitle: document.getElementById('marker-guide-title'),
    guideDesc: document.getElementById('marker-guide-desc'),
    extraControlWrap: document.getElementById('marker-extra-control'),
    dpadBtns: document.querySelectorAll('[data-dpad]'),
    alignAngleValue: document.getElementById('align-angle-value'),
    alignStatusTag: document.getElementById('align-status-tag'),
    practiceBar: document.getElementById('practice-sim-bar'),
    practiceAngleSlider: document.getElementById('practice-pulley-angle'),
    practiceAngleLabel: document.getElementById('practice-angle-label')
  };

  const ctx = els.canvas.getContext('2d');
  const frozenCanvas = document.createElement('canvas');
  const frozenCtx = frozenCanvas.getContext('2d');

  let stream = null;
  let videoTrack = null;
  let mode = 'idle'; // idle | live | practice
  let isFrozen = false;
  let torchOn = false;
  let torchSupported = false;
  let hwZoomRange = null;
  let videoDevices = [];
  let currentDeviceIdx = 0;
  let rafId = null;
  let practicePulleyDeg = 10; // simulated pulley notch offset for practice mode

  // Pointer & pinch tracking
  const activePointers = new Map();
  let draggingMarker = null;
  let pinchStartDist = 0;
  let pinchStartZoom = 1;

  function resizeCanvas() {
    const rect = els.viewportFrame.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(rect.width * dpr);
    const h = Math.round(rect.height * dpr);
    if (els.canvas.width !== w || els.canvas.height !== h) {
      els.canvas.width = w;
      els.canvas.height = h;
    }
  }

  function showError(msg) {
    if (!msg) {
      els.errorBox.textContent = '';
      els.errorBox.classList.add('hidden');
      return;
    }
    els.errorBox.textContent = msg;
    els.errorBox.classList.remove('hidden');
  }

  function stopStream() {
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      stream = null;
      videoTrack = null;
    }
    torchOn = false;
    torchSupported = false;
    hwZoomRange = null;
    els.video.srcObject = null;
  }

  async function refreshDevices() {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      videoDevices = devices.filter((d) => d.kind === 'videoinput');
      if (els.btnSwitchLens) {
        els.btnSwitchLens.classList.toggle('hidden', videoDevices.length < 2);
      }
    } catch {
      videoDevices = [];
    }
  }

  async function startCamera(deviceId = null) {
    showError('');
    isFrozen = false;

    if (!window.isSecureContext && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
      showError(
        'La cámara requiere conexión segura HTTPS. Abre esta aplicación mediante HTTPS (o localhost), o usa el Modo Práctica para probar las marcas.'
      );
      return false;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showError(
        'Este navegador no soporta acceso WebRTC a la cámara. Usa Safari en iPhone o Chrome en Android, o prueba el Modo Práctica.'
      );
      return false;
    }

    stopStream();

    const primaryConstraints = {
      audio: false,
      video: deviceId
        ? { deviceId: { exact: deviceId }, width: { ideal: 1920 }, height: { ideal: 1080 } }
        : { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }
    };

    try {
      stream = await navigator.mediaDevices.getUserMedia(primaryConstraints);
    } catch (firstErr) {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: true });
      } catch (fallbackErr) {
        const name = fallbackErr?.name || firstErr?.name || '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          showError(
            'Permiso de cámara denegado. Habilita el permiso de cámara en la configuración de Safari/Chrome para este sitio y vuelve a intentarlo.'
          );
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          showError('No se encontró una cámara disponible en este dispositivo. Puedes usar el Modo Práctica.');
        } else {
          showError(`No se pudo iniciar la cámara (${name || 'error desconocido'}). Verifica permisos y conexión HTTPS.`);
        }
        return false;
      }
    }

    els.video.srcObject = stream;
    els.video.setAttribute('playsinline', 'true');
    els.video.muted = true;

    try {
      await els.video.play();
    } catch {
      // Some browsers resolve play automatically on metadata
    }

    videoTrack = stream.getVideoTracks()[0] || null;
    if (videoTrack && typeof videoTrack.getCapabilities === 'function') {
      try {
        const caps = videoTrack.getCapabilities();
        torchSupported = Boolean(caps.torch);
        if (caps.zoom && typeof caps.zoom.min === 'number' && typeof caps.zoom.max === 'number') {
          hwZoomRange = { min: caps.zoom.min, max: caps.zoom.max };
        }
      } catch {
        torchSupported = false;
      }
    }

    await refreshDevices();
    mode = 'live';
    els.startOverlay.classList.add('hidden');
    els.practiceBar.classList.add('hidden');
    updateControlStates();
    applyHardwareZoom(getState().camera.zoom);
    startRenderLoop();
    onToast('Cámara trasera activa. Recuerda: referencia visual únicamente');
    return true;
  }

  function startPracticeMode() {
    showError('');
    stopStream();
    isFrozen = false;
    mode = 'practice';
    els.startOverlay.classList.add('hidden');
    els.practiceBar.classList.remove('hidden');
    updateControlStates();
    startRenderLoop();
    onToast('Modo práctica activo: arrastra las marcas para entrenar la alineación');
  }

  function stopCameraToIdle() {
    stopStream();
    isFrozen = false;
    mode = 'idle';
    els.startOverlay.classList.remove('hidden');
    els.practiceBar.classList.add('hidden');
    updateControlStates();
  }

  async function applyHardwareZoom(zoomVal) {
    if (!videoTrack || !hwZoomRange || typeof videoTrack.applyConstraints !== 'function') return;
    const clamped = Math.min(hwZoomRange.max, Math.max(hwZoomRange.min, zoomVal));
    try {
      await videoTrack.applyConstraints({ advanced: [{ zoom: clamped }] });
    } catch {
      // Digital zoom on canvas handles fallback smoothly
    }
  }

  async function toggleTorch() {
    if (!videoTrack || !torchSupported) {
      onToast('Linterna no disponible en este navegador o dispositivo');
      return;
    }
    try {
      torchOn = !torchOn;
      await videoTrack.applyConstraints({ advanced: [{ torch: torchOn }] });
      updateControlStates();
    } catch {
      torchOn = false;
      onToast('No se pudo controlar la linterna');
    }
  }

  function toggleFreeze() {
    if (mode === 'idle') {
      onToast('Activa primero la cámara o el modo práctica');
      return;
    }

    if (!isFrozen) {
      // Capture current unzoomed source image (1x, without overlays) so digital zoom applies cleanly without compounding
      resizeCanvas();
      frozenCanvas.width = els.canvas.width;
      frozenCanvas.height = els.canvas.height;
      drawBackgroundLayer(frozenCtx, frozenCanvas.width, frozenCanvas.height, 1);
      isFrozen = true;
      onToast('Imagen congelada: puedes hacer zoom y ajustar marcas con calma');
    } else {
      isFrozen = false;
      onToast('Vista en vivo reanudada');
    }
    updateControlStates();
  }

  function setZoom(val) {
    const clamped = Math.round(Math.min(4, Math.max(1, val)) * 10) / 10;
    updateState((s) => {
      s.camera.zoom = clamped;
    });
    if (mode === 'live' && !isFrozen) {
      applyHardwareZoom(clamped);
    }
    updateControlStates();
  }

  function cycleReticle() {
    const styles = ['crosshair', 'rings', 'minimal', 'off'];
    const cam = getState().camera;
    const curr = cam.reticleVisible ? cam.reticleStyle : 'off';
    const next = styles[(styles.indexOf(curr) + 1) % styles.length];
    updateState((s) => {
      if (next === 'off') {
        s.camera.reticleVisible = false;
      } else {
        s.camera.reticleVisible = true;
        s.camera.reticleStyle = next;
      }
    });
    const labels = {
      crosshair: 'Retícula: cruz de precisión',
      rings: 'Retícula: anillos concéntricos',
      minimal: 'Retícula: mínima',
      off: 'Retícula oculta'
    };
    onToast(labels[next]);
    updateControlStates();
  }

  function toggleAlignment() {
    updateState((s) => {
      s.camera.showAlignment = !s.camera.showAlignment;
    });
    updateControlStates();
  }

  function selectMarker(key) {
    if (!MARKER_META[key]) return;
    updateState((s) => {
      s.camera.activeMarker = key;
    });
    updateControlStates();
  }

  function nudgeActiveMarker(dx, dy) {
    const key = getState().camera.activeMarker;
    updateState((s) => {
      const m = s.camera.markers[key];
      m.x = Math.min(0.96, Math.max(0.04, m.x + dx));
      m.y = Math.min(0.96, Math.max(0.04, m.y + dy));
      m.placed = true;
    });
    updateControlStates();
  }

  function centerActiveMarker() {
    const key = getState().camera.activeMarker;
    updateState((s) => {
      const m = s.camera.markers[key];
      m.x = 0.5;
      m.y = 0.5;
      m.placed = true;
    });
    updateControlStates();
  }

  function saveAnnotatedSnapshot() {
    if (mode === 'idle') {
      onToast('Activa la cámara o congela una imagen primero');
      return;
    }
    renderFrame();
    try {
      const url = els.canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `toyota-timing-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png`;
      a.click();
      onToast('Captura con marcas guardada');
    } catch {
      onToast('No se pudo exportar la captura');
    }
  }

  // Compute geometric alignment angle between Pointer and TDC notch relative to Pulley center
  function computeVisualAlignment(cam) {
    const { pulley, pointer, tdc } = cam.markers;
    const angPointer = Math.atan2(pointer.y - pulley.y, pointer.x - pulley.x);
    const angTdc = Math.atan2(tdc.y - pulley.y, tdc.x - pulley.x);
    let diffRad = angPointer - angTdc;
    while (diffRad > Math.PI) diffRad -= Math.PI * 2;
    while (diffRad < -Math.PI) diffRad += Math.PI * 2;
    const diffDeg = (diffRad * 180) / Math.PI;
    const aligned = Math.abs(diffDeg) <= 1.8;
    return { diffDeg, aligned };
  }

  function drawPracticeEngine(targetCtx, w, h) {
    // Realistic dark workshop crankshaft pulley + timing cover reference scene
    targetCtx.fillStyle = '#0F1115';
    targetCtx.fillRect(0, 0, w, h);

    // Subtle brushed engine block texture lines
    targetCtx.strokeStyle = 'rgba(255,255,255,0.025)';
    targetCtx.lineWidth = 1;
    for (let y = 0; y < h; y += 14) {
      targetCtx.beginPath();
      targetCtx.moveTo(0, y);
      targetCtx.lineTo(w, y);
      targetCtx.stroke();
    }

    const cx = w * 0.5;
    const cy = h * 0.6;
    const pulleyR = Math.min(w, h) * 0.31;

    // Timing cover housing behind pulley
    targetCtx.fillStyle = '#1B1F26';
    targetCtx.beginPath();
    targetCtx.arc(cx, cy - pulleyR * 0.15, pulleyR * 1.28, Math.PI * 0.95, Math.PI * 2.05);
    targetCtx.fill();

    // Fixed degree timing tab on cover (top area, 0 to 15 deg scale)
    const tabAngleCenter = -Math.PI / 2;
    targetCtx.save();
    targetCtx.translate(cx, cy);
    // Metal tab plate
    targetCtx.fillStyle = '#2A303B';
    targetCtx.strokeStyle = '#586274';
    targetCtx.lineWidth = 2;
    targetCtx.beginPath();
    targetCtx.arc(0, 0, pulleyR * 1.18, tabAngleCenter - 0.32, tabAngleCenter + 0.16);
    targetCtx.arc(0, 0, pulleyR * 1.03, tabAngleCenter + 0.16, tabAngleCenter - 0.32, true);
    targetCtx.closePath();
    targetCtx.fill();
    targetCtx.stroke();

    // Degree tick marks on fixed tab (0, 5, 10, 15)
    const ticks = [
      { deg: -5, label: '' },
      { deg: 0, label: '0' },
      { deg: 5, label: '5' },
      { deg: 10, label: '10' },
      { deg: 15, label: '15' }
    ];
    ticks.forEach((tk) => {
      // Advance before TDC placed counter-clockwise (left of 0 on clockwise-rotating engine)
      const rad = tabAngleCenter - (tk.deg * Math.PI) / 180;
      const r1 = pulleyR * 1.03;
      const r2 = pulleyR * (tk.deg === 0 ? 1.14 : 1.11);
      targetCtx.strokeStyle = tk.deg === 0 ? '#F97316' : '#CBD5E1';
      targetCtx.lineWidth = tk.deg === 0 ? 3 : 1.8;
      targetCtx.beginPath();
      targetCtx.moveTo(Math.cos(rad) * r1, Math.sin(rad) * r1);
      targetCtx.lineTo(Math.cos(rad) * r2, Math.sin(rad) * r2);
      targetCtx.stroke();

      if (tk.label) {
        targetCtx.fillStyle = tk.deg === 0 ? '#FDBA74' : '#94A3B8';
        targetCtx.font = `600 ${Math.max(10, Math.round(pulleyR * 0.11))}px ui-monospace, monospace`;
        targetCtx.textAlign = 'center';
        targetCtx.textBaseline = 'middle';
        const rTxt = pulleyR * 1.24;
        targetCtx.fillText(tk.label, Math.cos(rad) * rTxt, Math.sin(rad) * rTxt);
      }
    });

    // Crankshaft pulley body
    const grad = targetCtx.createRadialGradient(0, 0, pulleyR * 0.1, 0, 0, pulleyR);
    grad.addColorStop(0, '#272C35');
    grad.addColorStop(0.75, '#1D2129');
    grad.addColorStop(1, '#313844');
    targetCtx.fillStyle = grad;
    targetCtx.beginPath();
    targetCtx.arc(0, 0, pulleyR, 0, Math.PI * 2);
    targetCtx.fill();
    targetCtx.strokeStyle = '#4B5565';
    targetCtx.lineWidth = 3;
    targetCtx.stroke();

    // Inner belt groove ring
    targetCtx.strokeStyle = '#12151A';
    targetCtx.lineWidth = pulleyR * 0.12;
    targetCtx.beginPath();
    targetCtx.arc(0, 0, pulleyR * 0.72, 0, Math.PI * 2);
    targetCtx.stroke();

    // Center crank bolt (hex)
    targetCtx.fillStyle = '#363E4D';
    targetCtx.strokeStyle = '#6C7587';
    targetCtx.lineWidth = 2;
    targetCtx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const bx = Math.cos(a) * pulleyR * 0.22;
      const by = Math.sin(a) * pulleyR * 0.22;
      if (i === 0) targetCtx.moveTo(bx, by);
      else targetCtx.lineTo(bx, by);
    }
    targetCtx.closePath();
    targetCtx.fill();
    targetCtx.stroke();

    // Pulley TDC notch (white chalk mark on pulley rim) rotated by practicePulleyDeg
    const notchRad = tabAngleCenter - (practicePulleyDeg * Math.PI) / 180;
    targetCtx.strokeStyle = '#F8FAFC';
    targetCtx.lineWidth = 4;
    targetCtx.beginPath();
    targetCtx.moveTo(Math.cos(notchRad) * pulleyR * 0.87, Math.sin(notchRad) * pulleyR * 0.87);
    targetCtx.lineTo(Math.cos(notchRad) * pulleyR * 1.01, Math.sin(notchRad) * pulleyR * 1.01);
    targetCtx.stroke();

    targetCtx.restore();

    // Watermark label indicating Practice Mode
    targetCtx.fillStyle = 'rgba(56, 189, 248, 0.85)';
    targetCtx.font = `600 ${Math.max(11, Math.round(w * 0.018))}px ui-monospace, monospace`;
    targetCtx.textAlign = 'left';
    targetCtx.fillText('MODO PRÁCTICA — POLEA DE REFERENCIA (NO CÁMARA REAL)', 14, h - 14);
  }

  function drawBackgroundLayer(targetCtx, w, h, zoom) {
    targetCtx.save();
    targetCtx.fillStyle = '#060708';
    targetCtx.fillRect(0, 0, w, h);

    // Apply digital zoom centered
    const effectiveDigitalZoom = mode === 'live' && hwZoomRange ? Math.max(1, zoom / Math.min(hwZoomRange.max, zoom)) : zoom;
    const z = isFrozen ? zoom : effectiveDigitalZoom;

    if (mode === 'live' && els.video.readyState >= 2) {
      const vw = els.video.videoWidth || w;
      const vh = els.video.videoHeight || h;
      const scaleCover = Math.max(w / vw, h / vh) * z;
      const dw = vw * scaleCover;
      const dh = vh * scaleCover;
      const dx = (w - dw) / 2;
      const dy = (h - dh) / 2;
      targetCtx.drawImage(els.video, dx, dy, dw, dh);
    } else if (mode === 'practice') {
      targetCtx.translate(w / 2, h / 2);
      targetCtx.scale(z, z);
      targetCtx.translate(-w / 2, -h / 2);
      drawPracticeEngine(targetCtx, w, h);
    }
    targetCtx.restore();
  }

  function drawReticle(w, h, style) {
    const cx = w / 2;
    const cy = h / 2;
    const minDim = Math.min(w, h);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    ctx.save();
    ctx.strokeStyle = 'rgba(242, 244, 247, 0.36)';
    ctx.lineWidth = 1 * dpr;

    if (style === 'crosshair' || style === 'rings') {
      // Horizontal and vertical hairline with center gap
      const gap = 18 * dpr;
      ctx.beginPath();
      ctx.moveTo(cx - minDim * 0.38, cy);
      ctx.lineTo(cx - gap, cy);
      ctx.moveTo(cx + gap, cy);
      ctx.lineTo(cx + minDim * 0.38, cy);
      ctx.moveTo(cx, cy - minDim * 0.38);
      ctx.lineTo(cx, cy - gap);
      ctx.moveTo(cx, cy + gap);
      ctx.lineTo(cx, cy + minDim * 0.38);
      ctx.stroke();

      // Graduation ticks along horizontal axis
      const step = minDim * 0.06;
      for (let i = -5; i <= 5; i++) {
        if (i === 0) continue;
        const tx = cx + i * step;
        const tickH = i % 2 === 0 ? 7 * dpr : 4 * dpr;
        ctx.beginPath();
        ctx.moveTo(tx, cy - tickH);
        ctx.lineTo(tx, cy + tickH);
        ctx.stroke();
      }
    }

    if (style === 'rings') {
      ctx.setLineDash([4 * dpr, 4 * dpr]);
      [0.14, 0.28, 0.42].forEach((ratio) => {
        ctx.beginPath();
        ctx.arc(cx, cy, minDim * ratio, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.setLineDash([]);
    }

    // Center dot + corner brackets
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.72)';
    ctx.lineWidth = 1.5 * dpr;
    ctx.beginPath();
    ctx.arc(cx, cy, 4 * dpr, 0, Math.PI * 2);
    ctx.stroke();

    const pad = 16 * dpr;
    const len = 16 * dpr;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.beginPath();
    // Top-left
    ctx.moveTo(pad, pad + len); ctx.lineTo(pad, pad); ctx.lineTo(pad + len, pad);
    // Top-right
    ctx.moveTo(w - pad - len, pad); ctx.lineTo(w - pad, pad); ctx.lineTo(w - pad, pad + len);
    // Bottom-left
    ctx.moveTo(pad, h - pad - len); ctx.lineTo(pad, h - pad); ctx.lineTo(pad + len, h - pad);
    // Bottom-right
    ctx.moveTo(w - pad - len, h - pad); ctx.lineTo(w - pad, h - pad); ctx.lineTo(w - pad, h - pad - len);
    ctx.stroke();

    ctx.restore();
  }

  function drawPillLabel(x, y, text, borderColor) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.save();
    ctx.font = `600 ${11 * dpr}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    const padX = 6 * dpr;
    const boxH = 19 * dpr;
    const textW = ctx.measureText(text).width;
    const boxW = textW + padX * 2;
    const bx = Math.min(Math.max(4 * dpr, x - boxW / 2), els.canvas.width - boxW - 4 * dpr);
    const by = Math.min(Math.max(4 * dpr, y - boxH / 2), els.canvas.height - boxH - 4 * dpr);

    ctx.fillStyle = 'rgba(11, 12, 14, 0.86)';
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1.2 * dpr;
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 4 * dpr);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F2F4F7';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, bx + boxW / 2, by + boxH / 2 + 0.5 * dpr);
    ctx.restore();
  }

  function drawMarkersAndAlignment(w, h, cam) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const minDim = Math.min(w, h);
    const { pulley, pointer, tdc, advance } = cam.markers;

    const px = pulley.x * w;
    const py = pulley.y * h;
    const pr = pulley.r * minDim;
    const ix = pointer.x * w;
    const iy = pointer.y * h;
    const tx = tdc.x * w;
    const ty = tdc.y * h;
    const ax = advance.x * w;
    const ay = advance.y * h;

    // 1. Pulley Ring Overlay
    ctx.save();
    ctx.strokeStyle = cam.activeMarker === 'pulley' ? '#38BDF8' : 'rgba(56, 189, 248, 0.65)';
    ctx.lineWidth = (cam.activeMarker === 'pulley' ? 2.5 : 1.75) * dpr;
    ctx.setLineDash([7 * dpr, 5 * dpr]);
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Pulley center crosshair
    ctx.beginPath();
    ctx.moveTo(px - 8 * dpr, py); ctx.lineTo(px + 8 * dpr, py);
    ctx.moveTo(px, py - 8 * dpr); ctx.lineTo(px, py + 8 * dpr);
    ctx.stroke();
    drawPillLabel(px, py + pr + 14 * dpr, 'Polea', '#38BDF8');
    ctx.restore();

    // 2. Visual Alignment Rays & Sector
    if (cam.showAlignment) {
      const { diffDeg, aligned } = computeVisualAlignment(cam);
      const angPointer = Math.atan2(iy - py, ix - px);
      const angTdc = Math.atan2(ty - py, tx - px);

      ctx.save();
      // Filled angular wedge between pointer ray and TDC ray
      ctx.fillStyle = aligned ? 'rgba(34, 197, 94, 0.18)' : 'rgba(249, 115, 22, 0.14)';
      ctx.beginPath();
      ctx.moveTo(px, py);
      const anticlockwise = diffDeg > 0;
      ctx.arc(px, py, Math.max(pr * 0.72, 36 * dpr), angPointer, angTdc, anticlockwise);
      ctx.closePath();
      ctx.fill();

      // Ray to Fixed Pointer
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.85)';
      ctx.lineWidth = 1.75 * dpr;
      ctx.setLineDash([5 * dpr, 4 * dpr]);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(ix, iy);
      ctx.stroke();

      // Ray to TDC 0° Mark
      ctx.strokeStyle = aligned ? '#22C55E' : 'rgba(245, 158, 11, 0.9)';
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(tx, ty);
      ctx.stroke();

      // Line connecting Pointer directly to TDC for quick visual sightline
      ctx.strokeStyle = aligned ? '#22C55E' : 'rgba(255, 255, 255, 0.5)';
      ctx.lineWidth = 1.4 * dpr;
      ctx.setLineDash([3 * dpr, 3 * dpr]);
      ctx.beginPath();
      ctx.moveTo(ix, iy);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Fixed Pointer Marker (Orange Chevron)
    ctx.save();
    ctx.translate(ix, iy);
    ctx.rotate(((pointer.angle || 0) * Math.PI) / 180);
    const activePtr = cam.activeMarker === 'pointer';
    ctx.fillStyle = '#F97316';
    ctx.strokeStyle = '#0B0C0E';
    ctx.lineWidth = 1.6 * dpr;
    ctx.beginPath();
    ctx.moveTo(0, 10 * dpr);
    ctx.lineTo(-9 * dpr, -9 * dpr);
    ctx.lineTo(9 * dpr, -9 * dpr);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (activePtr) {
      ctx.strokeStyle = '#F97316';
      ctx.lineWidth = 1.5 * dpr;
      ctx.beginPath();
      ctx.arc(0, 0, 16 * dpr, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    drawPillLabel(ix, iy - 22 * dpr, 'Indicador fijo', '#F97316');

    // 4. TDC 0° Mark (Amber precision target)
    ctx.save();
    const activeTdc = cam.activeMarker === 'tdc';
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = (activeTdc ? 2.5 : 2) * dpr;
    ctx.beginPath();
    ctx.arc(tx, ty, (activeTdc ? 13 : 9) * dpr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(tx, ty, 3.2 * dpr, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    drawPillLabel(tx + 36 * dpr, ty, 'PMS 0°', '#F59E0B');

    // 5. Advance Reference Mark (Green diamond)
    ctx.save();
    const activeAdv = cam.activeMarker === 'advance';
    const sz = (activeAdv ? 11 : 8) * dpr;
    ctx.fillStyle = 'rgba(34, 197, 94, 0.25)';
    ctx.strokeStyle = '#22C55E';
    ctx.lineWidth = (activeAdv ? 2.5 : 1.8) * dpr;
    ctx.beginPath();
    ctx.moveTo(ax, ay - sz);
    ctx.lineTo(ax + sz, ay);
    ctx.lineTo(ax, ay + sz);
    ctx.lineTo(ax - sz, ay);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    drawPillLabel(ax - 34 * dpr, ay - 16 * dpr, advance.label || 'Avance', '#22C55E');
  }

  function renderFrame() {
    resizeCanvas();
    const w = els.canvas.width;
    const h = els.canvas.height;
    if (!w || !h) return;

    const cam = getState().camera;

    if (isFrozen) {
      // Allow zooming into the frozen high-res image cleanly
      ctx.save();
      ctx.fillStyle = '#060708';
      ctx.fillRect(0, 0, w, h);
      const z = cam.zoom;
      const dw = w * z;
      const dh = h * z;
      ctx.drawImage(frozenCanvas, (w - dw) / 2, (h - dh) / 2, dw, dh);
      ctx.restore();
    } else if (mode === 'live' || mode === 'practice') {
      drawBackgroundLayer(ctx, w, h, cam.zoom);
    } else {
      ctx.fillStyle = '#060708';
      ctx.fillRect(0, 0, w, h);
    }

    if (cam.reticleVisible) {
      drawReticle(w, h, cam.reticleStyle);
    }

    drawMarkersAndAlignment(w, h, cam);
  }

  function startRenderLoop() {
    if (rafId) cancelAnimationFrame(rafId);
    const loop = () => {
      renderFrame();
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
  }

  function updateControlStates() {
    const cam = getState().camera;

    // HUD status pill
    els.hudModeDot.className = 'live-dot';
    if (isFrozen) {
      els.hudModeDot.classList.add('frozen');
      els.hudModeText.textContent = 'CONGELADA';
    } else if (mode === 'live') {
      els.hudModeDot.classList.add('active');
      els.hudModeText.textContent = 'CÁMARA EN VIVO';
    } else if (mode === 'practice') {
      els.hudModeDot.classList.add('sim');
      els.hudModeText.textContent = 'MODO PRÁCTICA';
    } else {
      els.hudModeText.textContent = 'EN ESPERA';
    }

    els.hudZoomText.textContent = `${cam.zoom.toFixed(1)}x`;
    els.zoomSlider.value = String(cam.zoom);

    els.zoomPresetBtns.forEach((btn) => {
      const z = Number(btn.dataset.zoomPreset);
      btn.classList.toggle('active', Math.abs(cam.zoom - z) < 0.05);
    });

    // Primary camera buttons
    els.btnFreeze.classList.toggle('freeze-active', isFrozen);
    els.btnFreeze.querySelector('span').textContent = isFrozen ? 'Reanudar' : 'Congelar';
    els.btnFreeze.disabled = mode === 'idle';

    els.btnReticle.classList.toggle('active', cam.reticleVisible);
    els.btnAlign.classList.toggle('active', cam.showAlignment);

    if (els.btnTorch) {
      els.btnTorch.classList.toggle('active', torchOn);
      els.btnTorch.disabled = mode !== 'live' || !torchSupported;
    }

    if (els.btnToggleCam) {
      els.btnToggleCam.classList.toggle('active', mode !== 'idle');
      els.btnToggleCam.querySelector('span').textContent = mode === 'idle' ? 'Iniciar' : 'Detener';
    }

    // Marker tabs
    els.markerTabs.forEach((tab) => {
      tab.classList.toggle('active', tab.dataset.markerKey === cam.activeMarker);
    });

    // Active marker guidance & extra controls
    const meta = MARKER_META[cam.activeMarker];
    els.guideTitle.textContent = meta.name;
    els.guideDesc.textContent = meta.guide;
    renderMarkerExtraControl(cam);

    // Alignment telemetry readout
    const { diffDeg, aligned } = computeVisualAlignment(cam);
    const absDeg = Math.abs(diffDeg).toFixed(1);
    els.alignAngleValue.textContent = aligned ? '0.0° (Alineado)' : `${absDeg}° separación visual`;
    els.alignStatusTag.textContent = aligned ? 'Marcas alineadas' : 'Referencia visual';
    els.alignStatusTag.className = `status-tag ${aligned ? 'ok' : 'accent'}`;
    if (els.hudAlignBadge) {
      els.hudAlignBadge.textContent = aligned ? 'ALINEACIÓN VISUAL: 0.0°' : `REF VISUAL: ${absDeg}°`;
    }
  }

  function renderMarkerExtraControl(cam) {
    const key = cam.activeMarker;
    if (key === 'pulley') {
      els.extraControlWrap.innerHTML = `
        <label for="pulley-radius-range">Radio polea</label>
        <input id="pulley-radius-range" type="range" min="0.10" max="0.45" step="0.01" value="${cam.markers.pulley.r}">
        <span class="mono">${Math.round(cam.markers.pulley.r * 100)}%</span>
      `;
      const range = els.extraControlWrap.querySelector('#pulley-radius-range');
      range.addEventListener('input', (e) => {
        updateState((s) => {
          s.camera.markers.pulley.r = Number(e.target.value);
          s.camera.markers.pulley.placed = true;
        });
        updateControlStates();
      });
    } else if (key === 'pointer') {
      els.extraControlWrap.innerHTML = `
        <label for="pointer-angle-range">Orientación</label>
        <input id="pointer-angle-range" type="range" min="-180" max="180" step="5" value="${cam.markers.pointer.angle || 0}">
        <span class="mono">${cam.markers.pointer.angle || 0}°</span>
      `;
      const range = els.extraControlWrap.querySelector('#pointer-angle-range');
      range.addEventListener('input', (e) => {
        updateState((s) => {
          s.camera.markers.pointer.angle = Number(e.target.value);
          s.camera.markers.pointer.placed = true;
        });
        updateControlStates();
      });
    } else if (key === 'advance') {
      const currentLbl = cam.markers.advance.label || 'Marca avance';
      els.extraControlWrap.innerHTML = `
        <label for="advance-label-select">Etiqueta</label>
        <select id="advance-label-select" class="select" style="min-height:32px;padding:4px 8px;font-size:12px;width:auto;">
          <option value="Ref. avance" ${currentLbl === 'Ref. avance' ? 'selected' : ''}>Ref. avance</option>
          <option value="5° ref." ${currentLbl === '5° ref.' ? 'selected' : ''}>5° ref.</option>
          <option value="8° ref." ${currentLbl === '8° ref.' ? 'selected' : ''}>8° ref.</option>
          <option value="10° ref." ${currentLbl === '10° ref.' ? 'selected' : ''}>10° ref.</option>
          <option value="12° ref." ${currentLbl === '12° ref.' ? 'selected' : ''}>12° ref.</option>
        </select>
      `;
      els.extraControlWrap.querySelector('#advance-label-select').addEventListener('change', (e) => {
        updateState((s) => {
          s.camera.markers.advance.label = e.target.value;
          s.camera.markers.advance.placed = true;
        });
        updateControlStates();
      });
    } else {
      els.extraControlWrap.innerHTML = `<span class="field-hint">Toca o arrastra sobre la imagen para ubicar la muesca 0° PMS.</span>`;
    }
  }

  // Touch & Pointer Dragging + Pinch-to-Zoom on Viewport
  function clientToNorm(clientX, clientY) {
    const rect = els.viewportFrame.getBoundingClientRect();
    return {
      x: Math.min(0.96, Math.max(0.04, (clientX - rect.left) / rect.width)),
      y: Math.min(0.96, Math.max(0.04, (clientY - rect.top) / rect.height))
    };
  }

  function findNearestMarker(nx, ny) {
    const markers = getState().camera.markers;
    let bestKey = null;
    let bestDist = 0.095; // hit radius
    for (const key of ['tdc', 'pointer', 'advance', 'pulley']) {
      const m = markers[key];
      const d = Math.hypot(m.x - nx, m.y - ny);
      if (d < bestDist) {
        bestDist = d;
        bestKey = key;
      }
    }
    return bestKey;
  }

  els.viewportFrame.addEventListener('pointerdown', (e) => {
    if (mode === 'idle') return;
    if (e.target.closest('button')) return;
    els.viewportFrame.setPointerCapture(e.pointerId);
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 2) {
      const pts = [...activePointers.values()];
      pinchStartDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchStartZoom = getState().camera.zoom;
      draggingMarker = null;
      return;
    }

    const pos = clientToNorm(e.clientX, e.clientY);
    const hit = findNearestMarker(pos.x, pos.y);
    draggingMarker = hit || getState().camera.activeMarker;
    updateState((s) => {
      s.camera.activeMarker = draggingMarker;
      s.camera.markers[draggingMarker].x = pos.x;
      s.camera.markers[draggingMarker].y = pos.y;
      s.camera.markers[draggingMarker].placed = true;
    });
    updateControlStates();
  });

  els.viewportFrame.addEventListener('pointermove', (e) => {
    if (!activePointers.has(e.pointerId)) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 2 && pinchStartDist > 0) {
      const pts = [...activePointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      setZoom(pinchStartZoom * (dist / pinchStartDist));
      return;
    }

    if (draggingMarker) {
      const pos = clientToNorm(e.clientX, e.clientY);
      updateState((s) => {
        s.camera.markers[draggingMarker].x = pos.x;
        s.camera.markers[draggingMarker].y = pos.y;
        s.camera.markers[draggingMarker].placed = true;
      });
      updateControlStates();
    }
  });

  const endPointer = (e) => {
    activePointers.delete(e.pointerId);
    if (activePointers.size < 2) pinchStartDist = 0;
    if (activePointers.size === 0) draggingMarker = null;
  };
  els.viewportFrame.addEventListener('pointerup', endPointer);
  els.viewportFrame.addEventListener('pointercancel', endPointer);

  // Wire UI Buttons
  els.btnStartCam.addEventListener('click', () => startCamera());
  els.btnStartPractice.addEventListener('click', () => startPracticeMode());

  els.btnToggleCam.addEventListener('click', () => {
    if (mode === 'idle') startCamera();
    else stopCameraToIdle();
  });

  els.btnFreeze.addEventListener('click', toggleFreeze);
  els.btnReticle.addEventListener('click', cycleReticle);
  els.btnAlign.addEventListener('click', toggleAlignment);
  if (els.btnTorch) els.btnTorch.addEventListener('click', toggleTorch);

  if (els.btnSwitchLens) {
    els.btnSwitchLens.addEventListener('click', async () => {
      if (videoDevices.length < 2) return;
      currentDeviceIdx = (currentDeviceIdx + 1) % videoDevices.length;
      await startCamera(videoDevices[currentDeviceIdx].deviceId);
    });
  }

  els.btnSaveSnap.addEventListener('click', saveAnnotatedSnapshot);
  els.btnResetMarkers.addEventListener('click', () => {
    resetCameraMarkers();
    updateControlStates();
    onToast('Marcadores restablecidos');
  });

  els.zoomSlider.addEventListener('input', (e) => setZoom(Number(e.target.value)));
  els.zoomOutBtn.addEventListener('click', () => setZoom(getState().camera.zoom - 0.5));
  els.zoomInBtn.addEventListener('click', () => setZoom(getState().camera.zoom + 0.5));
  els.zoomPresetBtns.forEach((btn) => {
    btn.addEventListener('click', () => setZoom(Number(btn.dataset.zoomPreset)));
  });

  els.markerTabs.forEach((tab) => {
    tab.addEventListener('click', () => selectMarker(tab.dataset.markerKey));
  });

  // D-Pad fine adjustment (supports tap and press-hold)
  els.dpadBtns.forEach((btn) => {
    const dir = btn.dataset.dpad;
    let holdTimer = null;
    const step = 0.008;
    const perform = () => {
      if (dir === 'up') nudgeActiveMarker(0, -step);
      else if (dir === 'down') nudgeActiveMarker(0, step);
      else if (dir === 'left') nudgeActiveMarker(-step, 0);
      else if (dir === 'right') nudgeActiveMarker(step, 0);
      else if (dir === 'center') centerActiveMarker();
    };
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      perform();
      if (dir !== 'center') {
        holdTimer = setInterval(perform, 90);
      }
    });
    const clearHold = () => {
      if (holdTimer) {
        clearInterval(holdTimer);
        holdTimer = null;
      }
    };
    btn.addEventListener('pointerup', clearHold);
    btn.addEventListener('pointerleave', clearHold);
    btn.addEventListener('pointercancel', clearHold);
  });

  if (els.practiceAngleSlider) {
    els.practiceAngleSlider.addEventListener('input', (e) => {
      practicePulleyDeg = Number(e.target.value);
      els.practiceAngleLabel.textContent = `${practicePulleyDeg}° ref.`;
    });
  }

  window.addEventListener('resize', resizeCanvas);

  // Initial canvas draw & UI sync
  resizeCanvas();
  updateControlStates();
  renderFrame();

  return {
    startCamera,
    startPracticeMode,
    selectMarker,
    refreshUI: updateControlStates
  };
}
