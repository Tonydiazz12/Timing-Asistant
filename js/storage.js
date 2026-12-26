// Persistent state management backed by LocalStorage

const STORAGE_KEY = 'toyota_timing_assistant_v1';

export function createDefaultState() {
  return {
    version: 1,
    activeTab: 'camera',
    safetyAcknowledged: false,
    vehicle: {
      makeModel: 'Toyota Pickup 1984',
      displacement: '2.4 litros',
      ownerEngineCode: '2RR',
      confirmedEngineCode: '',
      engineConfirmed: false,
      fuelSystem: 'Carburador Motorcraft',
      carburetorDetail: 'Boca aprox. 5 1/8 pulgadas — configuración exacta por confirmar',
      ignitionType: 'Distribuidor convencional',
      firingOrder: '',
      targetAdvanceDeg: null,
      targetAdvanceSide: 'APMS',
      targetToleranceDeg: 2,
      targetIdleRpm: null,
      specSource: '',
      notes: ''
    },
    camera: {
      zoom: 1,
      reticleVisible: true,
      reticleStyle: 'crosshair', // crosshair | rings | minimal
      showAlignment: true,
      activeMarker: 'tdc', // pulley | pointer | tdc | advance
      markers: {
        pulley: { x: 0.5, y: 0.58, r: 0.25, placed: false },
        pointer: { x: 0.5, y: 0.26, angle: 0, placed: false },
        tdc: { x: 0.5, y: 0.34, placed: false },
        advance: { x: 0.41, y: 0.36, label: 'Marca avance', placed: false }
      }
    },
    wizard: {
      currentStep: 1,
      checks: {
        s1_engine: false,
        s1_temp: false,
        s1_idle: false,
        s1_cyl1: false,
        s1_firing: false,
        s2_engine_off: false,
        s2_pulley: false,
        s2_marks: false,
        s3_battery: false,
        s3_clamp: false,
        s3_routing: false,
        s3_illuminated: false,
        s4_bolt: false,
        s4_direction: false,
        s4_recorded: false,
        s5_idle_stable: false,
        s5_hold_steady: false,
        s5_tightened_recheck: false
      },
      cyl1Note: '',
      initialAdvanceDeg: null,
      initialAdvanceSide: 'APMS',
      adjustedAdvanceDeg: null,
      adjustedAdvanceSide: 'APMS',
      notes: ''
    },
    diagnostics: {
      rpm: null,
      observedAdvanceDeg: null,
      observedAdvanceSide: 'APMS',
      tempState: 'normal', // cold | warming | normal | hot
      tempReading: '',
      idleState: 'estable', // estable | inestable | alto | bajo
      observations: '',
      history: []
    }
  };
}

function deepMerge(target, source) {
  if (!source || typeof source !== 'object') return target;
  const out = Array.isArray(target) ? [...target] : { ...target };
  for (const key of Object.keys(source)) {
    const val = source[key];
    if (val && typeof val === 'object' && !Array.isArray(val) && target[key] && typeof target[key] === 'object') {
      out[key] = deepMerge(target[key], val);
    } else if (val !== undefined) {
      out[key] = val;
    }
  }
  return out;
}

function loadInitialState() {
  const defaults = createDefaultState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return deepMerge(defaults, parsed);
  } catch {
    return defaults;
  }
}

let state = loadInitialState();
const listeners = new Set();

function persist() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('No se pudo guardar en LocalStorage:', err);
  }
}

export function getState() {
  return state;
}

export function updateState(mutator) {
  mutator(state);
  persist();
  listeners.forEach((fn) => {
    try {
      fn(state);
    } catch (err) {
      console.error('Error en suscriptor de estado:', err);
    }
  });
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function resetVehicleToDefault() {
  const def = createDefaultState().vehicle;
  updateState((s) => {
    s.vehicle = def;
  });
}

export function resetCameraMarkers() {
  const def = createDefaultState().camera.markers;
  updateState((s) => {
    s.camera.markers = def;
  });
}

export function signedDegrees(deg, side) {
  if (deg === null || deg === undefined || Number.isNaN(Number(deg))) return null;
  const val = Math.abs(Number(deg));
  return side === 'DPMS' ? -val : val;
}

export function formatDegrees(deg, side = 'APMS') {
  if (deg === null || deg === undefined || Number.isNaN(Number(deg))) {
    return '—';
  }
  const num = Math.abs(Number(deg));
  const formatted = Number.isInteger(num) ? `${num}°` : `${num.toFixed(1)}°`;
  if (num === 0) return '0° PMS';
  return `${formatted} ${side}`;
}

export function addMeasurementRecord(entry) {
  const record = {
    id: `rec_${Date.now()}`,
    timestamp: new Date().toISOString(),
    ...entry
  };
  updateState((s) => {
    s.diagnostics.history = [record, ...s.diagnostics.history].slice(0, 50);
  });
  return record;
}

export function deleteMeasurementRecord(id) {
  updateState((s) => {
    s.diagnostics.history = s.diagnostics.history.filter((item) => item.id !== id);
  });
}

export function exportDiagnosticsJSON() {
  const payload = {
    app: 'Toyota Timing Assistant',
    exportedAt: new Date().toISOString(),
    vehicle: state.vehicle,
    wizard: {
      initialAdvanceDeg: state.wizard.initialAdvanceDeg,
      initialAdvanceSide: state.wizard.initialAdvanceSide,
      adjustedAdvanceDeg: state.wizard.adjustedAdvanceDeg,
      adjustedAdvanceSide: state.wizard.adjustedAdvanceSide,
      cyl1Note: state.wizard.cyl1Note,
      notes: state.wizard.notes
    },
    currentDiagnostics: {
      rpm: state.diagnostics.rpm,
      observedAdvanceDeg: state.diagnostics.observedAdvanceDeg,
      observedAdvanceSide: state.diagnostics.observedAdvanceSide,
      tempState: state.diagnostics.tempState,
      tempReading: state.diagnostics.tempReading,
      idleState: state.diagnostics.idleState,
      observations: state.diagnostics.observations
    },
    history: state.diagnostics.history
  };
  return JSON.stringify(payload, null, 2);
}
