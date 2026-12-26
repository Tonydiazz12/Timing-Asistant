// Main PWA Controller: Navigation, Vehicle Profile Modal, Safety Gate, Offline SW
import { getState, updateState, subscribe, resetVehicleToDefault } from './storage.js';
import { initCameraModule } from './camera.js';
import { initWizardModule } from './wizard.js';
import { initDiagnosticsModule } from './diagnostics.js';
import { initLibraryModule } from './library.js';

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('visible');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove('visible');
  }, 2800);
}

// Navigation Controller
function switchTab(tabName) {
  const valid = ['camera', 'wizard', 'diagnostics', 'library'];
  const target = valid.includes(tabName) ? tabName : 'camera';

  updateState((s) => {
    s.activeTab = target;
  });

  document.querySelectorAll('.view-panel').forEach((panel) => {
    panel.classList.toggle('active', panel.id === `view-${target}`);
  });

  document.querySelectorAll('[data-nav-tab]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.navTab === target);
  });

  window.scrollTo({ top: 0, behavior: 'instant' });
}

// Header Vehicle Summary Sync
function renderHeader(state) {
  const v = state.vehicle;
  const dot = document.getElementById('header-vehicle-dot');
  const title = document.getElementById('header-vehicle-title');
  const sub = document.getElementById('header-vehicle-sub');

  dot.classList.toggle('confirmed', Boolean(v.engineConfirmed));
  title.textContent = v.makeModel || 'Vehículo sin nombre';

  const engineLabel =
    v.engineConfirmed && v.confirmedEngineCode
      ? `${v.confirmedEngineCode} (OK)`
      : `${v.ownerEngineCode || 'Sin código'} (Por confirmar)`;
  const dispShort = (v.displacement || '').replace(/\s*litros?/i, 'L');
  const fuelShort = (v.fuelSystem || '').replace(/^Carburador\s+/i, '');
  sub.textContent = [dispShort, engineLabel, fuelShort].filter(Boolean).join(' · ');
}

// Modal Helpers
function openModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('open');
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('open');
}

function populateVehicleModal(state) {
  const v = state.vehicle;
  document.getElementById('veh-make-model').value = v.makeModel || '';
  document.getElementById('veh-displacement').value = v.displacement || '';
  document.getElementById('veh-owner-code').value = v.ownerEngineCode || '';
  document.getElementById('veh-fuel').value = v.fuelSystem || '';
  document.getElementById('veh-carb-detail').value = v.carburetorDetail || '';
  document.getElementById('veh-ignition').value = v.ignitionType || '';

  const confirmedCb = document.getElementById('veh-engine-confirmed');
  confirmedCb.checked = Boolean(v.engineConfirmed);
  document.getElementById('veh-confirmed-code').value = v.confirmedEngineCode || '';
  document.getElementById('veh-firing-order').value = v.firingOrder || '';
  document.getElementById('veh-target-advance').value = v.targetAdvanceDeg !== null && v.targetAdvanceDeg !== undefined ? v.targetAdvanceDeg : '';
  document.getElementById('veh-target-side').value = v.targetAdvanceSide || 'APMS';
  document.getElementById('veh-target-tol').value = v.targetToleranceDeg ?? 2;
  document.getElementById('veh-target-rpm').value = v.targetIdleRpm !== null && v.targetIdleRpm !== undefined ? v.targetIdleRpm : '';
  document.getElementById('veh-notes').value = v.notes || '';

  toggleConfirmedSpecsFields(confirmedCb.checked);
}

function toggleConfirmedSpecsFields(enabled) {
  const section = document.getElementById('confirmed-specs-section');
  section.style.opacity = enabled ? '1' : '0.5';
  section.querySelectorAll('input, select').forEach((inp) => {
    inp.disabled = !enabled;
  });
}

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
  // Check HTTPS secure context warning
  if (!window.isSecureContext && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
    document.getElementById('https-warning-banner')?.classList.remove('hidden');
  }

  // Initialize Modules
  const cameraApi = initCameraModule({ onToast: showToast });

  const openVehicleModal = () => {
    populateVehicleModal(getState());
    openModal('modal-vehicle');
  };

  const navigateWithContext = (tab, opts = {}) => {
    switchTab(tab);
    if (tab === 'camera' && opts.markerKey) {
      cameraApi.selectMarker(opts.markerKey);
    }
  };

  const wizardApi = initWizardModule({
    onNavigate: navigateWithContext,
    onOpenVehicleModal: openVehicleModal,
    onToast: showToast
  });

  const diagnosticsApi = initDiagnosticsModule({
    onOpenVehicleModal: openVehicleModal,
    onToast: showToast
  });

  initLibraryModule();

  // Subscribe UI to state updates while preserving focus across re-renders
  subscribe((nextState) => {
    renderHeader(nextState);
    const activeEl = document.activeElement;
    const focusId = activeEl && activeEl.id ? activeEl.id : null;
    const selStart = activeEl && typeof activeEl.selectionStart === 'number' ? activeEl.selectionStart : null;
    const selEnd = activeEl && typeof activeEl.selectionEnd === 'number' ? activeEl.selectionEnd : null;

    wizardApi.render();
    diagnosticsApi.render();

    if (focusId) {
      const restored = document.getElementById(focusId);
      if (restored && typeof restored.focus === 'function') {
        restored.focus({ preventScroll: true });
        if (selStart !== null && typeof restored.setSelectionRange === 'function') {
          try {
            restored.setSelectionRange(selStart, selEnd ?? selStart);
          } catch {
            // Number inputs do not support setSelectionRange
          }
        }
      }
    }
  });

  // Initial Header & Tab Sync
  const initialState = getState();
  renderHeader(initialState);
  switchTab(initialState.activeTab || 'camera');

  // Wire Bottom Navigation
  document.querySelectorAll('[data-nav-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchTab(btn.dataset.navTab);
      if (btn.dataset.navTab === 'camera') {
        cameraApi.refreshUI();
      }
    });
  });

  // Wire Vehicle Modal
  document.getElementById('btn-open-vehicle').addEventListener('click', openVehicleModal);

  document.getElementById('veh-engine-confirmed').addEventListener('change', (e) => {
    toggleConfirmedSpecsFields(e.target.checked);
  });

  document.getElementById('vehicle-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const confirmed = document.getElementById('veh-engine-confirmed').checked;
    const advRaw = document.getElementById('veh-target-advance').value.trim();
    const rpmRaw = document.getElementById('veh-target-rpm').value.trim();
    const tolRaw = document.getElementById('veh-target-tol').value.trim();

    updateState((s) => {
      s.vehicle.makeModel = document.getElementById('veh-make-model').value.trim() || 'Vehículo';
      s.vehicle.displacement = document.getElementById('veh-displacement').value.trim();
      s.vehicle.ownerEngineCode = document.getElementById('veh-owner-code').value.trim();
      s.vehicle.fuelSystem = document.getElementById('veh-fuel').value.trim();
      s.vehicle.carburetorDetail = document.getElementById('veh-carb-detail').value.trim();
      s.vehicle.ignitionType = document.getElementById('veh-ignition').value.trim();
      s.vehicle.engineConfirmed = confirmed;
      s.vehicle.confirmedEngineCode = document.getElementById('veh-confirmed-code').value.trim();
      s.vehicle.firingOrder = document.getElementById('veh-firing-order').value.trim();
      s.vehicle.targetAdvanceDeg = confirmed && advRaw !== '' ? Math.max(0, Math.min(40, Number(advRaw))) : null;
      s.vehicle.targetAdvanceSide = document.getElementById('veh-target-side').value;
      s.vehicle.targetToleranceDeg = tolRaw !== '' ? Math.max(0.5, Math.min(10, Number(tolRaw))) : 2;
      s.vehicle.targetIdleRpm = confirmed && rpmRaw !== '' ? Math.max(300, Math.min(2500, Math.round(Number(rpmRaw)))) : null;
      s.vehicle.notes = document.getElementById('veh-notes').value.trim();
    });

    closeModal('modal-vehicle');
    wizardApi.render();
    diagnosticsApi.render();
    showToast(confirmed ? 'Perfil del vehículo y especificación guardados' : 'Datos del vehículo actualizados (motor por confirmar)');
  });

  document.getElementById('btn-reset-vehicle').addEventListener('click', () => {
    resetVehicleToDefault();
    populateVehicleModal(getState());
    showToast('Perfil restaurado a Toyota Pickup 1984 inicial');
  });

  // Wire Safety Modal
  document.getElementById('btn-open-safety').addEventListener('click', () => openModal('modal-safety'));
  document.getElementById('btn-ack-safety').addEventListener('click', () => {
    updateState((s) => {
      s.safetyAcknowledged = true;
    });
    closeModal('modal-safety');
  });

  // Show safety notice once on first visit
  if (!initialState.safetyAcknowledged) {
    openModal('modal-safety');
  }

  // Modal Close Buttons & Backdrop Click
  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
  });

  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) {
        closeModal(backdrop.id);
      }
    });
  });

  // PWA Install Prompt (Chrome Android / Desktop)
  let deferredInstallPrompt = null;
  const installBtn = document.getElementById('btn-install-pwa');
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    installBtn.classList.remove('hidden');
  });

  installBtn.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    if (outcome === 'accepted') {
      installBtn.classList.add('hidden');
      showToast('Aplicación instalada en tu dispositivo');
    }
    deferredInstallPrompt = null;
  });

  // Register Offline Service Worker
  if ('serviceWorker' in navigator && (window.isSecureContext || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('Registro de Service Worker omitido:', err);
    });
  }
});
