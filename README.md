# Toyota Timing Assistant — Asistente de puesta a tiempo (PWA)

Aplicación web progresiva (PWA) móvil en HTML5, CSS y JavaScript puro, diseñada como un escáner automotriz interactivo para asistir en la localización visual de marcas de tiempo, el proceso paso a paso con lámpara estroboscópica inductiva y el registro de diagnóstico.

## Vehículo preconfigurado

- **Vehículo:** Toyota Pickup 1984
- **Motor:** 2.4 litros, reportado por el propietario como `2RR` *(código exacto y especificaciones marcados explícitamente como pendientes de confirmar)*
- **Sistema de alimentación:** Carburador Motorcraft *(boca aprox. 5 1/8", configuración exacta por confirmar)*
- **Encendido:** Distribuidor convencional

Todos los datos son editables desde la barra superior y se guardan en `localStorage`. El avance objetivo y el orden de encendido permanecen bloqueados hasta confirmar el motor.

## Módulos principales

1. **Cámara en tiempo real (`index.html` / `js/camera.js`):** acceso WebRTC a la cámara trasera (`getUserMedia`), zoom 1x–4x (deslizador, botones y gesto pinch), congelar imagen (*Freeze Frame*), retícula de precisión, 4 marcadores interactivos (polea, indicador fijo, PMS 0° y marcas de avance) con ajuste táctil y cruceta de precisión para una mano, herramienta de alineación visual, exportación de captura anotada y modo práctica.
2. **Asistente paso a paso (`js/wizard.js`):** 5 pasos guiados con listas de verificación, diagramas SVG técnicos, registro de avance inicial y después del ajuste, y bloqueo de objetivo si el motor aún no se confirma.
3. **Panel de diagnóstico (`js/diagnostics.js`):** diales circulares de avance de encendido y RPM, barra gráfica de desviación (observado vs objetivo), temperatura, estado del ralentí, observaciones, historial persistente y exportación JSON.
4. **Biblioteca técnica (`js/library.js`):** 7 temas ilustrados con esquemas SVG (distribuidor, avance/retraso, PMS y marcas, carburador, ahogador, tornillo de mezcla y tornillo de ralentí), sin inventar valores de fábrica.

## Cómo abrir en iPhone (Safari) y Android (Chrome) con cámara

Los navegadores móviles requieren **HTTPS** para habilitar `navigator.mediaDevices.getUserMedia`:

### Opción 1 — Publicación directa en HTTPS (recomendada para teléfono)
Al no requerir compilación ni servidor backend, puedes subir la carpeta directamente a cualquier alojamiento estático HTTPS gratuito:
- **GitHub Pages**
- **Netlify Drop** (arrastrar y soltar la carpeta)
- **Cloudflare Pages** o **Vercel**

Luego abre la URL `https://...` en **Safari (iPhone)** o **Chrome (Android)**:
- **iPhone:** Compartir → *Agregar a pantalla de inicio* (funciona sin conexión después de la primera carga).
- **Android:** Pulsa el botón de instalación en la barra superior o Menú → *Instalar aplicación*.

### Opción 2 — Pruebas locales con Node.js
```bash
node server.mjs
```
- En la misma computadora abre `http://localhost:8443`.
- Para abrir desde el teléfono en la misma red Wi-Fi con cámara activa, genera `cert.pem` y `key.pem` en esta carpeta (por ejemplo con `mkcert`) y vuelve a ejecutar `node server.mjs` para servir por `https://<tu-IP>:8443`.

## Aviso técnico y de seguridad

- La cámara del teléfono **no mide el avance de encendido por efecto estroboscópico**. Usa siempre una **lámpara de tiempo inductiva** conectada al cable de la bujía #1.
- Nunca acerques manos, ropa, cabello, cables ni herramientas a poleas, bandas o ventiladores con el motor encendido.
