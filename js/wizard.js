// 5-Step Interactive Ignition Timing Wizard
import { getState, updateState, formatDegrees, signedDegrees, addMeasurementRecord } from './storage.js';

const STEP_LABELS = [
  { num: 1, short: 'Prep.', title: 'Paso 1. Preparación' },
  { num: 2, short: 'Marcas', title: 'Paso 2. Identificación de marcas' },
  { num: 3, short: 'Lámpara', title: 'Paso 3. Conexión de lámpara de tiempo' },
  { num: 4, short: 'Ajuste', title: 'Paso 4. Ajuste del distribuidor' },
  { num: 5, short: 'Verif.', title: 'Paso 5. Verificación final' }
];

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getPulleyReferenceSvg() {
  return `
  <svg viewBox="0 0 420 230" role="img" aria-label="Ilustración de polea del cigüeñal, indicador fijo y marcas de tiempo">
    <rect width="420" height="230" rx="8" fill="#0B0C0E"/>
    <!-- Timing cover plate -->
    <path d="M 105 90 A 110 110 0 0 1 315 90 L 315 215 L 105 215 Z" fill="#16191F" stroke="#2D333F" stroke-width="1.5"/>
    <!-- Fixed degree scale tab -->
    <path d="M 145 78 A 82 82 0 0 1 258 66 L 252 84 A 64 64 0 0 0 156 94 Z" fill="#232832" stroke="#64748B" stroke-width="1.5"/>
    <!-- Scale ticks (0, 5, 10, 15) -->
    <g stroke-linecap="round">
      <line x1="210" y1="68" x2="210" y2="85" stroke="#F97316" stroke-width="3"/>
      <line x1="194" y1="70" x2="197" y2="84" stroke="#CBD5E1" stroke-width="1.8"/>
      <line x1="178" y1="75" x2="184" y2="87" stroke="#22C55E" stroke-width="2.2"/>
      <line x1="162" y1="82" x2="170" y2="92" stroke="#CBD5E1" stroke-width="1.8"/>
      <line x1="226" y1="70" x2="223" y2="84" stroke="#94A3B8" stroke-width="1.5"/>
    </g>
    <!-- Scale degree numbers -->
    <g font-family="ui-monospace, monospace" font-size="11" font-weight="600" text-anchor="middle">
      <text x="210" y="56" fill="#F97316">0°</text>
      <text x="174" y="61" fill="#22C55E">Avance</text>
      <text x="248" y="61" fill="#94A3B8">Retraso</text>
    </g>
    <!-- Crankshaft Pulley -->
    <circle cx="210" cy="162" r="76" fill="#1E232B" stroke="#4B5565" stroke-width="3"/>
    <circle cx="210" cy="162" r="54" fill="#14171D" stroke="#2D333F" stroke-width="2"/>
    <circle cx="210" cy="162" r="18" fill="#2A303B" stroke="#6C7380" stroke-width="2"/>
    <!-- Pulley TDC 0° Notch -->
    <line x1="210" y1="86" x2="210" y2="103" stroke="#F59E0B" stroke-width="4" stroke-linecap="round"/>
    <!-- Callout Lines & Labels -->
    <g font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="11" fill="#E2E8F0">
      <!-- Fixed pointer callout -->
      <line x1="214" y1="74" x2="294" y2="38" stroke="#F97316" stroke-width="1.2" stroke-dasharray="3 3"/>
      <circle cx="214" cy="74" r="3" fill="#F97316"/>
      <text x="298" y="34" fill="#FDBA74" font-weight="600">Indicador fijo</text>
      <text x="298" y="48" fill="#94A3B8" font-size="10">En tapa de distribución</text>

      <!-- Advance marks callout -->
      <line x1="178" y1="79" x2="108" y2="38" stroke="#22C55E" stroke-width="1.2" stroke-dasharray="3 3"/>
      <circle cx="178" cy="79" r="3" fill="#22C55E"/>
      <text x="12" y="34" fill="#86EFAC" font-weight="600">Marcas de avance</text>
      <text x="12" y="48" fill="#94A3B8" font-size="10">Grados antes de PMS</text>

      <!-- TDC Notch callout -->
      <line x1="205" y1="96" x2="112" y2="122" stroke="#F59E0B" stroke-width="1.2" stroke-dasharray="3 3"/>
      <circle cx="205" cy="96" r="3" fill="#F59E0B"/>
      <text x="12" y="120" fill="#FCD34D" font-weight="600">Marca PMS (0°)</text>
      <text x="12" y="134" fill="#94A3B8" font-size="10">Muesca en la polea</text>

      <!-- Pulley callout -->
      <line x1="274" y1="184" x2="312" y2="196" stroke="#38BDF8" stroke-width="1.2" stroke-dasharray="3 3"/>
      <circle cx="274" cy="184" r="3" fill="#38BDF8"/>
      <text x="316" y="194" fill="#7DD3FC" font-weight="600">Polea cigüeñal</text>
      <text x="316" y="208" fill="#94A3B8" font-size="10">Parte inferior frontal</text>
    </g>
  </svg>`;
}

function getDistributorAdjustSvg() {
  return `
  <svg viewBox="0 0 420 210" role="img" aria-label="Principio de giro del distribuidor para adelantar o atrasar el encendido">
    <rect width="420" height="210" rx="8" fill="#0B0C0E"/>
    <!-- Distributor body top view -->
    <circle cx="210" cy="108" r="62" fill="#1A1E25" stroke="#475569" stroke-width="2.5"/>
    <circle cx="210" cy="108" r="46" fill="#12151A" stroke="#2D333F" stroke-width="1.5"/>
    <!-- Rotor inside -->
    <rect x="204" y="72" width="12" height="44" rx="4" fill="#CBD5E1"/>
    <circle cx="210" cy="108" r="10" fill="#334155" stroke="#94A3B8" stroke-width="2"/>
    <!-- Hold-down clamp tab -->
    <path d="M 192 170 L 228 170 L 224 190 L 196 190 Z" fill="#2A303B" stroke="#F59E0B" stroke-width="1.8"/>
    <circle cx="210" cy="180" r="5" fill="#0B0C0E" stroke="#F59E0B" stroke-width="1.8"/>
    <!-- Rotor spin arrow (example reference) -->
    <path d="M 234 86 A 32 32 0 0 1 238 124" fill="none" stroke="#38BDF8" stroke-width="2.2" stroke-linecap="round"/>
    <polygon points="238,128 232,118 244,119" fill="#38BDF8"/>

    <!-- Advance housing rotation (opposite to rotor) -->
    <path d="M 146 66 A 76 76 0 0 1 196 34" fill="none" stroke="#22C55E" stroke-width="2.5" stroke-linecap="round"/>
    <polygon points="142,70 144,58 154,65" fill="#22C55E"/>

    <!-- Retard housing rotation (same as rotor) -->
    <path d="M 224 34 A 76 76 0 0 1 274 66" fill="none" stroke="#F97316" stroke-width="2.5" stroke-linecap="round"/>
    <polygon points="278,70 266,65 276,58" fill="#F97316"/>

    <g font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="11">
      <text x="14" y="42" fill="#86EFAC" font-weight="600">Adelantar encendido</text>
      <text x="14" y="56" fill="#94A3B8" font-size="10">Girar carcasa CONTRA</text>
      <text x="14" y="69" fill="#94A3B8" font-size="10">el giro del rotor</text>

      <text x="292" y="42" fill="#FDBA74" font-weight="600">Atrasar encendido</text>
      <text x="292" y="56" fill="#94A3B8" font-size="10">Girar carcasa EN EL</text>
      <text x="292" y="69" fill="#94A3B8" font-size="10">sentido del rotor</text>

      <text x="292" y="138" fill="#7DD3FC" font-weight="600">Sentido del rotor</text>
      <text x="292" y="152" fill="#94A3B8" font-size="10">Verificar al confirmar motor</text>

      <text x="14" y="184" fill="#FCD34D" font-weight="600">Perno de sujeción</text>
      <text x="14" y="198" fill="#94A3B8" font-size="10">Aflojar solo lo necesario</text>
    </g>
  </svg>`;
}

export function initWizardModule({ onNavigate, onOpenVehicleModal, onToast }) {
  const container = document.getElementById('wizard-container');

  function isStepComplete(stepNum, s) {
    const c = s.wizard.checks;
    if (stepNum === 1) return c.s1_engine && c.s1_temp && c.s1_idle && c.s1_cyl1 && c.s1_firing;
    if (stepNum === 2) return c.s2_engine_off && c.s2_pulley && c.s2_marks;
    if (stepNum === 3) return c.s3_battery && c.s3_clamp && c.s3_routing && s.wizard.initialAdvanceDeg !== null;
    if (stepNum === 4) return c.s4_bolt && c.s4_direction && s.wizard.adjustedAdvanceDeg !== null;
    if (stepNum === 5) return c.s5_idle_stable && c.s5_hold_steady && c.s5_tightened_recheck;
    return false;
  }

  function renderCheckbox(id, title, hint, checked) {
    return `
      <label class="check-item ${checked ? 'checked' : ''}">
        <input type="checkbox" data-wiz-check="${id}" ${checked ? 'checked' : ''}>
        <span class="check-item-body">
          <span class="check-item-title">${title}</span>
          <span class="check-item-hint">${hint}</span>
        </span>
      </label>
    `;
  }

  function renderDegreeControl(prefix, label, degVal, sideVal, hintText) {
    const valStr = degVal === null || degVal === undefined ? '' : String(degVal);
    return `
      <div class="degree-input-box">
        <div class="row-between">
          <strong style="font-size:14px;">${label}</strong>
          <span class="mono status-tag accent">${formatDegrees(degVal, sideVal)}</span>
        </div>
        <div class="degree-stepper-row">
          <button type="button" class="stepper-btn mono" data-deg-step="${prefix}:-1">-1°</button>
          <button type="button" class="stepper-btn mono" data-deg-step="${prefix}:-0.5">-0.5</button>
          <input
            type="number"
            step="0.5"
            min="0"
            max="45"
            inputmode="decimal"
            class="degree-number-input mono"
            data-deg-input="${prefix}"
            placeholder="0.0"
            value="${escapeHtml(valStr)}"
            aria-label="${label}"
          >
          <button type="button" class="stepper-btn mono" data-deg-step="${prefix}:0.5">+0.5</button>
          <button type="button" class="stepper-btn mono" data-deg-step="${prefix}:1">+1°</button>
        </div>
        <div class="segmented" role="group" aria-label="Lado respecto a PMS">
          <button type="button" class="segmented-btn ${sideVal === 'APMS' ? 'active' : ''}" data-deg-side="${prefix}:APMS">
            APMS (Avance)
          </button>
          <button type="button" class="segmented-btn ${sideVal === 'DPMS' ? 'active' : ''}" data-deg-side="${prefix}:DPMS">
            DPMS (Retraso)
          </button>
        </div>
        ${hintText ? `<span class="field-hint">${hintText}</span>` : ''}
      </div>
    `;
  }

  function renderStepBody(step, s) {
    const v = s.vehicle;
    const w = s.wizard;
    const c = w.checks;
    const engineDisplay = v.engineConfirmed && v.confirmedEngineCode
      ? `${v.confirmedEngineCode} (${v.displacement}) — Confirmado`
      : `Reportado: ${v.ownerEngineCode || 'Sin definir'} (${v.displacement}) — Código exacto por confirmar`;

    if (step === 1) {
      return `
        <div class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Paso 1. Preparación</h2>
              <p class="panel-subtitle">Verifica condiciones base antes de acercar instrumentos al motor</p>
            </div>
            <span class="status-tag ${v.engineConfirmed ? 'ok' : 'warn'}">${v.engineConfirmed ? 'Motor confirmado' : 'Por confirmar'}</span>
          </div>

          <div class="notice-bar ${v.engineConfirmed ? 'info' : 'warn'}" style="margin-bottom:12px;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/></svg>
            <div style="flex:1;">
              <strong>${escapeHtml(v.makeModel)}</strong><br>
              Motor: ${escapeHtml(engineDisplay)}<br>
              Alimentación: ${escapeHtml(v.fuelSystem)} (${escapeHtml(v.carburetorDetail)})<br>
              Orden de encendido: <strong>${v.engineConfirmed && v.firingOrder ? escapeHtml(v.firingOrder) : 'Pendiente de confirmar según motor'}</strong>
              <div style="margin-top:8px;">
                <button type="button" class="btn btn-sm" data-open-vehicle>Editar o confirmar datos del motor</button>
              </div>
            </div>
          </div>

          <div class="checklist">
            ${renderCheckbox('s1_engine', 'Identificar el código exacto del motor', 'Revisa el número grabado en el bloque o placa de identificación. No asumas valores sin confirmar.', c.s1_engine)}
            ${renderCheckbox('s1_temp', 'Confirmar temperatura normal de operación', 'El motor debe haber alcanzado temperatura estable y el ahogador (choke) debe estar completamente abierto.', c.s1_temp)}
            ${renderCheckbox('s1_idle', 'Verificar ralentí estable', 'Si el ralentí oscila o está demasiado alto, puede activarse el avance centrífugo o por vacío y alterar la lectura.', c.s1_idle)}
            ${renderCheckbox('s1_cyl1', 'Identificar el cable de bujía número 1', 'Localiza el cilindro #1 (normalmente el más cercano al frente/radiador en motores en línea; confírmalo en tu manual) y sigue su cable hasta la tapa del distribuidor.', c.s1_cyl1)}
            ${renderCheckbox('s1_firing', 'Verificar el orden de encendido del motor confirmado', 'Confirma el orden de encendido en el múltiple, manual de servicio o calcomanía bajo cofre para el motor verificado.', c.s1_firing)}
          </div>

          <div class="field" style="margin-top:12px;">
            <label for="wiz-cyl1-note">Nota rápida sobre ubicación del cable #1 / vacío</label>
            <input id="wiz-cyl1-note" class="input" type="text" placeholder="Ej. Cable #1 marcado con cinta, manguera de vacío revisada" value="${escapeHtml(w.cyl1Note)}">
          </div>
        </div>
      `;
    }

    if (step === 2) {
      const m = s.camera.markers;
      const placedCount = ['pulley', 'pointer', 'tdc', 'advance'].filter((k) => m[k].placed).length;
      return `
        <div class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Paso 2. Identificación de marcas</h2>
              <p class="panel-subtitle">Localiza con el motor apagado la polea del cigüeñal y la escala de grados</p>
            </div>
            <span class="mono status-tag accent">${placedCount}/4 marcas</span>
          </div>

          <div class="notice-bar danger" style="margin-bottom:12px;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
            <div><strong>Seguridad:</strong> Realiza la limpieza e identificación inicial de las marcas con el motor <strong>apagado</strong>. Nunca acerques manos ni trapos a poleas o bandas en movimiento.</div>
          </div>

          <div class="diagram-box" style="margin-bottom:12px;">
            ${getPulleyReferenceSvg()}
            <p class="diagram-caption">Ilustración de referencia general. La forma exacta de la placa de grados varía según el código de motor confirmado.</p>
          </div>

          <div class="row-wrap" style="margin-bottom:12px;">
            <button type="button" class="btn btn-primary" style="flex:1;" data-goto-camera="tdc">
              Abrir cámara y marcar PMS 0°
            </button>
            <button type="button" class="btn" style="flex:1;" data-goto-camera="advance">
              Marcar referencia de avance
            </button>
          </div>

          <div class="checklist">
            ${renderCheckbox('s2_engine_off', 'Motor apagado y zona limpia', 'Limpia aceite y polvo de la polea y la escala fija. Si la muesca de 0° se ve poco, resáltala con gis o pintura blanca.', c.s2_engine_off)}
            ${renderCheckbox('s2_pulley', 'Polea del cigüeñal e indicador fijo ubicados', 'Usa la cámara con zoom y congelar imagen para encuadrar la polea y el puntero fijo de la tapa frontal.', c.s2_pulley)}
            ${renderCheckbox('s2_marks', 'Marca de 0° (PMS) y escala de avance identificadas', 'Distingue claramente la marca de 0° de las divisiones de avance (antes de PMS).', c.s2_marks)}
          </div>
        </div>
      `;
    }

    if (step === 3) {
      return `
        <div class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Paso 3. Conexión de lámpara de tiempo</h2>
              <p class="panel-subtitle">Conecta la lámpara inductiva y mide los grados reales</p>
            </div>
          </div>

          <div class="notice-bar warn" style="margin-bottom:12px;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            <div><strong>Importante:</strong> La cámara del teléfono <strong>no puede medir</strong> el avance de encendido mediante efecto estroboscópico. La lectura real debe obtenerse con una <strong>lámpara de tiempo inductiva</strong> conectada al cable de la bujía #1.</div>
          </div>

          <div class="checklist" style="margin-bottom:14px;">
            ${renderCheckbox('s3_battery', 'Conectar alimentación de la lámpara con motor apagado', 'Pinza roja al borne positivo (+) de la batería y pinza negra al negativo (-) o buena tierra del chasis.', c.s3_battery)}
            ${renderCheckbox('s3_clamp', 'Colocar pinza inductiva en el cable de bujía #1', 'Abraza únicamente el cable del cilindro #1 verificando que la flecha de la pinza apunte hacia la bujía.', c.s3_clamp)}
            ${renderCheckbox('s3_routing', 'Asegurar cables lejos de partes móviles y calientes', 'Comprueba que ningún cable pueda tocar el ventilador, bandas, poleas ni el múltiple de escape antes de encender.', c.s3_routing)}
            ${renderCheckbox('s3_illuminated', 'Iluminar la polea y leer la posición de la muesca', 'Con transmisión en Neutral/Parking y freno puesto, enciende el motor a ralentí estable y apunta la lámpara hacia el indicador fijo.', c.s3_illuminated)}
          </div>

          ${renderDegreeControl(
            'initial',
            'Grados observados (lectura inicial)',
            w.initialAdvanceDeg,
            w.initialAdvanceSide,
            'Este valor se guarda como avance inicial y se sincroniza con el Panel de Diagnóstico.'
          )}
        </div>
      `;
    }

    if (step === 4) {
      const hasConfirmedTarget = Boolean(v.engineConfirmed && v.targetAdvanceDeg !== null);
      const initSigned = signedDegrees(w.initialAdvanceDeg, w.initialAdvanceSide);
      const adjSigned = signedDegrees(w.adjustedAdvanceDeg, w.adjustedAdvanceSide);
      const shiftText =
        initSigned !== null && adjSigned !== null
          ? `${adjSigned - initSigned >= 0 ? '+' : ''}${(adjSigned - initSigned).toFixed(1)}° respecto a lectura inicial`
          : 'Registra lectura inicial y ajustada para ver la variación';

      return `
        <div class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Paso 4. Ajuste del distribuidor</h2>
              <p class="panel-subtitle">Gira suavemente la carcasa para acercarte a la especificación confirmada</p>
            </div>
          </div>

          ${
            hasConfirmedTarget
              ? `<div class="alignment-strip" style="margin-bottom:12px;">
                  <div class="alignment-metric">
                    <span class="alignment-label">Avance objetivo confirmado (${escapeHtml(v.confirmedEngineCode || v.ownerEngineCode)})</span>
                    <span class="alignment-value mono">${formatDegrees(v.targetAdvanceDeg, v.targetAdvanceSide)} <span style="color:var(--text-muted);font-size:12px;">(±${v.targetToleranceDeg}°)</span></span>
                  </div>
                  <span class="status-tag ok">Especificación activa</span>
                </div>`
              : `<div class="notice-bar warn" style="margin-bottom:12px;">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M12 9v4"/><path d="M12 17h.01"/><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/></svg>
                  <div style="flex:1;">
                    <strong>Avance objetivo bloqueado (motor sin confirmar)</strong><br>
                    No se muestra un valor objetivo definitivo hasta confirmar el código exacto del motor (${escapeHtml(v.ownerEngineCode)} sin confirmar) y su especificación de manual.
                    <div style="margin-top:8px;">
                      <button type="button" class="btn btn-sm btn-amber" data-open-vehicle>Confirmar motor y especificar objetivo</button>
                    </div>
                  </div>
                </div>`
          }

          <div class="diagram-box" style="margin-bottom:12px;">
            ${getDistributorAdjustSvg()}
            <p class="diagram-caption">Regla mecánica universal: girar el cuerpo en sentido contrario al rotor adelanta la chispa; en el mismo sentido la atrasa. Confirma el sentido de giro del rotor de tu motor antes de girar.</p>
          </div>

          <div class="checklist" style="margin-bottom:14px;">
            ${renderCheckbox('s4_bolt', 'Aflojar ligeramente el perno de sujeción del distribuidor', 'Con el motor apagado preferentemente, afloja solo lo suficiente para girar el distribuidor con firmeza controlada, sin retirarlo.', c.s4_bolt)}
            ${renderCheckbox('s4_direction', 'Girar con pequeños incrementos y observar la lámpara', 'Un giro muy pequeño en el distribuidor cambia varios grados en el cigüeñal. Si no existen condiciones seguras con motor encendido, apaga antes de mover el cuerpo.', c.s4_direction)}
          </div>

          <div style="display:flex;flex-direction:column;gap:10px;">
            <div class="alignment-strip">
              <div class="alignment-metric">
                <span class="alignment-label">Avance inicial registrado</span>
                <span class="alignment-value mono">${formatDegrees(w.initialAdvanceDeg, w.initialAdvanceSide)}</span>
              </div>
              <div class="alignment-metric" style="text-align:right;">
                <span class="alignment-label">Cambio logrado</span>
                <span class="alignment-value mono" style="font-size:13px;color:var(--accent-amber);">${shiftText}</span>
              </div>
            </div>

            ${renderDegreeControl(
              'adjusted',
              'Avance después del ajuste',
              w.adjustedAdvanceDeg,
              w.adjustedAdvanceSide,
              'Al introducir este valor se actualiza también el avance observado en Diagnóstico.'
            )}
          </div>
        </div>
      `;
    }

    // Step 5: Verification
    const hasConfirmedTarget = Boolean(v.engineConfirmed && v.targetAdvanceDeg !== null);
    return `
      <div class="panel">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Paso 5. Verificación</h2>
            <p class="panel-subtitle">Asegura el distribuidor y confirma que la lectura se mantenga estable</p>
          </div>
        </div>

        <div class="telemetry-summary-row" style="margin-bottom:12px;">
          <div class="stat-tile">
            <span class="stat-tile-label">Inicial</span>
            <span class="stat-tile-value mono" style="font-size:14px;">${formatDegrees(w.initialAdvanceDeg, w.initialAdvanceSide)}</span>
          </div>
          <div class="stat-tile">
            <span class="stat-tile-label">Ajustado</span>
            <span class="stat-tile-value mono" style="font-size:14px;color:var(--accent-orange);">${formatDegrees(w.adjustedAdvanceDeg, w.adjustedAdvanceSide)}</span>
          </div>
          <div class="stat-tile">
            <span class="stat-tile-label">Objetivo</span>
            <span class="stat-tile-value mono" style="font-size:14px;">${hasConfirmedTarget ? formatDegrees(v.targetAdvanceDeg, v.targetAdvanceSide) : 'Pendiente'}</span>
          </div>
        </div>

        <div class="checklist" style="margin-bottom:12px;">
          ${renderCheckbox('s5_idle_stable', 'Comprobar estabilidad del ralentí', 'Al cambiar el avance, las RPM de ralentí suelen subir o bajar. Verifica que el motor gire parejo y reajusta el tornillo de ralentí si hace falta.', c.s5_idle_stable)}
          ${renderCheckbox('s5_hold_steady', 'Revisar que el ajuste se mantenga estable', 'Comprueba con la lámpara que la marca no salte de forma errática a ralentí constante.', c.s5_hold_steady)}
          ${renderCheckbox('s5_tightened_recheck', 'Apretar el distribuidor y volver a comprobar', 'Sujeta el cuerpo del distribuidor para evitar que gire al apretar el perno de fijación, luego vuelve a iluminar con la lámpara para confirmar que no se movió.', c.s5_tightened_recheck)}
        </div>

        <div class="field" style="margin-bottom:12px;">
          <label for="wiz-final-notes">Observaciones finales de la puesta a tiempo</label>
          <textarea id="wiz-final-notes" class="textarea" placeholder="Ej. Se apretó perno de sujeción, ralentí estable en caliente, sin cascabeleo en prueba...">${escapeHtml(w.notes)}</textarea>
        </div>

        <div class="row-wrap">
          <button type="button" class="btn btn-primary" style="flex:1;" id="btn-wizard-save-session">
            Guardar en historial de diagnóstico
          </button>
          <button type="button" class="btn" id="btn-wizard-open-diag">
            Ver panel de diagnóstico
          </button>
        </div>
      </div>
    `;
  }

  function render() {
    const s = getState();
    const current = s.wizard.currentStep;

    const stepperHtml = `
      <div class="stepper-bar" role="tablist" aria-label="Pasos de puesta a tiempo">
        ${STEP_LABELS.map((st) => {
          const done = isStepComplete(st.num, s);
          const cls = st.num === current ? 'active' : done ? 'done' : '';
          return `
            <button type="button" class="step-pill ${cls}" data-step-goto="${st.num}" role="tab" aria-selected="${st.num === current}">
              <span class="step-pill-num mono">${done && st.num !== current ? '✓' : st.num}</span>
              <span>${st.short}</span>
            </button>
          `;
        }).join('')}
      </div>
    `;

    const navFooterHtml = `
      <div class="wizard-nav-footer">
        <button type="button" class="btn" id="btn-wiz-prev" ${current <= 1 ? 'disabled' : ''}>
          Anterior
        </button>
        <button type="button" class="btn btn-primary" id="btn-wiz-next" ${current >= 5 ? 'disabled' : ''}>
          Siguiente paso
        </button>
      </div>
    `;

    container.innerHTML = stepperHtml + renderStepBody(current, s) + navFooterHtml;
    bindEvents();
  }

  function updateDegreeValue(prefix, newVal) {
    const num = newVal === '' || newVal === null ? null : Math.max(0, Math.min(45, Math.round(Number(newVal) * 2) / 2));
    updateState((s) => {
      if (prefix === 'initial') {
        s.wizard.initialAdvanceDeg = num;
        if (s.wizard.adjustedAdvanceDeg === null) {
          s.diagnostics.observedAdvanceDeg = num;
          s.diagnostics.observedAdvanceSide = s.wizard.initialAdvanceSide;
        }
      } else if (prefix === 'adjusted') {
        s.wizard.adjustedAdvanceDeg = num;
        s.wizard.checks.s4_recorded = num !== null;
        s.diagnostics.observedAdvanceDeg = num;
        s.diagnostics.observedAdvanceSide = s.wizard.adjustedAdvanceSide;
      }
    });
  }

  function bindEvents() {
    container.querySelectorAll('[data-step-goto]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextStep = Number(btn.dataset.stepGoto);
        updateState((s) => {
          s.wizard.currentStep = nextStep;
        });
      });
    });

    const prevBtn = container.querySelector('#btn-wiz-prev');
    const nextBtn = container.querySelector('#btn-wiz-next');
    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        updateState((s) => {
          s.wizard.currentStep = Math.max(1, s.wizard.currentStep - 1);
        });
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        updateState((s) => {
          s.wizard.currentStep = Math.min(5, s.wizard.currentStep + 1);
        });
      });
    }

    container.querySelectorAll('[data-wiz-check]').forEach((cb) => {
      cb.addEventListener('change', () => {
        const key = cb.dataset.wizCheck;
        updateState((s) => {
          s.wizard.checks[key] = cb.checked;
        });
      });
    });

    container.querySelectorAll('[data-open-vehicle]').forEach((btn) => {
      btn.addEventListener('click', () => onOpenVehicleModal());
    });

    container.querySelectorAll('[data-goto-camera]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const markerKey = btn.dataset.gotoCamera;
        onNavigate('camera', { markerKey });
      });
    });

    const cyl1Input = container.querySelector('#wiz-cyl1-note');
    if (cyl1Input) {
      cyl1Input.addEventListener('change', (e) => {
        updateState((s) => {
          s.wizard.cyl1Note = e.target.value;
        });
      });
    }

    const finalNotes = container.querySelector('#wiz-final-notes');
    if (finalNotes) {
      finalNotes.addEventListener('change', (e) => {
        updateState((s) => {
          s.wizard.notes = e.target.value;
        });
      });
    }

    container.querySelectorAll('[data-deg-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [prefix, deltaStr] = btn.dataset.degStep.split(':');
        const delta = Number(deltaStr);
        const w = getState().wizard;
        const curr = prefix === 'initial' ? (w.initialAdvanceDeg ?? 0) : (w.adjustedAdvanceDeg ?? (w.initialAdvanceDeg ?? 0));
        updateDegreeValue(prefix, Math.max(0, curr + delta));
      });
    });

    container.querySelectorAll('[data-deg-input]').forEach((input) => {
      input.addEventListener('change', (e) => {
        const prefix = input.dataset.degInput;
        const raw = e.target.value.trim();
        updateDegreeValue(prefix, raw === '' ? null : Number(raw));
      });
    });

    container.querySelectorAll('[data-deg-side]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [prefix, side] = btn.dataset.degSide.split(':');
        updateState((s) => {
          if (prefix === 'initial') {
            s.wizard.initialAdvanceSide = side;
            if (s.wizard.adjustedAdvanceDeg === null) {
              s.diagnostics.observedAdvanceSide = side;
            }
          } else {
            s.wizard.adjustedAdvanceSide = side;
            s.diagnostics.observedAdvanceSide = side;
          }
        });
      });
    });

    const saveBtn = container.querySelector('#btn-wizard-save-session');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        const s = getState();
        const w = s.wizard;
        const v = s.vehicle;
        const obsDeg = w.adjustedAdvanceDeg !== null ? w.adjustedAdvanceDeg : w.initialAdvanceDeg;
        const obsSide = w.adjustedAdvanceDeg !== null ? w.adjustedAdvanceSide : w.initialAdvanceSide;
        addMeasurementRecord({
          source: 'Asistente de puesta a tiempo',
          engineLabel: v.engineConfirmed && v.confirmedEngineCode ? v.confirmedEngineCode : `${v.ownerEngineCode} (sin confirmar)`,
          rpm: s.diagnostics.rpm,
          initialAdvanceDeg: w.initialAdvanceDeg,
          initialAdvanceSide: w.initialAdvanceSide,
          observedAdvanceDeg: obsDeg,
          observedAdvanceSide: obsSide,
          targetAdvanceDeg: v.engineConfirmed ? v.targetAdvanceDeg : null,
          targetAdvanceSide: v.targetAdvanceSide,
          tempState: s.diagnostics.tempState,
          idleState: s.diagnostics.idleState,
          observations: [w.notes, w.cyl1Note ? `Cable #1: ${w.cyl1Note}` : ''].filter(Boolean).join(' | ')
        });
        onToast('Sesión guardada en el historial de diagnóstico');
      });
    }

    const openDiagBtn = container.querySelector('#btn-wizard-open-diag');
    if (openDiagBtn) {
      openDiagBtn.addEventListener('click', () => onNavigate('diagnostics'));
    }
  }

  render();
  return { render };
}
