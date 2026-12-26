// Automotive Diagnostics Panel: Circular Gauges, Observed vs Target Comparison, Inputs & History
import {
  getState,
  updateState,
  formatDegrees,
  signedDegrees,
  addMeasurementRecord,
  deleteMeasurementRecord,
  exportDiagnosticsJSON
} from './storage.js';

const TEMP_LABELS = {
  cold: { label: 'Frío', tone: 'accent' },
  warming: { label: 'En calentamiento', tone: 'warn' },
  normal: { label: 'Normal de operación', tone: 'ok' },
  hot: { label: 'Alta / Sobrecalent.', tone: 'danger' }
};

const IDLE_LABELS = {
  estable: { label: 'Estable', tone: 'ok' },
  inestable: { label: 'Inestable / Oscilante', tone: 'warn' },
  alto: { label: 'Alto', tone: 'warn' },
  bajo: { label: 'Bajo / Se apaga', tone: 'danger' }
};

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeArc(cx, cy, r, startAngle, endAngle) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = Math.abs(endAngle - startAngle) <= 180 ? '0' : '1';
  const sweep = endAngle >= startAngle ? '0' : '1';
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} ${sweep} ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

// Timing Dial SVG (-10° DPMS to +30° APMS mapped over -130° to +130°)
function buildTimingDialSvg(obsSigned, targetSigned, toleranceDeg, hasTarget, obsLabel) {
  const minVal = -10;
  const maxVal = 30;
  const startAng = -130;
  const endAng = 130;
  const cx = 140;
  const cy = 136;
  const r = 104;

  const valToAng = (v) => {
    const clamped = Math.max(minVal, Math.min(maxVal, v));
    return startAng + ((clamped - minVal) / (maxVal - minVal)) * (endAng - startAng);
  };

  // Scale ticks every 2 degrees
  let ticksSvg = '';
  for (let deg = minVal; deg <= maxVal; deg += 2) {
    const a = valToAng(deg);
    const isMajor = deg % 10 === 0;
    const isZero = deg === 0;
    const rOut = r - 8;
    const rIn = r - (isMajor ? 20 : 14);
    const p1 = polarToCartesian(cx, cy, rOut, a);
    const p2 = polarToCartesian(cx, cy, rIn, a);
    const col = isZero ? '#F59E0B' : isMajor ? '#94A3B8' : '#475569';
    ticksSvg += `<line x1="${p1.x.toFixed(1)}" y1="${p1.y.toFixed(1)}" x2="${p2.x.toFixed(1)}" y2="${p2.y.toFixed(1)}" stroke="${col}" stroke-width="${isMajor ? 2 : 1.2}" stroke-linecap="round"/>`;
    if (isMajor) {
      const pt = polarToCartesian(cx, cy, r - 33, a);
      const lbl = deg === 0 ? '0°' : deg > 0 ? `+${deg}` : `${deg}`;
      ticksSvg += `<text x="${pt.x.toFixed(1)}" y="${(pt.y + 4).toFixed(1)}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="11" fill="${isZero ? '#FCD34D' : '#94A3B8'}">${lbl}</text>`;
    }
  }

  // Target tolerance band if confirmed
  let targetBandSvg = '';
  let targetTickSvg = '';
  if (hasTarget && targetSigned !== null) {
    const tol = Math.max(0.5, Number(toleranceDeg) || 2);
    const a1 = valToAng(targetSigned - tol);
    const a2 = valToAng(targetSigned + tol);
    targetBandSvg = `<path d="${describeArc(cx, cy, r, a1, a2)}" fill="none" stroke="rgba(34, 197, 94, 0.45)" stroke-width="12" stroke-linecap="butt"/>`;
    const tAng = valToAng(targetSigned);
    const tp1 = polarToCartesian(cx, cy, r + 8, tAng);
    const tp2 = polarToCartesian(cx, cy, r - 10, tAng);
    targetTickSvg = `<line x1="${tp1.x.toFixed(1)}" y1="${tp1.y.toFixed(1)}" x2="${tp2.x.toFixed(1)}" y2="${tp2.y.toFixed(1)}" stroke="#22C55E" stroke-width="3" stroke-linecap="round"/>`;
  }

  // Active sweep & needle for observed reading
  let activeArcSvg = '';
  let needleSvg = '';
  let statusColor = '#F97316';
  let deltaSubtitle = hasTarget ? 'Sin lectura observada' : 'Objetivo por confirmar';

  if (obsSigned !== null) {
    const zeroAng = valToAng(0);
    const obsAng = valToAng(obsSigned);
    const aMin = Math.min(zeroAng, obsAng);
    const aMax = Math.max(zeroAng, obsAng);

    if (hasTarget && targetSigned !== null) {
      const delta = obsSigned - targetSigned;
      const absDelta = Math.abs(delta);
      const tol = Number(toleranceDeg) || 2;
      if (absDelta <= tol) {
        statusColor = '#22C55E';
        deltaSubtitle = absDelta < 0.25 ? 'En especificación' : `En rango (${delta > 0 ? '+' : ''}${delta.toFixed(1)}°)`;
      } else if (delta > 0) {
        statusColor = '#F97316';
        deltaSubtitle = `+${delta.toFixed(1)}° adelantado`;
      } else {
        statusColor = '#F59E0B';
        deltaSubtitle = `${delta.toFixed(1)}° atrasado`;
      }
    } else {
      deltaSubtitle = 'Objetivo sin confirmar';
    }

    if (Math.abs(obsAng - zeroAng) > 0.5) {
      activeArcSvg = `<path d="${describeArc(cx, cy, r, aMin, aMax)}" fill="none" stroke="${statusColor}" stroke-width="8" stroke-linecap="round"/>`;
    }
    const tip = polarToCartesian(cx, cy, r - 16, obsAng);
    const baseL = polarToCartesian(cx, cy, 12, obsAng - 90);
    const baseR = polarToCartesian(cx, cy, 12, obsAng + 90);
    needleSvg = `
      <polygon points="${tip.x.toFixed(1)},${tip.y.toFixed(1)} ${baseL.x.toFixed(1)},${baseL.y.toFixed(1)} ${baseR.x.toFixed(1)},${baseR.y.toFixed(1)}" fill="${statusColor}" opacity="0.92"/>
      <circle cx="${cx}" cy="${cy}" r="9" fill="#141619" stroke="${statusColor}" stroke-width="2.5"/>
    `;
  } else {
    needleSvg = `<circle cx="${cx}" cy="${cy}" r="8" fill="#141619" stroke="#475569" stroke-width="2"/>`;
  }

  return `
  <svg class="gauge-svg" viewBox="0 0 280 232" role="img" aria-label="Indicador circular de avance de encendido">
    <!-- Base Track -->
    <path d="${describeArc(cx, cy, r, startAng, endAng)}" fill="none" stroke="#22262E" stroke-width="10" stroke-linecap="round"/>
    ${targetBandSvg}
    ${activeArcSvg}
    ${ticksSvg}
    ${targetTickSvg}
    ${needleSvg}
    <!-- Digital Readout -->
    <text x="${cx}" y="176" text-anchor="middle" font-family="ui-monospace, monospace" font-size="22" font-weight="600" fill="#F2F4F7">${escapeHtml(obsLabel)}</text>
    <text x="${cx}" y="196" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="12" fill="${obsSigned !== null ? statusColor : '#6C7380'}">${escapeHtml(deltaSubtitle)}</text>
    <text x="42" y="220" text-anchor="start" font-family="ui-monospace, monospace" font-size="10" fill="#6C7380">DPMS</text>
    <text x="238" y="220" text-anchor="end" font-family="ui-monospace, monospace" font-size="10" fill="#6C7380">APMS</text>
  </svg>`;
}

// Circular RPM Tachometer SVG (0 to 3000 RPM)
function buildRpmDialSvg(rpmVal, targetRpm) {
  const maxRpm = 3000;
  const startAng = -125;
  const endAng = 125;
  const cx = 110;
  const cy = 108;
  const r = 82;

  const rpmToAng = (v) => startAng + (Math.max(0, Math.min(maxRpm, v)) / maxRpm) * (endAng - startAng);

  let ticks = '';
  for (let rpm = 0; rpm <= maxRpm; rpm += 250) {
    const a = rpmToAng(rpm);
    const major = rpm % 1000 === 0;
    const p1 = polarToCartesian(cx, cy, r - 6, a);
    const p2 = polarToCartesian(cx, cy, r - (major ? 16 : 11), a);
    ticks += `<line x1="${p1.x.toFixed(1)}" y1="${p1.y.toFixed(1)}" x2="${p2.x.toFixed(1)}" y2="${p2.y.toFixed(1)}" stroke="${major ? '#94A3B8' : '#475569'}" stroke-width="${major ? 1.8 : 1.2}"/>`;
    if (major) {
      const pt = polarToCartesian(cx, cy, r - 27, a);
      ticks += `<text x="${pt.x.toFixed(1)}" y="${(pt.y + 4).toFixed(1)}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="10" fill="#94A3B8">${rpm / 1000}k</text>`;
    }
  }

  let activeArc = '';
  if (rpmVal !== null && rpmVal > 0) {
    const endA = rpmToAng(rpmVal);
    activeArc = `<path d="${describeArc(cx, cy, r, startAng, endA)}" fill="none" stroke="#F59E0B" stroke-width="8" stroke-linecap="round"/>`;
  }

  let targetTick = '';
  if (targetRpm !== null && targetRpm > 0) {
    const ta = rpmToAng(targetRpm);
    const p1 = polarToCartesian(cx, cy, r + 6, ta);
    const p2 = polarToCartesian(cx, cy, r - 8, ta);
    targetTick = `<line x1="${p1.x.toFixed(1)}" y1="${p1.y.toFixed(1)}" x2="${p2.x.toFixed(1)}" y2="${p2.y.toFixed(1)}" stroke="#22C55E" stroke-width="2.5" stroke-linecap="round"/>`;
  }

  return `
  <svg class="gauge-svg-sm" viewBox="0 0 220 184" role="img" aria-label="Tacómetro de RPM">
    <path d="${describeArc(cx, cy, r, startAng, endAng)}" fill="none" stroke="#22262E" stroke-width="8" stroke-linecap="round"/>
    ${activeArc}
    ${ticks}
    ${targetTick}
    <text x="${cx}" y="114" text-anchor="middle" font-family="ui-monospace, monospace" font-size="24" font-weight="600" fill="#F2F4F7">${rpmVal !== null ? Math.round(rpmVal) : '—'}</text>
    <text x="${cx}" y="133" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="11" fill="#6C7380">RPM motor</text>
    ${targetRpm ? `<text x="${cx}" y="162" text-anchor="middle" font-family="ui-monospace, monospace" font-size="11" fill="#86EFAC">Ref: ${targetRpm} RPM</text>` : ''}
  </svg>`;
}

export function initDiagnosticsModule({ onOpenVehicleModal, onToast }) {
  const container = document.getElementById('diagnostics-container');

  function render() {
    const s = getState();
    const d = s.diagnostics;
    const v = s.vehicle;

    const hasConfirmedTarget = Boolean(v.engineConfirmed && v.targetAdvanceDeg !== null);
    const obsSigned = signedDegrees(d.observedAdvanceDeg, d.observedAdvanceSide);
    const targetSigned = hasConfirmedTarget ? signedDegrees(v.targetAdvanceDeg, v.targetAdvanceSide) : null;
    const tol = Number(v.targetToleranceDeg) || 2;
    const delta = obsSigned !== null && targetSigned !== null ? obsSigned - targetSigned : null;

    // Deviation bar geometry (-12° to +12° range around target)
    const maxSpan = 12;
    const needlePct = delta !== null ? Math.max(4, Math.min(96, 50 + (delta / maxSpan) * 50)) : 50;
    const tolHalfPct = Math.min(48, (tol / maxSpan) * 50);

    const tempMeta = TEMP_LABELS[d.tempState] || TEMP_LABELS.normal;
    const idleMeta = IDLE_LABELS[d.idleState] || IDLE_LABELS.estable;

    container.innerHTML = `
      <div class="gauges-grid">
        <!-- Main Ignition Timing Gauge Card -->
        <div class="gauge-card">
          <div class="panel-header" style="margin-bottom:0;">
            <div>
              <h2 class="panel-title">Avance de encendido</h2>
              <p class="panel-subtitle">Lectura observada frente al objetivo</p>
            </div>
            <span class="status-tag ${hasConfirmedTarget ? 'ok' : 'warn'}">${hasConfirmedTarget ? 'Objetivo confirmado' : 'Objetivo pendiente'}</span>
          </div>

          <div class="gauge-dial-wrap">
            ${buildTimingDialSvg(obsSigned, targetSigned, tol, hasConfirmedTarget, formatDegrees(d.observedAdvanceDeg, d.observedAdvanceSide))}
          </div>

          <!-- Graphical Difference Bar: Observed vs Target -->
          ${
            hasConfirmedTarget
              ? `<div class="delta-meter">
                  <div class="delta-meter-head">
                    <span>Diferencia vs objetivo (<span class="mono">${formatDegrees(v.targetAdvanceDeg, v.targetAdvanceSide)}</span>)</span>
                    <strong class="mono" style="color:${delta === null ? 'var(--text-muted)' : Math.abs(delta) <= tol ? 'var(--status-ok)' : 'var(--accent-orange)'};">
                      ${delta === null ? 'Sin lectura' : `${delta > 0 ? '+' : ''}${delta.toFixed(1)}°`}
                    </strong>
                  </div>
                  <div class="delta-track">
                    <div class="delta-zone-ok" style="left:${(50 - tolHalfPct).toFixed(1)}%;width:${(tolHalfPct * 2).toFixed(1)}%;"></div>
                    <div class="delta-center-tick"></div>
                    ${delta !== null ? `<div class="delta-marker-needle" style="left:${needlePct.toFixed(1)}%;"></div>` : ''}
                  </div>
                  <div class="delta-scale-labels mono">
                    <span>-12° Atrasado</span>
                    <span>Objetivo (±${tol}°)</span>
                    <span>+12° Adelantado</span>
                  </div>
                </div>`
              : `<div class="notice-bar warn">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                  <div style="flex:1;">
                    <strong>Avance objetivo pendiente de confirmación</strong><br>
                    Confirma primero el código exacto del motor e introduce su especificación para ver la desviación gráfica.
                    <div style="margin-top:8px;">
                      <button type="button" class="btn btn-sm btn-amber" id="btn-diag-confirm-vehicle">Confirmar motor y objetivo</button>
                    </div>
                  </div>
                </div>`
          }
        </div>

        <!-- Secondary RPM + Engine Conditions Card -->
        <div class="gauge-card">
          <div class="panel-header" style="margin-bottom:0;">
            <div>
              <h2 class="panel-title">RPM y estado del motor</h2>
              <p class="panel-subtitle">Condiciones durante la medición</p>
            </div>
          </div>

          <div class="gauge-dial-wrap">
            ${buildRpmDialSvg(d.rpm, v.engineConfirmed ? v.targetIdleRpm : null)}
          </div>

          <div class="form-grid-2">
            <div class="stat-tile">
              <span class="stat-tile-label">Temperatura</span>
              <span class="status-tag ${tempMeta.tone}" style="margin-top:4px;justify-content:center;">${tempMeta.label}${d.tempReading ? ` (${escapeHtml(d.tempReading)})` : ''}</span>
            </div>
            <div class="stat-tile">
              <span class="stat-tile-label">Estado del ralentí</span>
              <span class="status-tag ${idleMeta.tone}" style="margin-top:4px;justify-content:center;">${idleMeta.label}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Data Entry Form -->
      <div class="panel">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Registro de parámetros</h2>
            <p class="panel-subtitle">Introduce las lecturas tomadas con tacómetro y lámpara de tiempo</p>
          </div>
        </div>

        <div class="form-grid">
          <!-- Observed Advance -->
          <div class="degree-input-box">
            <div class="row-between">
              <label for="diag-obs-deg" style="font-size:13px;font-weight:600;color:var(--text-primary);">Avance de encendido observado</label>
              <span class="mono status-tag accent">${formatDegrees(d.observedAdvanceDeg, d.observedAdvanceSide)}</span>
            </div>
            <div class="degree-stepper-row">
              <button type="button" class="stepper-btn mono" data-diag-step="-1">-1°</button>
              <button type="button" class="stepper-btn mono" data-diag-step="-0.5">-0.5</button>
              <input id="diag-obs-deg" type="number" step="0.5" min="0" max="45" inputmode="decimal" class="degree-number-input mono" placeholder="0.0" value="${d.observedAdvanceDeg !== null ? d.observedAdvanceDeg : ''}">
              <button type="button" class="stepper-btn mono" data-diag-step="0.5">+0.5</button>
              <button type="button" class="stepper-btn mono" data-diag-step="1">+1°</button>
            </div>
            <div class="segmented">
              <button type="button" class="segmented-btn ${d.observedAdvanceSide === 'APMS' ? 'active' : ''}" data-diag-side="APMS">APMS (Avance)</button>
              <button type="button" class="segmented-btn ${d.observedAdvanceSide === 'DPMS' ? 'active' : ''}" data-diag-side="DPMS">DPMS (Retraso)</button>
            </div>
          </div>

          <div class="form-grid-2">
            <!-- RPM Input -->
            <div class="field">
              <label for="diag-rpm">RPM del motor</label>
              <input id="diag-rpm" class="input mono" type="number" min="0" max="6000" step="25" inputmode="numeric" placeholder="Ej. 800" value="${d.rpm !== null ? d.rpm : ''}">
            </div>

            <!-- Target Advance Quick Edit (only enabled when engine confirmed) -->
            <div class="field">
              <label for="diag-target-deg">Avance objetivo (° ${v.targetAdvanceSide})</label>
              ${
                v.engineConfirmed
                  ? `<input id="diag-target-deg" class="input mono" type="number" min="0" max="40" step="0.5" inputmode="decimal" placeholder="Según manual" value="${v.targetAdvanceDeg !== null ? v.targetAdvanceDeg : ''}">`
                  : `<button type="button" class="btn btn-sm" id="btn-diag-unlock-target" style="min-height:44px;justify-content:flex-start;color:var(--accent-amber);">Por confirmar (tocar para editar)</button>`
              }
            </div>
          </div>

          <!-- Temperature State & Optional Value -->
          <div class="field">
            <label>Temperatura del motor</label>
            <div class="pill-group">
              ${Object.entries(TEMP_LABELS)
                .map(
                  ([key, meta]) =>
                    `<button type="button" class="choice-pill ${d.tempState === key ? 'active' : ''}" data-temp-state="${key}">${meta.label}</button>`
                )
                .join('')}
            </div>
            <input id="diag-temp-reading" class="input" style="margin-top:6px;" type="text" placeholder="Lectura opcional (ej. 88 °C / aguja al centro)" value="${escapeHtml(d.tempReading)}">
          </div>

          <!-- Idle State -->
          <div class="field">
            <label>Estado del ralentí</label>
            <div class="pill-group">
              ${Object.entries(IDLE_LABELS)
                .map(
                  ([key, meta]) =>
                    `<button type="button" class="choice-pill ${d.idleState === key ? 'active' : ''}" data-idle-state="${key}">${meta.label}</button>`
                )
                .join('')}
            </div>
          </div>

          <!-- Observations -->
          <div class="field">
            <label for="diag-observations">Observaciones</label>
            <textarea id="diag-observations" class="textarea" placeholder="Vacío del distribuidor conectado/desconectado, estabilidad al acelerar, cascabeleo, ajuste del carburador Motorcraft...">${escapeHtml(d.observations)}</textarea>
          </div>

          <div class="row-wrap">
            <button type="button" class="btn btn-primary" style="flex:1;" id="btn-save-diag-record">
              Guardar medición en historial
            </button>
            <button type="button" class="btn" id="btn-export-diag">
              Exportar JSON
            </button>
          </div>
        </div>
      </div>

      <!-- Measurement History -->
      <div class="panel">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Historial de mediciones</h2>
            <p class="panel-subtitle">Guardado localmente en este dispositivo</p>
          </div>
          <span class="mono status-tag">${d.history.length} reg.</span>
        </div>

        ${
          d.history.length === 0
            ? `<p class="panel-subtitle" style="margin:0;">Aún no hay mediciones guardadas. Introduce los datos arriba y pulsa "Guardar medición en historial".</p>`
            : `<div class="history-list">
                ${d.history
                  .map((rec) => {
                    const dt = new Date(rec.timestamp);
                    const dateStr = Number.isNaN(dt.getTime())
                      ? ''
                      : dt.toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' });
                    const recTemp = TEMP_LABELS[rec.tempState]?.label || rec.tempState || '—';
                    const recIdle = IDLE_LABELS[rec.idleState]?.label || rec.idleState || '—';
                    return `
                      <div class="history-item">
                        <div class="history-head">
                          <span class="mono">${escapeHtml(dateStr)} · ${escapeHtml(rec.engineLabel || '')}</span>
                          <button type="button" class="btn btn-ghost btn-sm" style="min-height:28px;padding:0 8px;font-size:11px;" data-del-rec="${rec.id}">Eliminar</button>
                        </div>
                        <div class="history-metrics mono">
                          <span>Obs: <strong style="color:var(--accent-orange);">${formatDegrees(rec.observedAdvanceDeg, rec.observedAdvanceSide)}</strong></span>
                          <span>Obj: <strong>${rec.targetAdvanceDeg !== null && rec.targetAdvanceDeg !== undefined ? formatDegrees(rec.targetAdvanceDeg, rec.targetAdvanceSide) : 'Pendiente'}</strong></span>
                          <span>RPM: <strong>${rec.rpm !== null && rec.rpm !== undefined ? rec.rpm : '—'}</strong></span>
                        </div>
                        <div style="font-size:12px;color:var(--text-secondary);">
                          Temp: ${escapeHtml(recTemp)} · Ralentí: ${escapeHtml(recIdle)}
                        </div>
                        ${rec.observations ? `<p class="history-obs">${escapeHtml(rec.observations)}</p>` : ''}
                      </div>
                    `;
                  })
                  .join('')}
              </div>`
        }
      </div>
    `;

    bindEvents();
  }

  function bindEvents() {
    const confirmBtn = container.querySelector('#btn-diag-confirm-vehicle');
    if (confirmBtn) confirmBtn.addEventListener('click', () => onOpenVehicleModal());

    const unlockBtn = container.querySelector('#btn-diag-unlock-target');
    if (unlockBtn) unlockBtn.addEventListener('click', () => onOpenVehicleModal());

    const obsInput = container.querySelector('#diag-obs-deg');
    if (obsInput) {
      obsInput.addEventListener('change', (e) => {
        const raw = e.target.value.trim();
        updateState((s) => {
          s.diagnostics.observedAdvanceDeg = raw === '' ? null : Math.max(0, Math.min(45, Number(raw)));
        });
      });
    }

    container.querySelectorAll('[data-diag-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const delta = Number(btn.dataset.diagStep);
        updateState((s) => {
          const curr = s.diagnostics.observedAdvanceDeg ?? 0;
          s.diagnostics.observedAdvanceDeg = Math.max(0, Math.min(45, Math.round((curr + delta) * 2) / 2));
        });
      });
    });

    container.querySelectorAll('[data-diag-side]').forEach((btn) => {
      btn.addEventListener('click', () => {
        updateState((s) => {
          s.diagnostics.observedAdvanceSide = btn.dataset.diagSide;
        });
      });
    });

    const rpmInput = container.querySelector('#diag-rpm');
    if (rpmInput) {
      rpmInput.addEventListener('change', (e) => {
        const raw = e.target.value.trim();
        updateState((s) => {
          s.diagnostics.rpm = raw === '' ? null : Math.max(0, Math.min(8000, Math.round(Number(raw))));
        });
      });
    }

    const targetInput = container.querySelector('#diag-target-deg');
    if (targetInput) {
      targetInput.addEventListener('change', (e) => {
        const raw = e.target.value.trim();
        updateState((s) => {
          s.vehicle.targetAdvanceDeg = raw === '' ? null : Math.max(0, Math.min(40, Number(raw)));
        });
      });
    }

    container.querySelectorAll('[data-temp-state]').forEach((btn) => {
      btn.addEventListener('click', () => {
        updateState((s) => {
          s.diagnostics.tempState = btn.dataset.tempState;
        });
      });
    });

    const tempReadingInput = container.querySelector('#diag-temp-reading');
    if (tempReadingInput) {
      tempReadingInput.addEventListener('change', (e) => {
        updateState((s) => {
          s.diagnostics.tempReading = e.target.value;
        });
      });
    }

    container.querySelectorAll('[data-idle-state]').forEach((btn) => {
      btn.addEventListener('click', () => {
        updateState((s) => {
          s.diagnostics.idleState = btn.dataset.idleState;
        });
      });
    });

    const obsText = container.querySelector('#diag-observations');
    if (obsText) {
      obsText.addEventListener('change', (e) => {
        updateState((s) => {
          s.diagnostics.observations = e.target.value;
        });
      });
    }

    const saveBtn = container.querySelector('#btn-save-diag-record');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        const s = getState();
        const d = s.diagnostics;
        const v = s.vehicle;
        addMeasurementRecord({
          source: 'Panel de diagnóstico',
          engineLabel: v.engineConfirmed && v.confirmedEngineCode ? v.confirmedEngineCode : `${v.ownerEngineCode} (sin confirmar)`,
          rpm: d.rpm,
          observedAdvanceDeg: d.observedAdvanceDeg,
          observedAdvanceSide: d.observedAdvanceSide,
          targetAdvanceDeg: v.engineConfirmed ? v.targetAdvanceDeg : null,
          targetAdvanceSide: v.targetAdvanceSide,
          tempState: d.tempState,
          idleState: d.idleState,
          observations: d.observations
        });
        onToast('Medición guardada en historial local');
      });
    }

    const exportBtn = container.querySelector('#btn-export-diag');
    if (exportBtn) {
      exportBtn.addEventListener('click', () => {
        const json = exportDiagnosticsJSON();
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `diagnostico-tiempo-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        onToast('Diagnóstico exportado en formato JSON');
      });
    }

    container.querySelectorAll('[data-del-rec]').forEach((btn) => {
      btn.addEventListener('click', () => {
        deleteMeasurementRecord(btn.dataset.delRec);
        onToast('Registro eliminado');
      });
    });
  }

  render();
  return { render };
}
