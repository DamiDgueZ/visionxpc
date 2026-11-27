import { CONFIG } from './config.js';

function dist2D(a, b) {
    const dx = (a.x - b.x);
    const dy = (a.y - b.y);
    return Math.hypot(dx, dy);
}

function angleBetween(a, b, c) {
    const v1x = a.x - b.x;
    const v1y = a.y - b.y;
    const v2x = c.x - b.x;
    const v2y = c.y - b.y;
    const mag1 = Math.hypot(v1x, v1y);
    const mag2 = Math.hypot(v2x, v2y);
    if (mag1 === 0 || mag2 === 0) return 180;
    const cosTheta = Math.min(1, Math.max(-1, (v1x * v2x + v1y * v2y) / (mag1 * mag2)));
    return (Math.acos(cosTheta) * 180) / Math.PI;
}

/**
 * Extrae métricas geométricas normalizadas de una mano (21 landmarks).
 * Puntos clave: 0 muñeca, 4 punta pulgar, 5/6/8 índice, 9/10/12 medio, 13/14/16 anular, 17/18/20 meñique.
 */
export function extractHandMetrics(landmarks) {
    if (!Array.isArray(landmarks) || landmarks.length < 21) {
        return null;
    }

    const wrist = landmarks[0];
    const middleMcp = landmarks[9];
    const palmLength = Math.max(dist2D(wrist, middleMcp), 1e-4);

    // Vector normalizado 0 -> 9 (en coordenadas de cámara)
    const vx = (middleMcp.x - wrist.x) / palmLength;
    const vy = (middleMcp.y - wrist.y) / palmLength;

    // Ángulos PIP de los 4 dedos largos (180° = extendido, < 95° = flexionado)
    const indexAngle = angleBetween(landmarks[5], landmarks[6], landmarks[8]);
    const middleAngle = angleBetween(landmarks[9], landmarks[10], landmarks[12]);
    const ringAngle = angleBetween(landmarks[13], landmarks[14], landmarks[16]);
    const pinkyAngle = angleBetween(landmarks[17], landmarks[18], landmarks[20]);

    const fingersFlexed = [indexAngle, middleAngle, ringAngle, pinkyAngle].filter(a => a < 105).length;
    const fingersExtended = [indexAngle, middleAngle, ringAngle, pinkyAngle].filter(a => a > 148).length;

    // Distancia pulgar (4) - índice (8) normalizada por longitud de palma (0-9)
    const pinchRatio = dist2D(landmarks[4], landmarks[8]) / palmLength;

    // Índice de cierre promedio (0 = abierta, 1 = puño cerrado)
    const avgAngle = (indexAngle + middleAngle + ringAngle + pinkyAngle) / 4;
    const curlScore = Math.min(1, Math.max(0, (175 - avgAngle) / 115));

    return {
        palmLength,
        vx,
        vy,
        indexAngle,
        middleAngle,
        ringAngle,
        pinkyAngle,
        fingersFlexed,
        fingersExtended,
        pinchRatio,
        curlScore
    };
}

export function createNeutralCalibration() {
    return {
        Left: { vx: 0, vy: -1 },
        Right: { vx: 0, vy: -1 }
    };
}

export function calibrateFromHands(hands, currentCalibration = createNeutralCalibration()) {
    const next = {
        Left: { ...currentCalibration.Left },
        Right: { ...currentCalibration.Right }
    };
    for (const h of hands) {
        const metrics = extractHandMetrics(h.landmarks);
        if (!metrics) continue;
        if (h.hand === 'Left' || h.hand === 'Right') {
            next[h.hand] = { vx: metrics.vx, vy: metrics.vy };
        }
    }
    return next;
}

/**
 * Función pura del motor de gestos.
 * Recibe manos detectadas, calibración, umbral/configuración y gesto previo (para histéresis).
 */
export function evaluateGestures({
    hands = [],
    calibration = createNeutralCalibration(),
    config = CONFIG,
    previousGesture = 'NEUTRAL'
}) {
    if (!Array.isArray(hands) || hands.length === 0) {
        return {
            gesture: 'NO_HANDS',
            commandKey: null,
            ambiguous: false,
            heuristicScore: 0,
            details: { left: null, right: null }
        };
    }

    const leftHands = hands.filter(h => h.hand === 'Left');
    const rightHands = hands.filter(h => h.hand === 'Right');

    // Si hay manos sin lateralidad clara o duplicadas de la misma mano -> ambigüedad
    if (leftHands.length > 1 || rightHands.length > 1 || hands.some(h => h.hand !== 'Left' && h.hand !== 'Right')) {
        return {
            gesture: 'AMBIGUOUS',
            commandKey: 'DETENER',
            ambiguous: true,
            heuristicScore: 0,
            details: { left: null, right: null }
        };
    }

    const leftMetrics = leftHands[0] ? extractHandMetrics(leftHands[0].landmarks) : null;
    const rightMetrics = rightHands[0] ? extractHandMetrics(rightHands[0].landmarks) : null;

    const isLeftFist = Boolean(leftMetrics && leftMetrics.fingersFlexed >= 4 && leftMetrics.curlScore >= config.FIST_CURL_THRESHOLD);
    const isRightFist = Boolean(rightMetrics && rightMetrics.fingersFlexed >= 4 && rightMetrics.curlScore >= config.FIST_CURL_THRESHOLD);

    // Regla de seguridad prioritaria: ambos puños -> DETENER inmediato
    if (isLeftFist && isRightFist) {
        return {
            gesture: 'BOTH_FISTS',
            commandKey: 'DETENER',
            ambiguous: false,
            heuristicScore: Number(((leftMetrics.curlScore + rightMetrics.curlScore) / 2).toFixed(2)),
            details: { left: leftMetrics, right: rightMetrics }
        };
    }

    const leftCandidate = leftMetrics
        ? classifyLeftHand(leftMetrics, calibration.Left, config, previousGesture)
        : { gesture: 'NEUTRAL', score: 0, ambiguous: false };

    const rightCandidate = rightMetrics
        ? classifyRightHand(rightMetrics, calibration.Right, config, previousGesture)
        : { gesture: 'NEUTRAL', score: 0, ambiguous: false };

    if (leftCandidate.ambiguous || rightCandidate.ambiguous) {
        return {
            gesture: 'AMBIGUOUS',
            commandKey: 'DETENER',
            ambiguous: true,
            heuristicScore: 0,
            details: { left: leftMetrics, right: rightMetrics }
        };
    }

    const leftActive = leftCandidate.gesture !== 'NEUTRAL';
    const rightActive = rightCandidate.gesture !== 'NEUTRAL';

    // Conflicto simultáneo entre ambas manos activas -> ambigüedad / STOP seguro
    if (leftActive && rightActive) {
        return {
            gesture: 'CONFLICT_BOTH_ACTIVE',
            commandKey: 'DETENER',
            ambiguous: true,
            heuristicScore: 0,
            details: { left: leftMetrics, right: rightMetrics }
        };
    }

    const chosen = leftActive ? leftCandidate : (rightActive ? rightCandidate : { gesture: 'NEUTRAL', score: 1 });
    const commandKey = config.GESTURE_TO_KEY[chosen.gesture] || null;

    return {
        gesture: chosen.gesture,
        commandKey,
        ambiguous: false,
        heuristicScore: Number((chosen.score || 0).toFixed(2)),
        details: { left: leftMetrics, right: rightMetrics }
    };
}

function classifyLeftHand(metrics, ref, config, previousGesture) {
    // Si la mano izquierda está en puño cerrado sola, se mantiene neutral para no disparar inclinación accidental
    if (metrics.fingersFlexed >= 4 && metrics.curlScore >= config.FIST_CURL_THRESHOLD) {
        return { gesture: 'NEUTRAL', score: 0.9, ambiguous: false };
    }

    // En vista espejo: mover/inclinar hacia la izquierda física del usuario aumenta vx en cámara
    const deltaX = -(metrics.vx - ref.vx);
    const deltaY = (metrics.vy - ref.vy);

    const enterThreshold = config.DEADZONE_XY;
    const exitThreshold = Math.max(0.05, config.DEADZONE_XY - config.HYSTERESIS_MARGIN);

    const absX = Math.abs(deltaX);
    const absY = Math.abs(deltaY);

    const wasLeftTilt = previousGesture.startsWith('LEFT_TILT_');
    const threshold = wasLeftTilt ? exitThreshold : enterThreshold;

    if (absX < threshold && absY < threshold) {
        return { gesture: 'NEUTRAL', score: 1, ambiguous: false };
    }

    // Zona diagonal ambigua
    if (Math.abs(absX - absY) < 0.04 && absX > enterThreshold && absY > enterThreshold) {
        return { gesture: 'AMBIGUOUS', score: 0, ambiguous: true };
    }

    if (absY >= absX) {
        const gesture = deltaY < 0 ? 'LEFT_TILT_UP' : 'LEFT_TILT_DOWN';
        return { gesture, score: Math.min(1, absY / 0.45), ambiguous: false };
    }

    const gesture = deltaX < 0 ? 'LEFT_TILT_LEFT' : 'LEFT_TILT_RIGHT';
    return { gesture, score: Math.min(1, absX / 0.45), ambiguous: false };
}

function classifyRightHand(metrics, ref, config, previousGesture) {
    if (metrics.fingersFlexed >= 4 && metrics.curlScore >= config.FIST_CURL_THRESHOLD) {
        return { gesture: 'NEUTRAL', score: 0.9, ambiguous: false };
    }

    // Pinza pulgar-índice -> Claxon / Sonido
    const pinchThreshold = previousGesture === 'RIGHT_PINCH'
        ? config.PINCH_RATIO_THRESHOLD + config.HYSTERESIS_MARGIN
        : config.PINCH_RATIO_THRESHOLD;

    if (metrics.pinchRatio <= pinchThreshold && metrics.middleAngle > 130) {
        return {
            gesture: 'RIGHT_PINCH',
            score: Math.min(1, (pinchThreshold - metrics.pinchRatio + 0.15) / 0.25),
            ambiguous: false
        };
    }

    const deltaX = -(metrics.vx - ref.vx);
    const deltaY = (metrics.vy - ref.vy);
    const absX = Math.abs(deltaX);
    const absY = Math.abs(deltaY);

    const enterThreshold = config.DEADZONE_XY;
    const exitThreshold = Math.max(0.05, config.DEADZONE_XY - config.HYSTERESIS_MARGIN);
    const wasRightTilt = previousGesture.startsWith('RIGHT_TILT_');
    const threshold = wasRightTilt ? exitThreshold : enterThreshold;

    if (absX < threshold && absY < threshold) {
        // Palma abierta centrada con 4 dedos bien extendidos -> Luces
        if (metrics.fingersExtended === 4 && metrics.curlScore <= config.OPEN_HAND_CURL_THRESHOLD) {
            return { gesture: 'RIGHT_OPEN_PALM', score: 0.85, ambiguous: false };
        }
        return { gesture: 'NEUTRAL', score: 1, ambiguous: false };
    }

    if (Math.abs(absX - absY) < 0.04 && absX > enterThreshold && absY > enterThreshold) {
        return { gesture: 'AMBIGUOUS', score: 0, ambiguous: true };
    }

    if (absY >= absX) {
        const gesture = deltaY < 0 ? 'RIGHT_TILT_UP' : 'RIGHT_TILT_DOWN';
        return { gesture, score: Math.min(1, absY / 0.45), ambiguous: false };
    }

    const gesture = deltaX < 0 ? 'RIGHT_TILT_LEFT' : 'RIGHT_TILT_RIGHT';
    return { gesture, score: Math.min(1, absX / 0.45), ambiguous: false };
}