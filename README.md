# Visión por Computadora para IoT (`visonxpc`)

Aplicación web independiente de visión por computadora desarrollada con **HTML5**, **CSS3**, **Bootstrap 5**, **JavaScript ES6+ modular** y **MediaPipe Tasks Vision (`HandLandmarker`)** para detectar **21 puntos anatómicos por mano**, interpretar gestos y traducirlos a comandos de vehículos IoT integrados con **API REST (FastAPI)** y **WebSockets (`WSS`)** en **AWS**.

> **Alcance de esta etapa:** Es un laboratorio independiente en la carpeta `visonxpc/` desplegado en entorno seguro/HTTPS (GitHub Pages o Vercel). No modifica la aplicación principal de `CONTROL`, no altera el backend ni la base de datos en AWS/RDS y no conecta el hardware físico.

## Estructura de Carpetas y Archivos

```text
visonxpc/
├── index.html
├── README.md
└── assets/
    ├── favicon.ico
    ├── css/
    │   └── styles.css
    └── js/
        ├── app.js
        ├── api-client.js
        ├── camera.js
        ├── command-controller.js
        ├── config.js
        ├── gesture-engine.js
        ├── hand-tracker.js
        ├── ui.js
        └── ws-client.js
```

## Módulos y Responsabilidades

* **`index.html`:** Interfaz semántica con `<video>` y `<canvas>` superpuesto, indicadores independientes de **Cámara**, **WSS**, **API AWS** y **RDS** (`Sin verificar` si no hay diagnóstico de RDS), controles de cámara/calibración/modo local/armado, botón `DETENER` accesible por teclado, leyenda de gestos, telemetría, consola con hora, *favicon* y créditos al pie.
* **`assets/css/styles.css`:** Diseño adaptable *Mobile First*, relación de aspecto del visor, efecto espejo en el video, alineación del *canvas*, contraste y foco visible en controles interactivos.
* **`assets/js/config.js`:** Centraliza URLs base HTTPS/WSS, ID de vehículo y demo por defecto, *timeouts*, tiempos de estabilidad/pérdida (`220 ms`), ángulos y umbrales geométricos, zona muerta, histéresis, códigos de respaldo y correspondencia de gestos.
* **`assets/js/camera.js`:** Solicita permiso explícito mediante `navigator.mediaDevices.getUserMedia` (solo video, sin audio, sin grabar ni transmitir video), espera metadatos, ajusta el `<canvas>` y libera todas las pistas (`tracks`) al detenerse.
* **`assets/js/hand-tracker.js`:** Inicializa `HandLandmarker` de `@mediapipe/tasks-vision` (versión fijada `0.10.14`) en modo `VIDEO` con `numHands: 2`, procesa fotogramas nuevos con `requestAnimationFrame` y `detectForVideo` usando marcas de tiempo monotónicas, y dibuja los 21 puntos y conexiones cuidando lateralidad y espejo.
* **`assets/js/gesture-engine.js`:** Motor geométrico puro (sin dependencias del DOM ni de red). Calcula ángulos PIP de cada dedo, el vector direccional del índice (`5 -> 8`), la orientación de la palma (`0 -> 9`), zona muerta e histéresis para clasificar los gestos diferenciando mano izquierda y derecha.
* **`assets/js/command-controller.js`:** Controlador de estados (`DESARMADO`, `LOCAL`, `ARMADO`, `ENVIANDO`, `ERROR`) sin dependencia del DOM. Aplica confirmación de `220 ms`, tolerancia de pérdida/ambigüedad de `220 ms` hacia `DETENER`, prioridad inmediata de palma abierta o botón `DETENER`, un solo movimiento activo y bloqueo de respuestas tardías.
* **`assets/js/api-client.js`:** Cliente REST con `fetch` y `async/await`, *timeout* con `AbortController`, validación de JSON y respuestas HTTP, cabeceras de autenticación/túnel sin publicar secretos y consulta/envío alineados con el backend.
* **`assets/js/ws-client.js`:** Cliente WebSocket (`wss://`) con manejo de `open`, `message`, `error` y `close`, reconexión con espera exponencial acotada y filtro por vehículo.
* **`assets/js/ui.js`:** Actualización segura del DOM mediante `textContent`, formateo de horas y consola de eventos con desplazamiento automático.
* **`assets/js/app.js`:** Orquestador principal que conecta cámara, detector, motor de gestos, controlador de comandos, REST, WSS y UI, iniciando siempre en `DESARMADO` y `Modo Local`.

## Dependencias, Versiones y Configuración

* **Frontend:** HTML5, CSS3, Bootstrap `5.3.0`, Font Awesome `6.4.0`, JavaScript ES6+ (`type="module"`) sin frameworks adicionales.
* **Visión por Computadora:** `@mediapipe/tasks-vision` (`0.10.14` vía ESM/WASM) y modelo oficial `hand_landmarker.task` (`float16/1`).
* **Backend / Conectividad configurada:** API HTTPS y WebSocket WSS en `ultra-silver-unblessed.ngrok-free.dev` (con soporte de token en `localStorage` bajo `iot_token` cuando aplica).

### Ejecución local

1. Abre la carpeta `visonxpc` en **Visual Studio Code**.
2. Levanta un servidor local seguro (por ejemplo **Live Server** en `localhost` o `127.0.0.1`) y concede permiso a la cámara web en el navegador.
3. Comprueba los gestos en **Modo Local** (`DESARMADO` inicial) antes de habilitar el envío remoto.

### Publicación en GitHub Pages / Vercel

* Publica como sitio estático sobre **HTTPS** (sin paso de *build* obligatorio), verificando que el origen del sitio esté autorizado en CORS del backend al realizar pruebas remotas desde la URL publicada.

## Correspondencia de Gestos y Umbrales Ajustables

Los valores iniciales se definen en `assets/js/config.js`:

* **Mano Izquierda — Desplazamiento y Demo:**
  * Solo índice apuntando arriba / abajo → `ADELANTE` / `ATRAS`
  * Solo índice apuntando izquierda / derecha → `GIRO_IZQUIERDA` / `GIRO_DERECHA`
  * Rock / cuernitos (índice + meñique extendidos; medio y anular doblados) → `DEMO`
* **Mano Derecha — Mecánica, Rotación y Luz:**
  * Solo índice apuntando arriba / abajo → `GARRA_ARRIBA` / `GARRA_ABAJO`
  * Solo índice apuntando izquierda / derecha → `IZQUIERDA` / `DERECHA`
  * Rock / cuernitos (índice + meñique extendidos; medio y anular doblados) → `LUZ`
* **Señal Auxiliar (Cualquier Mano):**
  * 2 dedos levantados (índice + medio extendidos; anular y meñique doblados) → `SONIDO`
* **Seguridad, Reposo y Detención:**
  * Palma abierta (4 dedos largos extendidos) o botón `DETENER` → `DETENER` inmediato
  * Puño cerrado (4 dedos largos doblados) → `NEUTRAL` (reposo; envía `DETENER` si había un movimiento previo)
  * Pérdida de seguimiento o ambigüedad ≥ `220 ms` → `DETENER`
  * Estabilidad requerida para confirmar gesto → `220 ms`
  * Ángulo de dedo extendido (`FINGER_EXTENDED_ANGLE: 135°`), ángulo de dedo flexionado (`FINGER_FLEXED_ANGLE: 128°`), zona muerta direccional (`DEADZONE_XY: 0.20`) e histéresis (`HYSTERESIS_MARGIN: 0.06`).

## Seguridad y Buenas Prácticas

* No se almacenan ni publican claves AWS/RDS, contraseñas ni tokens privilegiados en el repositorio.
* No se graba ni envía video a la nube; el procesamiento visual ocurre íntegramente en el navegador.
* Los datos remotos se insertan con `textContent` para prevenir inyección HTML.
* Si ocurre desconexión WSS, error HTTP, cierre de cámara o pestaña oculta estando armado, el sistema desarma y exige rearme manual.
* El indicador `WSS` refleja la conexión del navegador al servidor y no certifica por sí solo que el microcontrolador físico esté en línea.

## Guía de Integración Futura con `CONTROL`

1. Reutilizar `gesture-engine.js` y `command-controller.js` sin acoplarlos al DOM de `visonxpc`.
2. Conectar la salida de comandos del controlador al cliente REST/WSS ya existente en `CONTROL` (`POST /vehiculos/{id}/mover`, `POST /vehiculos/{id}/ejecutar-demo` y `wss://.../ws/vehiculos/{id}`) usando el catálogo activo del vehículo.
3. Implementar un selector exclusivo de fuente de control (**Joystick** vs. **Visión por Computadora**) que dispare `DETENER` y limpie estados al cambiar de fuente.

## Créditos

**Ingeniería en Sistemas Computacionales | TecNM Campus Pachuca**  
Desarrollado por **Damaris Domínguez Zapata** · 2026