// Technical Library with Custom Automotive Schematics (No invented factory specs)

const TOPICS = [
  {
    id: 'distributor',
    title: 'Funcionamiento del distribuidor',
    summary: 'Sincronización mecánica de alta tensión, rotor y avances centrífugo/vacío',
    svg: `
      <svg viewBox="0 0 420 205" role="img" aria-label="Esquema de distribuidor convencional">
        <rect width="420" height="205" rx="8" fill="#0B0C0E"/>
        <!-- Distributor Cap -->
        <path d="M 145 58 Q 145 24 210 24 Q 275 24 275 58 L 275 84 L 145 84 Z" fill="#1C2028" stroke="#64748B" stroke-width="2"/>
        <!-- Cap Terminals -->
        <rect x="203" y="10" width="14" height="16" rx="2" fill="#F97316"/>
        <rect x="164" y="20" width="10" height="14" rx="2" fill="#94A3B8"/>
        <rect x="246" y="20" width="10" height="14" rx="2" fill="#94A3B8"/>
        <!-- Rotor -->
        <rect x="176" y="64" width="68" height="10" rx="4" fill="#F59E0B"/>
        <circle cx="210" cy="69" r="7" fill="#334155" stroke="#F59E0B" stroke-width="1.5"/>
        <!-- Housing & Pickup / Points plate -->
        <rect x="155" y="84" width="110" height="58" rx="4" fill="#15181E" stroke="#475569" stroke-width="1.8"/>
        <line x1="162" y1="112" x2="258" y2="112" stroke="#38BDF8" stroke-width="2" stroke-dasharray="4 3"/>
        <!-- Vacuum advance diaphragm on right -->
        <line x1="265" y1="112" x2="294" y2="112" stroke="#94A3B8" stroke-width="3"/>
        <ellipse cx="310" cy="112" rx="18" ry="22" fill="#232832" stroke="#F97316" stroke-width="2"/>
        <line x1="328" y1="112" x2="346" y2="112" stroke="#F97316" stroke-width="2.5"/>
        <!-- Drive Shaft & Gear -->
        <rect x="202" y="142" width="16" height="44" fill="#2A303B" stroke="#64748B" stroke-width="1.5"/>
        <rect x="192" y="172" width="36" height="14" rx="2" fill="#363E4D" stroke="#94A3B8" stroke-width="1.5"/>
        <!-- Labels -->
        <g font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="11">
          <text x="16" y="28" fill="#FDBA74" font-weight="600">Torre central (bobina)</text>
          <line x1="138" y1="22" x2="200" y2="18" stroke="#F97316" stroke-width="1" stroke-dasharray="3 3"/>
          <text x="16" y="72" fill="#FCD34D" font-weight="600">Rotor distribuidor</text>
          <line x1="118" y1="69" x2="172" y2="69" stroke="#F59E0B" stroke-width="1" stroke-dasharray="3 3"/>
          <text x="16" y="116" fill="#7DD3FC" font-weight="600">Plato captador / platinos</text>
          <line x1="142" y1="112" x2="160" y2="112" stroke="#38BDF8" stroke-width="1" stroke-dasharray="3 3"/>
          <text x="16" y="178" fill="#CBD5E1">Eje acoplado al motor</text>
          <line x1="134" y1="175" x2="190" y2="178" stroke="#64748B" stroke-width="1" stroke-dasharray="3 3"/>
          <text x="292" y="74" fill="#FDBA74" font-weight="600">Pulmón de vacío</text>
          <text x="292" y="152" fill="#94A3B8" font-size="10">Avance por carga</text>
        </g>
      </svg>
    `,
    points: [
      '<strong>Distribución de chispa:</strong> Recibe la alta tensión desde la bobina y, mediante el rotor giratorio, la entrega a cada cable de bujía siguiendo el orden de encendido.',
      '<strong>Tiempo base:</strong> Se ajusta girando físicamente la carcasa del distribuidor respecto al eje que gira impulsado por el motor.',
      '<strong>Avance centrífugo y por vacío:</strong> Contrapesos internos adelantan la chispa al subir las RPM, mientras el diafragma de vacío la ajusta según la carga del motor. Al revisar el tiempo base, confirma en el manual si la manguera de vacío debe desconectarse y taponearse.'
    ]
  },
  {
    id: 'advance_retard',
    title: 'Avance y retraso del encendido',
    summary: 'Por qué la chispa salta antes del PMS y efectos de un mal ajuste',
    svg: `
      <svg viewBox="0 0 420 195" role="img" aria-label="Comparación entre avance APMS, PMS y retraso DPMS">
        <rect width="420" height="195" rx="8" fill="#0B0C0E"/>
        <!-- Cylinder & Piston -->
        <rect x="165" y="42" width="90" height="128" rx="4" fill="#14171D" stroke="#475569" stroke-width="2"/>
        <!-- Spark plug at top -->
        <rect x="204" y="16" width="12" height="28" rx="2" fill="#94A3B8"/>
        <polygon points="210,48 204,58 216,58" fill="#F59E0B"/>
        <!-- Piston approaching TDC -->
        <rect x="172" y="76" width="76" height="46" rx="3" fill="#252B36" stroke="#94A3B8" stroke-width="1.8"/>
        <line x1="172" y1="86" x2="248" y2="86" stroke="#64748B" stroke-width="1.5"/>
        <line x1="172" y1="93" x2="248" y2="93" stroke="#64748B" stroke-width="1.5"/>
        <!-- Connecting rod -->
        <line x1="210" y1="122" x2="210" y2="164" stroke="#64748B" stroke-width="7" stroke-linecap="round"/>
        <!-- Timing arc at bottom -->
        <path d="M 70 150 A 140 140 0 0 1 160 112" fill="none" stroke="#22C55E" stroke-width="3" stroke-linecap="round"/>
        <path d="M 260 112 A 140 140 0 0 1 350 150" fill="none" stroke="#EF4444" stroke-width="3" stroke-linecap="round"/>

        <g font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="11">
          <text x="16" y="42" fill="#86EFAC" font-weight="600">Avance (APMS / BTDC)</text>
          <text x="16" y="57" fill="#94A3B8" font-size="10">Chispa antes de llegar</text>
          <text x="16" y="70" fill="#94A3B8" font-size="10">arriba (compresión)</text>
          <text x="16" y="92" fill="#FCD34D" font-size="10">Exceso: cascabeleo,</text>
          <text x="16" y="105" fill="#FCD34D" font-size="10">arranque pesado</text>

          <text x="274" y="42" fill="#FCA5A5" font-weight="600">Retraso (DPMS / ATDC)</text>
          <text x="274" y="57" fill="#94A3B8" font-size="10">Chispa tarde o después</text>
          <text x="274" y="70" fill="#94A3B8" font-size="10">del Punto Muerto Superior</text>
          <text x="274" y="92" fill="#FDBA74" font-size="10">Exceso: pérdida de fuerza,</text>
          <text x="274" y="105" fill="#FDBA74" font-size="10">calentamiento del motor</text>
        </g>
      </svg>
    `,
    points: [
      '<strong>Tiempo de combustión:</strong> La mezcla aire-combustible no se quema de forma instantánea; tarda milisegundos en alcanzar la presión máxima. Por eso la chispa inicia unos grados <em>antes</em> del PMS (APMS).',
      '<strong>Encendido muy adelantado:</strong> La presión empuja al pistón cuando aún está subiendo, provocando detonación (cascabeleo/pistoneo), marcha áspera y dificultad para dar marcha en caliente.',
      '<strong>Encendido muy atrasado:</strong> La combustión ocurre cuando el pistón ya bajó demasiado, reduciendo torque, aumentando consumo y elevando la temperatura de escape y refrigerante.'
    ]
  },
  {
    id: 'tdc_marks',
    title: 'PMS y marcas de tiempo',
    summary: 'Relación entre el cilindro #1 en compresión, la polea y el indicador fijo',
    svg: `
      <svg viewBox="0 0 420 190" role="img" aria-label="Marca 0 grados PMS y escala en polea del cigüeñal">
        <rect width="420" height="190" rx="8" fill="#0B0C0E"/>
        <!-- Pulley rim zoomed view -->
        <path d="M 40 160 A 260 260 0 0 1 380 160" fill="#1B2028" stroke="#64748B" stroke-width="3"/>
        <!-- Fixed scale above -->
        <rect x="95" y="46" width="230" height="28" rx="4" fill="#232832" stroke="#475569" stroke-width="1.5"/>
        <g stroke-linecap="round">
          <line x1="250" y1="52" x2="250" y2="74" stroke="#F97316" stroke-width="3"/>
          <line x1="210" y1="56" x2="210" y2="74" stroke="#CBD5E1" stroke-width="2"/>
          <line x1="170" y1="54" x2="170" y2="74" stroke="#22C55E" stroke-width="2.5"/>
          <line x1="130" y1="56" x2="130" y2="74" stroke="#CBD5E1" stroke-width="2"/>
          <line x1="290" y1="58" x2="290" y2="74" stroke="#94A3B8" stroke-width="1.5"/>
        </g>
        <g font-family="ui-monospace, monospace" font-size="11" text-anchor="middle">
          <text x="250" y="38" fill="#F97316" font-weight="600">0° PMS</text>
          <text x="170" y="38" fill="#86EFAC">Grados APMS</text>
          <text x="296" y="38" fill="#94A3B8">DPMS</text>
        </g>
        <!-- Pulley notch aligned under advance area -->
        <line x1="196" y1="98" x2="196" y2="128" stroke="#F59E0B" stroke-width="5" stroke-linecap="round"/>
        <text x="196" y="148" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="12" fill="#FCD34D" font-weight="600">Muesca de la polea</text>
        <text x="210" y="176" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="11" fill="#94A3B8">La lámpara estroboscópica "congela" visualmente esta muesca frente a la escala fija</text>
      </svg>
    `,
    points: [
      '<strong>Qué es el PMS (0°):</strong> Es el punto más alto que alcanza el pistón del cilindro #1 dentro del cilindro. En un motor de 4 tiempos pasa dos veces por ciclo (compresión y escape); el encendido ocurre al final de compresión.',
      '<strong>Escala fija vs muesca móvil:</strong> En la mayoría de motores carburados, la polea del cigüeñal tiene una muesca o ranura (0°) y la tapa frontal tiene una placa numerada (o viceversa). Limpia y marca la muesca con gis blanco con el motor apagado.',
      '<strong>Confirmación del motor:</strong> El rango exacto de marcas grabadas y el valor objetivo deben confirmarse únicamente después de verificar el código exacto del motor instalado.'
    ]
  },
  {
    id: 'carburetor',
    title: 'Funcionamiento del carburador',
    summary: 'Mezcla aire-combustible por depresión en el venturi y notas para carburadores adaptados',
    svg: `
      <svg viewBox="0 0 420 205" role="img" aria-label="Esquema simplificado de un carburador">
        <rect width="420" height="205" rx="8" fill="#0B0C0E"/>
        <!-- Air horn & Venturi throat -->
        <path d="M 155 24 L 155 72 Q 178 96 155 120 L 155 180 L 235 180 L 235 120 Q 212 96 235 72 L 235 24 Z" fill="#161A21" stroke="#64748B" stroke-width="2"/>
        <!-- Choke plate (top) -->
        <line x1="170" y1="42" x2="220" y2="42" stroke="#38BDF8" stroke-width="3" stroke-linecap="round"/>
        <!-- Main discharge nozzle -->
        <path d="M 272 104 L 200 104 L 200 94" fill="none" stroke="#F59E0B" stroke-width="3.5" stroke-linecap="round"/>
        <!-- Float bowl on right -->
        <rect x="265" y="72" width="70" height="72" rx="6" fill="#1B2028" stroke="#475569" stroke-width="2"/>
        <rect x="268" y="108" width="64" height="33" rx="3" fill="rgba(245, 158, 11, 0.25)"/>
        <rect x="282" y="96" width="36" height="16" rx="4" fill="#F59E0B" opacity="0.85"/>
        <!-- Throttle butterfly (bottom) -->
        <line x1="168" y1="158" x2="222" y2="144" stroke="#F97316" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="195" cy="151" r="4" fill="#0B0C0E" stroke="#F97316" stroke-width="2"/>
        <!-- Airflow arrows -->
        <line x1="195" y1="16" x2="195" y2="32" stroke="#94A3B8" stroke-width="2"/>
        <polygon points="195,35 190,27 200,27" fill="#94A3B8"/>

        <g font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="11">
          <text x="16" y="45" fill="#7DD3FC" font-weight="600">Mariposa ahogador</text>
          <line x1="124" y1="42" x2="165" y2="42" stroke="#38BDF8" stroke-width="1" stroke-dasharray="3 3"/>
          <text x="16" y="98" fill="#FCD34D" font-weight="600">Venturi y difusor</text>
          <line x1="112" y1="96" x2="178" y2="96" stroke="#F59E0B" stroke-width="1" stroke-dasharray="3 3"/>
          <text x="16" y="156" fill="#FDBA74" font-weight="600">Mariposa aceleración</text>
          <line x1="130" y1="153" x2="164" y2="155" stroke="#F97316" stroke-width="1" stroke-dasharray="3 3"/>
          <text x="266" y="62" fill="#E2E8F0" font-weight="600">Cuba y flotador</text>
          <text x="266" y="164" fill="#94A3B8" font-size="10">Nivel constante</text>
        </g>
      </svg>
    `,
    points: [
      '<strong>Principio Venturi:</strong> Al acelerarse el aire en el estrechamiento del venturi baja la presión, succionando combustible dosificado desde la cuba para atomizarlo hacia el múltiple de admisión.',
      '<strong>Circuitos independientes:</strong> El circuito de ralentí opera casi debajo de la mariposa cerrada; el circuito principal entra cuando el acelerador se abre y aumenta el flujo de aire.',
      '<strong>Nota para este vehículo (Motorcraft, boca aprox. 5 1/8"):</strong> Cuando existe un carburador no original o adaptado, las tomas de vacío (vacío constante vs vacío porteado para el distribuidor) y la configuración exacta deben verificarse físicamente antes de fijar valores de ajuste.'
    ]
  },
  {
    id: 'choke',
    title: 'Ahogador (choke)',
    summary: 'Enriquecimiento en frío y requisito de apertura total antes de medir el tiempo',
    svg: `
      <svg viewBox="0 0 420 175" role="img" aria-label="Ahogador cerrado en frío versus abierto en caliente">
        <rect width="420" height="175" rx="8" fill="#0B0C0E"/>
        <!-- Left: Cold Closed -->
        <rect x="52" y="42" width="110" height="92" rx="6" fill="#161A21" stroke="#475569" stroke-width="2"/>
        <line x1="62" y1="86" x2="152" y2="92" stroke="#F97316" stroke-width="4" stroke-linecap="round"/>
        <circle cx="107" cy="89" r="5" fill="#0B0C0E" stroke="#F97316" stroke-width="2"/>
        <text x="107" y="28" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="12" font-weight="600" fill="#FDBA74">Motor frío (Cerrado)</text>
        <text x="107" y="154" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="11" fill="#94A3B8">Restringe aire · ralentí acelerado</text>

        <!-- Right: Warm Open -->
        <rect x="258" y="42" width="110" height="92" rx="6" fill="#161A21" stroke="#22C55E" stroke-width="2"/>
        <line x1="313" y1="52" x2="313" y2="124" stroke="#22C55E" stroke-width="4" stroke-linecap="round"/>
        <circle cx="313" cy="88" r="5" fill="#0B0C0E" stroke="#22C55E" stroke-width="2"/>
        <text x="313" y="28" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="12" font-weight="600" fill="#86EFAC">Motor caliente (Abierto)</text>
        <text x="313" y="154" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="11" fill="#86EFAC">Condición correcta para puesta a tiempo</text>
      </svg>
    `,
    points: [
      '<strong>Función en frío:</strong> Al cerrar parcialmente la boca superior del carburador aumenta la succión de combustible para facilitar el encendido y el calentamiento inicial.',
      '<strong>Leva de ralentí rápido:</strong> Mientras el ahogador está activo, una leva mantiene elevadas las RPM de ralentí.',
      '<strong>Impacto en la puesta a tiempo:</strong> Nunca ajustes el encendido con el ahogador parcialmente cerrado: las RPM elevadas pueden activar el avance centrífugo y falsear completamente tu lectura.'
    ]
  },
  {
    id: 'mixture_screw',
    title: 'Tornillo de mezcla',
    summary: 'Dosificación aire/combustible en ralentí y su relación con la estabilidad',
    svg: `
      <svg viewBox="0 0 420 175" role="img" aria-label="Esquema del tornillo de mezcla en la base del carburador">
        <rect width="420" height="175" rx="8" fill="#0B0C0E"/>
        <!-- Throttle body wall -->
        <rect x="110" y="30" width="130" height="114" rx="6" fill="#161A21" stroke="#475569" stroke-width="2"/>
        <!-- Air passage -->
        <rect x="148" y="30" width="54" height="114" fill="#0E1014"/>
        <!-- Closed throttle butterfly -->
        <line x1="152" y1="74" x2="198" y2="66" stroke="#94A3B8" stroke-width="3" stroke-linecap="round"/>
        <!-- Idle fuel passage below throttle -->
        <path d="M 202 106 L 260 106" stroke="#F59E0B" stroke-width="4"/>
        <!-- Tapered mixture screw with spring -->
        <polygon points="204,106 224,99 224,113" fill="#F97316"/>
        <rect x="224" y="100" width="56" height="12" rx="2" fill="#F97316"/>
        <rect x="280" y="95" width="12" height="22" rx="2" fill="#FDBA74"/>
        <!-- Spring zig-zag -->
        <path d="M 244 96 L 249 116 L 254 96 L 259 116 L 264 96 L 269 116" fill="none" stroke="#CBD5E1" stroke-width="1.5"/>

        <g font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="11">
          <text x="16" y="74" fill="#CBD5E1">Mariposa casi cerrada</text>
          <text x="298" y="94" fill="#FDBA74" font-weight="600">Tornillo mezcla</text>
          <text x="298" y="109" fill="#94A3B8" font-size="10">Punta cónica + resorte</text>
          <text x="298" y="124" fill="#94A3B8" font-size="10">en la base</text>
          <text x="210" y="162" text-anchor="middle" font-size="11" fill="#94A3B8">No forzar al tope: puede dañar la punta cónica y el asiento</text>
        </g>
      </svg>
    `,
    points: [
      '<strong>Qué controla:</strong> Regula la riqueza de la mezcla exclusivamente en ralentí y transición inicial (en algunos carburadores de dos gargantas hay dos tornillos simétricos en la base).',
      '<strong>Cuidado mecánico:</strong> Al girar hacia adentro nunca aprietes con fuerza al fondo; la punta cónica de latón o acero se marca y pierde precisión.',
      '<strong>Orden recomendado:</strong> Establece primero el tiempo de encendido con el motor caliente y después afina mezcla y ralentí, volviendo a confirmar el tiempo al terminar.'
    ]
  },
  {
    id: 'idle_screw',
    title: 'Tornillo de ralentí',
    summary: 'Tope mecánico de la mariposa para fijar RPM base estables',
    svg: `
      <svg viewBox="0 0 420 175" role="img" aria-label="Esquema del tornillo tope de ralentí en el varillaje">
        <rect width="420" height="175" rx="8" fill="#0B0C0E"/>
        <!-- Throttle shaft & lever -->
        <circle cx="155" cy="94" r="22" fill="#1C2028" stroke="#64748B" stroke-width="2"/>
        <path d="M 155 72 L 220 72 L 220 96 L 176 96 Z" fill="#2A303B" stroke="#94A3B8" stroke-width="1.8"/>
        <circle cx="155" cy="94" r="7" fill="#F97316"/>
        <!-- Idle stop screw pushing lever -->
        <rect x="224" y="76" width="66" height="12" rx="2" fill="#F59E0B"/>
        <rect x="290" y="71" width="12" height="22" rx="2" fill="#FCD34D"/>
        <!-- Mounting bracket -->
        <rect x="248" y="64" width="12" height="40" rx="2" fill="#334155" stroke="#64748B" stroke-width="1.5"/>
        <!-- Arrows -->
        <text x="16" y="62" fill="#CBD5E1" font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="11" font-weight="600">Palanca acelerador</text>
        <text x="16" y="138" fill="#94A3B8" font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="11">Al apretar el tornillo abre más la mariposa → suben las RPM</text>
        <text x="16" y="155" fill="#94A3B8" font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="11">Al aflojar cierra ligeramente la mariposa → bajan las RPM</text>
        <text x="275" y="54" fill="#FCD34D" font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="11" font-weight="600">Tornillo de ralentí</text>
      </svg>
    `,
    points: [
      '<strong>Qué controla:</strong> Es el tope mecánico sobre el varillaje del acelerador que define cuánto queda entreabierta la mariposa cuando sueltas el pedal.',
      '<strong>Relación directa con el tiempo:</strong> Al adelantar el encendido las RPM de ralentí tienden a subir; al atrasarlo tienden a bajar. Por eso conviene verificar y reajustar el ralentí después de mover el distribuidor.',
      '<strong>Especificación de RPM:</strong> Las RPM exactas de ralentí dependen del motor confirmado, tipo de transmisión y configuración del carburador; consúltalas en tu manual una vez confirmado el código del motor.'
    ]
  }
];

export function initLibraryModule() {
  const container = document.getElementById('library-container');
  let openId = TOPICS[0].id;

  function render() {
    container.innerHTML = `
      <div class="notice-bar info">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
        <div>
          <strong>Referencia técnica sin valores inventados:</strong> Estas explicaciones cubren principios mecánicos generales para motores carburados con distribuidor convencional. Las especificaciones exactas (grados de avance, orden de encendido y RPM) quedan pendientes hasta confirmar el código real del motor y su configuración.
        </div>
      </div>

      <div class="library-list">
        ${TOPICS.map((t) => {
          const isOpen = t.id === openId;
          return `
            <article class="topic-card ${isOpen ? 'open' : ''}">
              <button type="button" class="topic-trigger" data-topic-toggle="${t.id}" aria-expanded="${isOpen}">
                <span class="topic-trigger-main">
                  <span class="topic-title">${t.title}</span>
                  <span class="topic-summary">${t.summary}</span>
                </span>
                <svg class="topic-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><polyline points="6 9 12 15 18 9"/></svg>
              </button>
              <div class="topic-body">
                <div class="diagram-box">${t.svg}</div>
                <ul class="topic-points">
                  ${t.points.map((pt) => `<li>${pt}</li>`).join('')}
                </ul>
              </div>
            </article>
          `;
        }).join('')}
      </div>
    `;

    container.querySelectorAll('[data-topic-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.topicToggle;
        openId = openId === id ? null : id;
        render();
      });
    });
  }

  render();
  return { render };
}
