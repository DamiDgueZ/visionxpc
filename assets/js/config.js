export const CONFIG = Object.freeze({
    API_BASE_URL: 'https://ultra-silver-unblessed.ngrok-free.dev',
    WS_BASE_URL: 'wss://ultra-silver-unblessed.ngrok-free.dev',
    DEFAULT_VEHICLE_ID: 1,
    REQUEST_TIMEOUT_MS: 7000,
    WS_RECONNECT_BASE_MS: 2000,
    WS_RECONNECT_MAX_MS: 15000,
    WS_MAX_RECONNECT_ATTEMPTS: 8,

    // Tiempos y umbrales ajustables del motor de gestos y arbitraje
    GESTURE_HOLD_MS: 250,
    LOSS_GRACE_MS: 200,
    DEADZONE_XY: 0.14,
    HYSTERESIS_MARGIN: 0.05,
    PINCH_RATIO_THRESHOLD: 0.34,
    FIST_CURL_THRESHOLD: 0.52,
    OPEN_HAND_CURL_THRESHOLD: 0.25,

    // Códigos de respaldo alineados con el catálogo del vehículo
    FALLBACK_COMMANDS: Object.freeze({
        ATRAS: 1,
        ADELANTE: 2,
        GIRO_IZQUIERDA: 3,
        GIRO_DERECHA: 4,
        ENCENDIDO: 5,
        LUZ: 7,
        SONIDO: 8,
        GARRA_ARRIBA: 9,
        GARRA_ABAJO: 10,
        DERECHA: 11,
        IZQUIERDA: 12,
        DETENER: 13
    }),

    // Correspondencia inicial de gestos propuestos (Mano Izquierda = Desplazamiento, Mano Derecha = Mecánica, Ambos Puños = DETENER)
    GESTURE_TO_KEY: Object.freeze({
        BOTH_FISTS: 'DETENER',
        LEFT_TILT_UP: 'ADELANTE',
        LEFT_TILT_DOWN: 'ATRAS',
        LEFT_TILT_LEFT: 'GIRO_IZQUIERDA',
        LEFT_TILT_RIGHT: 'GIRO_DERECHA',
        RIGHT_TILT_UP: 'GARRA_ARRIBA',
        RIGHT_TILT_DOWN: 'GARRA_ABAJO',
        RIGHT_TILT_LEFT: 'IZQUIERDA',
        RIGHT_TILT_RIGHT: 'DERECHA',
        RIGHT_PINCH: 'SONIDO',
        RIGHT_OPEN_PALM: 'LUZ'
    })
});