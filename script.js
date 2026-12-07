/* ===== SETTINGS (saved in the browser) ===== */
/* ===== SETTINGS (saved in the browser) ===== */
const settings = {
    volume: 0.7,
    music: true,
    sfx: true,
    fx: true,
    difficulty: "normal",
    unlocked: 1,
    level1Completed: false,
    coach: true,
    seenHow: false,
    assist: true,
    details: true
};

let ALL_BARGES = null;

try {
    Object.assign(
        settings,
        JSON.parse(localStorage.getItem("g1040v3") || "{}")
    );
} catch (e) {}

// Level 2 unlocks only after completing Level 1.
settings.level1Completed = settings.level1Completed === true;
settings.unlocked = settings.level1Completed ? 2 : 1;

const saveSettings = () => {
    try {
        localStorage.setItem("g1040v3", JSON.stringify(settings));
    } catch (e) {}
};
/* ========================================= 1. DOM ELEMENTS
========================================= */

const $ = (id) => document.getElementById(id);

const canvas = $("gameCanvas");

if (!canvas) { throw new Error("Canvas element #gameCanvas was not found."); }

const ctx = canvas.getContext("2d");

if (!ctx) { throw new Error("Unable to initialize the Canvas 2D context."); }

const startOverlay = $("startOverlay"); const pauseOverlay =
$("pauseOverlay");

const startBtn = $("startBtn"); const pauseBtn = $("pauseBtn"); const
resumeBtn = $("resumeBtn"); const restartBtn = $("restartBtn"); const
soundBtn = $("soundBtn");

/* ========================================= 2. CANVAS CONFIGURATION
========================================= */

const GAME_WIDTH = 1000; const GAME_HEIGHT = 560;

const DPR = Math.min(window.devicePixelRatio || 1, 2.5);
canvas.width = Math.round(GAME_WIDTH * DPR); canvas.height = Math.round(GAME_HEIGHT * DPR);
const isCompact = () => canvas.clientWidth > 0 && canvas.clientWidth < 700;

ctx.lineCap = "round"; ctx.lineJoin = "round";

/* ========================================= 3. GAME STATE
========================================= */

const game = { state: "ready", level: 1, score: 0, elapsedTime: 0, deltaTime: 0,
lastFrame: 0, fps: 0, frameCount: 0, fpsTimer: 0, soundEnabled: true,

    // Commit 12: Mechanical brake.
    brakeEngaged: false,

    // Commit 13: Mechanical power control.
    powerLevel: 2,

    // Commit 14: Mechanical clutch and torque transmission.
    clutchEngaged: true,
    clutchEngagement: 1,

    // Commit 15: Flywheel state (initialized before the first render).
    flywheelSpeed: 0,
    flywheelEnergy: 0,

    // Final systems: anchor load, cargo handling, weather and mission state.
    anchorLoad: 0,
    chainTension: 0,
    weatherSeverity: 0.35,
    hauling: false,
    haulProgress: 0,
    selectedBargeIndex: 0,
    bargesDelivered: 0,
    missionBonus: 0,
    overload: false,
    bestTension: 0,

    // Commit 17: Mechanical wear and maintenance.
    machineCondition: 100,
    maintenanceCount: 0,
    maintenanceFlash: 0,
    maintenanceMessage: "MACHINE OPTIMAL",

    // Commit 18: Emergency safety interlock.
    emergencyActive: false,
    safetyLock: false,
    emergencyReason: "",
    emergencyCount: 0,
    safetyFlash: 0

};

/* ========================================= 4. GAME CONFIGURATION
========================================= */

const CONFIG = { duration: 150, targetBarges: 3,

    backgroundColor: "#142b3a",
    waterColor: "#24516a",
    goldColor: "#d6a84f",

    waveSpeed: 12,
    gearSpeed: 0.25,
    capstanSpeed: 0.85,

    // Commit 09: Anchor chain.
    chainSpeed: 32,
    chainLinkSpacing: 13,
    chainLinkSize: 5,

    // Commit 10: Cargo barges.
    bargeBobStrength: 3.2,
    bargeCurrentSpeed: 0.22,
    bargeWakeOpacity: 0.12,

    // Commit 11: Mechanical ratchet.
    ratchetSpeed: 0.55,
    ratchetTeeth: 16,
    ratchetRadius: 25,
    ratchetLockSpeed: 3.5,

    // Commit 12: Mechanical brake.
    brakeSlowFactor: 0.08,
    brakeLeverSpeed: 5,
    brakeShoePressure: 1,

    // Commit 13: Mechanical power control.
    powerLevels: [
        { name: "STOP", multiplier: 0 },
        { name: "LOW", multiplier: 0.35 },
        { name: "MEDIUM", multiplier: 0.70 },
        { name: "HIGH", multiplier: 1.25 }
    ],

    controlLeverSpeed: 6,

    // Commit 14: Smooth clutch engagement response.
    clutchResponseSpeed: 3.5,

    // Commit 15: Flywheel energy storage.
    flywheelAcceleration: 0.85,
    flywheelCoastRate: 0.10,
    flywheelBrakeRate: 1.15,
    flywheelAssist: 0.42,
    flywheelMaxSpeed: 1,

    // Final systems: anchor load and safe operating envelope.
    anchorBaseLoad: 28,
    anchorCargoLoad: 7,
    anchorWeatherLoad: 10,
    anchorDriveLoad: 7,
    overloadLimit: 96,
    overloadRecovery: 78,

    // Final systems: cargo hauling and mission.
    haulRate: 0.30,
    haulRequiredPower: 1,
    bargeDeliveryScore: 100,
    missionTimeBonus: 2,
    weatherCycleSpeed: 0.105,

    // Commit 17: Wear and maintenance tuning.
    wearBaseRate: 0.018,
    wearPowerRate: 0.045,
    wearLoadRate: 0.035,
    wearWeatherRate: 0.018,
    wearHaulingRate: 0.055,
    maintenanceRecovery: 42,
    maintenanceMinimumCondition: 65,
    wornTorquePenalty: 0.42

};


/* =========================================
   CAMPAIGN LEVEL PROFILES
========================================= */
const LEVEL_PROFILES = {
    1: { duration: 150, targetBarges: 2, weatherCycleSpeed: 0.08, haulRate: 0.34, overloadLimit: 98, overloadRecovery: 80, weatherBase: 0.2, requiredPower: 1 },
    2: { duration: 170, targetBarges: 3, weatherCycleSpeed: 0.12, haulRate: 0.28, overloadLimit: 94, overloadRecovery: 76, weatherBase: 0.42, requiredPower: 2 }
};
function layoutBarges(n) {
    try {
        if (!ALL_BARGES) {
            ALL_BARGES = barges.slice(); ALL_BARGES.forEach((b) => { b.ox = b.x; });
            ALL_BARGES.push(Object.assign({}, barges[1], { id: 4, name: "SOUTH CARGO", phase: 1.3, movePhase: 2.6, drift: 0.44, delivered: false }));
        }
        const xs = { 2: [270, 730], 4: [135, 380, 620, 840] }[n] || ALL_BARGES.slice(0, 3).map((b) => b.ox);
        barges.length = 0;
        ALL_BARGES.slice(0, n).forEach((b, i) => { b.x = xs[i]; b.delivered = false; barges.push(b); });
    } catch (e) {}
}

function applyLevelSettings() {
    const profile = LEVEL_PROFILES[game.level] || LEVEL_PROFILES[1];
    Object.assign(CONFIG, profile);
    layoutBarges(profile.targetBarges);
    CONFIG.duration = Math.round(profile.duration * ({ easy: 1.3, normal: 1, hard: 0.8 }[settings.difficulty] || 1));
    game.weatherSeverity = profile.weatherBase;
}

/* ========================================= 5. HARBOR ENVIRONMENT
========================================= */

const harbor = { waterOffset: 0, gearAngle: 0, lightAngle: 0,
capstanAngle: 0, gearTrainAngle: 0,

    // Commit 09: Anchor chain.
    chainOffset: 0,
    chainSway: 0,

    // Commit 10: Water current.
    currentOffset: 0,

    // Commit 11: Ratchet.
    ratchetAngle: 0,
    pawlAngle: 0,
    ratchetLock: 1,
    ratchetDirection: 1,
    ratchetPulse: 0,

    // Commit 12: Brake.
    brakeLeverAngle: 0,
    brakePressure: 0,
    brakePulse: 0,

    // Commit 13: Throttle lever.
    controlLeverAngle: 0,

    // Commit 15: Flywheel rotation.
    flywheelAngle: 0,

    // Final systems: visual load and weather motion.
    tensionPulse: 0,
    windOffset: 0,

    waveSpeed: 12,
    gearSpeed: 0.25

};

/* ========================================= 6. CARGO BARGE DATA
========================================= */

const barges = [ { id: 1, name: "NORTH CARGO", x: 185, baseY: 382,
width: 176, height: 54, phase: 0.2, drift: 0.55,
        cargoUnits: 3, delivered: false,

        moveRange: 13,
        moveSpeed: 0.42,
        movePhase: 0.5,
        currentFactor: 1.0,

        cargo: [
            { x: 24, y: -37, w: 34, h: 30, color: "#9b6840" },
            { x: 63, y: -43, w: 39, h: 36, color: "#b27a45" },
            { x: 108, y: -34, w: 36, h: 27, color: "#806044" }
        ]
    },
    {
        id: 2,
        name: "CENTRAL FREIGHT",
        x: 475,
        baseY: 452,
        width: 190,
        height: 57,
        phase: 2.1,
        drift: 0.38,
        cargoUnits: 4,
        delivered: false,

        moveRange: 10,
        moveSpeed: 0.32,
        movePhase: 2.2,
        currentFactor: 0.75,

        cargo: [
            { x: 27, y: -39, w: 38, h: 32, color: "#8b5c3b" },
            { x: 70, y: -47, w: 42, h: 40, color: "#bd8950" },
            { x: 117, y: -36, w: 42, h: 29, color: "#93643e" }
        ]
    },
    {
        id: 3,
        name: "EASTERN SUPPLY",
        x: 735,
        baseY: 390,
        width: 174,
        height: 53,
        phase: 4.0,
        drift: 0.48,
        cargoUnits: 3,
        delivered: false,

        moveRange: 15,
        moveSpeed: 0.38,
        movePhase: 4.1,
        currentFactor: 1.1,

        cargo: [
            { x: 23, y: -36, w: 36, h: 29, color: "#a36d3e" },
            { x: 64, y: -44, w: 39, h: 37, color: "#79543a" },
            { x: 108, y: -35, w: 38, h: 28, color: "#c08b50" }
        ]
    }

];

/* ========================================= 7. HELPER FUNCTIONS
========================================= */

function clamp(value, min, max) { return Math.max(min, Math.min(max,
value)); }

function formatTime(seconds) { const remaining = Math.max( 0,
Math.ceil(CONFIG.duration - seconds) );

    const minutes = Math.floor(remaining / 60);
    const secs = remaining % 60;

    return `${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;

}

function drawText(text, x, y, size, color, align = "left") { ctx.save();

    ctx.font = `600 ${size}px Rajdhani, sans-serif`;
    ctx.fillStyle = color;
    ctx.textAlign = align;

    ctx.fillText(text, x, y);

    ctx.restore();

}

/* ========================================= 8. COMMIT 13 - POWER
CONTROL HELPERS ========================================= */

function getPowerSettings() { return CONFIG.powerLevels[
clamp(game.powerLevel, 0, CONFIG.powerLevels.length - 1) ]; }

function setPowerLevel(level) { if ( game.state !== "running" &&
game.state !== "paused" ) { return; }
    if (game.safetyLock && level > 0) {
        game.maintenanceMessage = "SAFETY LOCK - RESET WITH R";
        updateHUD();
        return;
    }

    const previousLevel = game.powerLevel;

    game.powerLevel = clamp(
        level,
        0,
        CONFIG.powerLevels.length - 1
    );

    if (previousLevel !== game.powerLevel) {
        console.log(
            "Mechanical power:",
            getPowerSettings().name
        );
    }

    updateHUD();

}

function increasePower() { setPowerLevel(game.powerLevel + 1); }

function decreasePower() { setPowerLevel(game.powerLevel - 1); }

/* ========================================= 8A. COMMIT 14 - MECHANICAL
CLUTCH CONTROL ========================================= */

function getClutchMultiplier() { return clamp(game.clutchEngagement, 0,
1); }

function toggleMechanicalClutch() { if (game.state !== "running" &&
game.state !== "paused") return;
    if (game.safetyLock && !game.clutchEngaged) return;

    game.clutchEngaged = !game.clutchEngaged;

    console.log(
        game.clutchEngaged
            ? "Mechanical clutch: ENGAGING"
            : "Mechanical clutch: DISENGAGING"
    );

    updateHUD();

}

function updateMechanicalClutch(deltaTime) { const target =
game.clutchEngaged ? 1 : 0; const smoothing = Math.min( 1,
CONFIG.clutchResponseSpeed * deltaTime );

    game.clutchEngagement +=
        (target - game.clutchEngagement) * smoothing;

    game.clutchEngagement = clamp(
        game.clutchEngagement,
        0,
        1
    );

}

function getMechanicalMultiplier() { const powerMultiplier =
getPowerSettings().multiplier;

    const brakeMultiplier = game.brakeEngaged
        ? CONFIG.brakeSlowFactor
        : 1;

    const clutchMultiplier = getClutchMultiplier();

    // Stored rotational energy supplies limited torque as input power falls.
    const flywheelAssist = game.flywheelSpeed * CONFIG.flywheelAssist;
    const transmittedPower = Math.max(powerMultiplier, flywheelAssist);
    const loadPenalty = 1 - clamp(game.chainTension / 190, 0, 0.42);

    return transmittedPower * brakeMultiplier * clutchMultiplier * loadPenalty * getWearMultiplier();

}

/* =========================================
   8B. COMMIT 15 - FLYWHEEL ENERGY & MOMENTUM
========================================= */

function updateFlywheel(deltaTime) {
    const requestedPower = getPowerSettings().multiplier;
    const targetSpeed = clamp(requestedPower / 1.25, 0, CONFIG.flywheelMaxSpeed);

    if (targetSpeed > game.flywheelSpeed) {
        game.flywheelSpeed = Math.min(
            targetSpeed,
            game.flywheelSpeed + CONFIG.flywheelAcceleration * deltaTime
        );
    } else {
        const coastRate = game.brakeEngaged
            ? CONFIG.flywheelBrakeRate
            : CONFIG.flywheelCoastRate;

        game.flywheelSpeed = Math.max(
            targetSpeed,
            game.flywheelSpeed - coastRate * deltaTime
        );
    }

    game.flywheelSpeed = clamp(game.flywheelSpeed, 0, CONFIG.flywheelMaxSpeed);
    game.flywheelEnergy = Math.round(game.flywheelSpeed * game.flywheelSpeed * 100);
    harbor.flywheelAngle += (1.2 + game.flywheelSpeed * 5.5) * deltaTime;
    harbor.flywheelAngle %= Math.PI * 2;
}

function drawFlywheel() {
    const x = 845;
    const y = 365;
    const radius = 39;
    const speed = game.flywheelSpeed;

    ctx.save();
    ctx.fillStyle = "rgba(5, 12, 17, 0.34)";
    ctx.beginPath();
    ctx.ellipse(x + 3, y + 34, 52, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    const mount = ctx.createLinearGradient(x, y + 23, x, y + 39);
    mount.addColorStop(0, "#d4b477");
    mount.addColorStop(1, "#443326");
    ctx.fillStyle = mount;
    ctx.fillRect(x - 43, y + 22, 86, 14);
    ctx.strokeStyle = "#e0c184";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x - 43, y + 22, 86, 14);

    ctx.translate(x, y);
    ctx.rotate(harbor.flywheelAngle);

    const rim = ctx.createRadialGradient(-10, -12, 5, 0, 0, radius);
    rim.addColorStop(0, "#e8ce91");
    rim.addColorStop(0.48, "#a77c43");
    rim.addColorStop(0.82, "#4a3a2d");
    rim.addColorStop(1, "#d0ad69");
    ctx.fillStyle = rim;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#e8cb8c";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.strokeStyle = "#d2b477";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    for (let i = 0; i < 6; i++) {
        const angle = i * Math.PI / 3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * 10, Math.sin(angle) * 10);
        ctx.lineTo(Math.cos(angle) * 30, Math.sin(angle) * 30);
        ctx.stroke();
    }

    const hub = ctx.createRadialGradient(-4, -4, 1, 0, 0, 13);
    hub.addColorStop(0, "#f5dfa8");
    hub.addColorStop(0.55, "#b88b4c");
    hub.addColorStop(1, "#43352a");
    ctx.fillStyle = hub;
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#f0d18b";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "rgba(17, 28, 34, 0.92)";
    ctx.fillRect(x - 52, y + 47, 104, 34);
    ctx.strokeStyle = "#b99355";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x - 52, y + 47, 104, 34);
    ctx.textAlign = "center";
    ctx.font = "700 9px Rajdhani, sans-serif";
    ctx.fillStyle = "#e8c989";
    ctx.fillText("FLYWHEEL ENERGY", x, y + 59);
    ctx.font = "700 11px Rajdhani, sans-serif";
    ctx.fillStyle = speed > 0.55 ? "#8fd0a0" : "#e5c17b";
    ctx.fillText(`${game.flywheelEnergy}%  •  ${Math.round(speed * 100)}% SPEED`, x, y + 73);

    ctx.fillStyle = "#26383d";
    ctx.fillRect(x - 43, y + 86, 86, 4);
    ctx.fillStyle = speed > 0.55 ? "#78b98a" : "#d6a84f";
    ctx.fillRect(x - 43, y + 86, 86 * speed, 4);
}

/* =========================================
   FINAL SYSTEMS 16–20 - INTEGRATED GAMEPLAY
========================================= */

function getActiveBarge() {
    return barges[game.selectedBargeIndex] || null;
}

function updateAnchorLoad(deltaTime) {
    const activeBarge = getActiveBarge();
    const cargoLoad = activeBarge && !activeBarge.delivered
        ? activeBarge.cargoUnits * CONFIG.anchorCargoLoad
        : 0;
    const powerLoad = getPowerSettings().multiplier * CONFIG.anchorDriveLoad;
    const weatherLoad = game.weatherSeverity * CONFIG.anchorWeatherLoad;
    const haulingLoad = game.hauling ? 9 : 0;

    const targetLoad = activeBarge && !activeBarge.delivered
        ? CONFIG.anchorBaseLoad + cargoLoad + powerLoad + weatherLoad + haulingLoad
        : 0;

    game.anchorLoad += (targetLoad - game.anchorLoad) * Math.min(1, 2.2 * deltaTime);
    game.chainTension = clamp(game.anchorLoad, 0, 100);
    game.bestTension = Math.max(game.bestTension, game.chainTension);
    game.overload = game.chainTension >= CONFIG.overloadLimit;

    if (game.overload && game.hauling) {
        game.hauling = false;
    }

    harbor.tensionPulse += deltaTime * (1 + game.chainTension / 35);
}

function updateWeather(deltaTime) {
    const cycle = 0.5 + 0.5 * Math.sin(game.elapsedTime * CONFIG.weatherCycleSpeed);
    const gust = 0.5 + 0.5 * Math.sin(game.elapsedTime * 0.31 + 1.4);
    const base = LEVEL_PROFILES[game.level].weatherBase;
    game.weatherSeverity = clamp(base + cycle * 0.22 + gust * 0.16, 0.12, 0.96);
    harbor.windOffset += (0.35 + game.weatherSeverity) * deltaTime;
}

/* =========================================
   COMMIT 17 - MECHANICAL WEAR & MAINTENANCE
========================================= */

function updateMechanicalWear(deltaTime) {
    if (game.state !== "running") return;

    const powerStress = getPowerSettings().multiplier;
    const loadStress = clamp(game.chainTension / 100, 0, 1);
    const weatherStress = clamp(game.weatherSeverity, 0, 1);
    const haulingStress = game.hauling ? 1 : 0;

    const wearRate = CONFIG.wearBaseRate
        + powerStress * CONFIG.wearPowerRate
        + loadStress * CONFIG.wearLoadRate
        + weatherStress * CONFIG.wearWeatherRate
        + haulingStress * CONFIG.wearHaulingRate;

    // A fully stopped, braked and disengaged machine does not accumulate wear.
    const safelyStopped = game.powerLevel === 0 && game.brakeEngaged && !game.clutchEngaged;
    if (!safelyStopped) {
        game.machineCondition = clamp(
            game.machineCondition - wearRate * deltaTime,
            0,
            100
        );
    }

    game.maintenanceFlash = Math.max(0, game.maintenanceFlash - deltaTime);

    if (game.machineCondition <= 0) {
        game.hauling = false;
        game.brakeEngaged = true;
        game.powerLevel = 0;
        game.maintenanceMessage = "MACHINE FAILURE - SERVICE REQUIRED";
    } else if (game.machineCondition < CONFIG.maintenanceMinimumCondition) {
        game.maintenanceMessage = "WARNING - MAINTENANCE REQUIRED";
    } else if (game.machineCondition < 85) {
        game.maintenanceMessage = "MACHINE WEAR DETECTED";
    } else {
        game.maintenanceMessage = "MACHINE OPTIMAL";
    }
}

function performMaintenance() {
    if (game.state !== "running" && game.state !== "paused") return;

    const safelyStopped = game.powerLevel === 0 && game.brakeEngaged && !game.clutchEngaged;
    if (!safelyStopped) {
        game.maintenanceMessage = "STOP + BRAKE + OPEN CLUTCH TO SERVICE";
        game.maintenanceFlash = 2.5;
        updateHUD();
        return;
    }

    if (game.machineCondition >= 99.5) {
        game.maintenanceMessage = "NO MAINTENANCE NEEDED";
        game.maintenanceFlash = 2;
        updateHUD();
        return;
    }

    game.machineCondition = clamp(
        game.machineCondition + CONFIG.maintenanceRecovery,
        0,
        100
    );
    game.maintenanceCount++;
    game.maintenanceMessage = `SERVICE COMPLETE - ${game.maintenanceCount} VISITS`;
    game.maintenanceFlash = 3;
    updateHUD();
}

function getWearMultiplier() {
    const wear = 1 - game.machineCondition / 100;
    return 1 - wear * CONFIG.wornTorquePenalty;
}

/* =========================================
   COMMIT 18 - EMERGENCY SAFETY INTERLOCK
========================================= */

function triggerEmergencyStop(reason) {
    if (game.safetyLock) return;

    game.emergencyActive = true;
    game.safetyLock = true;
    game.emergencyReason = reason;
    game.emergencyCount++;
    game.safetyFlash = 4;
    game.hauling = false;
    game.powerLevel = 0;
    game.brakeEngaged = true;
    game.clutchEngaged = false;
    game.maintenanceMessage = "EMERGENCY LOCK - CHECK SYSTEMS";

    console.warn("EMERGENCY SAFETY INTERLOCK:", reason);
    updateHUD();
}

function resetSafetyInterlock() {
    if (!game.safetyLock ||
        (game.state !== "running" && game.state !== "paused")) return;

    const safelyConfigured =
        game.powerLevel === 0 &&
        game.brakeEngaged &&
        !game.clutchEngaged;

    if (!safelyConfigured) {
        game.maintenanceMessage = "RESET DENIED - STOP, BRAKE, OPEN CLUTCH";
        game.maintenanceFlash = 2.5;
        updateHUD();
        return;
    }

    if (game.chainTension >= CONFIG.overloadRecovery) {
        game.maintenanceMessage = "RESET DENIED - CHAIN LOAD STILL HIGH";
        game.maintenanceFlash = 2.5;
        updateHUD();
        return;
    }

    if (game.machineCondition <= 0) {
        game.maintenanceMessage = "RESET DENIED - SERVICE MACHINE FIRST";
        game.maintenanceFlash = 2.5;
        updateHUD();
        return;
    }

    game.safetyLock = false;
    game.emergencyActive = false;
    game.emergencyReason = "";
    game.safetyFlash = 0;
    game.maintenanceMessage = "SAFETY INTERLOCK RESET - READY";
    game.maintenanceFlash = 3;
    console.log("Safety interlock reset. Machine remains stopped.");
    updateHUD();
}

function updateSafetyInterlock(deltaTime) {
    game.safetyFlash = Math.max(0, game.safetyFlash - deltaTime);
    if (game.safetyLock) return;

    if (game.chainTension >= CONFIG.overloadLimit) {
        triggerEmergencyStop("CRITICAL CHAIN TENSION");
    } else if (game.machineCondition <= 0) {
        triggerEmergencyStop("MECHANICAL CONDITION CRITICAL");
    }
}

function drawSafetyInterlockPanel() {
    const x = 390, y = 18, w = 220, h = 92;
    const locked = game.safetyLock;
    const warning = !locked && (
        game.chainTension >= CONFIG.overloadRecovery ||
        game.machineCondition < CONFIG.maintenanceMinimumCondition
    );
    const color = locked ? "#ef765f" : warning ? "#e0b35f" : "#8fc49a";

    ctx.save();
    ctx.fillStyle = "rgba(7, 15, 21, 0.91)";
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = color;
    ctx.lineWidth = locked && Math.floor(game.elapsedTime * 5) % 2 === 0 ? 3 : 1.7;
    ctx.strokeRect(x, y, w, h);

    ctx.textAlign = "left";
    ctx.font = "700 12px Rajdhani, sans-serif";
    ctx.fillStyle = "#f0d18b";
    ctx.fillText("SAFETY INTERLOCK", x + 10, y + 17);

    ctx.font = "700 15px Rajdhani, sans-serif";
    ctx.fillStyle = color;
    ctx.fillText(locked ? "EMERGENCY LOCK" : warning ? "CAUTION - MONITOR" : "SYSTEM SECURE", x + 10, y + 39);

    ctx.font = "600 10px Rajdhani, sans-serif";
    ctx.fillStyle = "#e1d7c3";
    const detail = locked
        ? game.emergencyReason
        : game.chainTension >= CONFIG.overloadRecovery
            ? "CHAIN LOAD APPROACHING LIMIT"
            : game.machineCondition < CONFIG.maintenanceMinimumCondition
                ? "MECHANICAL SERVICE REQUIRED SOON"
                : "NO ACTIVE SAFETY WARNINGS";
    ctx.fillText(detail, x + 10, y + 57);
    ctx.fillText(locked ? "R  •  RESET AFTER CHECKS" : "X  •  EMERGENCY STOP", x + 10, y + 77);
    ctx.restore();
}

function drawEmergencyBanner() {
    if (!game.safetyLock) return;

    ctx.save();
    ctx.fillStyle = "rgba(8, 12, 15, 0.84)";
    ctx.fillRect(285, 205, 430, 128);
    ctx.strokeStyle = "#ef765f";
    ctx.lineWidth = 3;
    ctx.strokeRect(285, 205, 430, 128);

    ctx.textAlign = "center";
    ctx.font = "700 25px Rajdhani, sans-serif";
    ctx.fillStyle = "#ff927b";
    ctx.fillText("EMERGENCY STOP ACTIVE", 500, 244);

    ctx.font = "700 13px Rajdhani, sans-serif";
    ctx.fillStyle = "#f3dfc2";
    ctx.fillText(game.emergencyReason, 500, 272);

    ctx.font = "600 12px Rajdhani, sans-serif";
    ctx.fillStyle = "#e8c989";
    ctx.fillText("Inspect the load and machine condition before reset", 500, 296);
    ctx.fillText("Press R to reset the safety interlock", 500, 316);
    ctx.restore();
}

function drawMaintenancePanel() {
    const x = 18;
    const y = 156;
    const w = 220;
    const h = 92;
    const condition = game.machineCondition;
    const color = condition < 35 ? "#df7867" : condition < 65 ? "#d6a84f" : "#8fc49a";

    ctx.save();
    ctx.fillStyle = "rgba(8, 17, 23, 0.88)";
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.7;
    ctx.strokeRect(x, y, w, h);

    ctx.textAlign = "left";
    ctx.font = "700 12px Rajdhani, sans-serif";
    ctx.fillStyle = "#f0d18b";
    ctx.fillText("MECHANICAL CONDITION", x + 10, y + 17);

    ctx.font = "700 17px Rajdhani, sans-serif";
    ctx.fillStyle = color;
    ctx.fillText(`${Math.round(condition)}%`, x + 10, y + 41);

    ctx.fillStyle = "#29383d";
    ctx.fillRect(x + 62, y + 29, 145, 9);
    ctx.fillStyle = color;
    ctx.fillRect(x + 62, y + 29, 145 * condition / 100, 9);

    ctx.font = "600 9px Rajdhani, sans-serif";
    ctx.fillStyle = "#d8c69d";
    const status = condition < 35 ? "CRITICAL" : condition < 65 ? "SERVICE SOON" : condition < 85 ? "WORN" : "HEALTHY";
    ctx.fillText(status, x + 62, y + 49);
    ctx.fillText("M  •  SERVICE (STOP + BRAKE + CLUTCH OPEN)", x + 10, y + 70);

    if (game.maintenanceFlash > 0) {
        ctx.fillStyle = "#f0d18b";
        ctx.font = "700 9px Rajdhani, sans-serif";
        ctx.fillText(game.maintenanceMessage, x + 10, y + 84);
    }
    ctx.restore();
}

function startHauling() {
    if (game.state !== "running" || game.safetyLock) return;
    if (game.bargesDelivered >= CONFIG.targetBarges) return;
    if (game.overload) return;

    const activeBarge = getActiveBarge();
    if (!activeBarge || activeBarge.delivered) return;

    if (game.hauling) {
        game.hauling = false;
        updateHUD();
        return;
    }

    if (game.brakeEngaged || !game.clutchEngaged || game.powerLevel < CONFIG.requiredPower) {
        return;
    }

    game.hauling = true;
    updateHUD();
}

function updateHauling(deltaTime, mechanicalMultiplier) {
    if (game.safetyLock || !game.hauling || game.state !== "running") return;

    const activeBarge = getActiveBarge();
    if (!activeBarge || activeBarge.delivered || game.overload) {
        game.hauling = false;
        return;
    }

    if (game.brakeEngaged || !game.clutchEngaged || game.powerLevel < CONFIG.requiredPower) {
        game.hauling = false;
        return;
    }

    const tensionFactor = clamp(1 - game.chainTension / 150, 0.28, 0.9);
    game.haulProgress = clamp(
        game.haulProgress + mechanicalMultiplier * CONFIG.haulRate * tensionFactor * deltaTime,
        0,
        1
    );

    if (game.haulProgress >= 1) {
        activeBarge.delivered = true;
        game.bargesDelivered++;
        game.score += CONFIG.bargeDeliveryScore;
        game.hauling = false;
        game.haulProgress = 0;

        const nextIndex = barges.findIndex((barge) => !barge.delivered);
        game.selectedBargeIndex = nextIndex < 0 ? 0 : nextIndex;
            if (game.bargesDelivered >= CONFIG.targetBarges) {

    game.missionBonus = Math.max(
        0,
        Math.ceil(CONFIG.duration - game.elapsedTime) *
        CONFIG.missionTimeBonus
    );

    game.score += game.missionBonus;
    game.state = "complete";
    game.brakeEngaged = true;
    game.hauling = false;

    // Unlock Level 2 only after completing Level 1.
    if (game.level === 1) {
        settings.level1Completed = true;
        settings.unlocked = 2;
        saveSettings();
    }

    if (game.level < 2) {

        setMissionOverlay(
            "SECTOR 01 COMPLETE",
            "HARBOR <em>SECURED.</em>",
            `All cargo barges delivered. Score: ${game.score}. The advanced harbor sector is now unlocked.`,
            "UNLOCK LEVEL 02",
            "CAMPAIGN PROGRESS • 1 / 2"
        );

    } else {

        setMissionOverlay(
            "CAMPAIGN COMPLETE",
            "MASTER OF THE <em>HARBOR.</em>",
            `Both sectors secured. Final score: ${game.score}. Excellent mechanical operation.`,
            "PLAY AGAIN",
            "G1040 • ALL SECTORS COMPLETE"
        );
    }
}
    }
}

function drawOperationalPanel() {
    const x = 770;
    const y = 18;
    const w = 210;
    const h = 142;
    const activeBarge = getActiveBarge();

    ctx.save();
    ctx.fillStyle = "rgba(8, 17, 23, 0.88)";
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = game.overload ? "#d96d58" : "#c9a568";
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);

    ctx.textAlign = "left";
    ctx.font = "700 12px Rajdhani, sans-serif";
    ctx.fillStyle = "#f0d18b";
    ctx.fillText("ANCHOR & CARGO MONITOR", x + 10, y + 17);

    ctx.font = "600 10px Rajdhani, sans-serif";
    ctx.fillStyle = "#d8c69d";
    ctx.fillText(`LOAD  ${Math.round(game.anchorLoad)}%`, x + 10, y + 38);
    ctx.fillText(`CHAIN TENSION  ${Math.round(game.chainTension)}%`, x + 10, y + 57);

    const barX = x + 10;
    const barW = w - 20;
    ctx.fillStyle = "#29383d";
    ctx.fillRect(barX, y + 64, barW, 7);
    ctx.fillStyle = game.overload ? "#d96d58" : game.chainTension > 76 ? "#d7a45d" : "#79b98b";
    ctx.fillRect(barX, y + 64, barW * (game.chainTension / 100), 7);

    ctx.fillStyle = "#d8c69d";
    ctx.fillText(`WEATHER  ${Math.round(game.weatherSeverity * 100)}%`, x + 10, y + 88);
    ctx.fillText(`DELIVERED  ${game.bargesDelivered}/${CONFIG.targetBarges}`, x + 10, y + 105);

    const bargeName = activeBarge && !activeBarge.delivered ? activeBarge.name : "ALL CARGO SECURED";
    ctx.fillStyle = "#f0d18b";
    ctx.fillText(bargeName, x + 10, y + 122);

    ctx.fillStyle = game.overload ? "#ef8a70" : game.hauling ? "#8fd0a0" : "#b7c5c2";
    ctx.textAlign = "right";
    ctx.fillText(
        game.overload ? "OVERLOAD" : game.hauling ? `HAUL ${Math.round(game.haulProgress * 100)}%` : "STANDBY",
        x + w - 10,
        y + 139
    );
    ctx.restore();
}

function drawMissionBanner() {
    if (game.state !== "complete" && game.state !== "failed") return;

    const complete = game.state === "complete";
    const x = 270;
    const y = 185;
    const w = 460;
    const h = 190;

    ctx.save();
    ctx.fillStyle = "rgba(7, 15, 21, 0.94)";
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = complete ? "#d8b56f" : "#bd735e";
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);

    ctx.textAlign = "center";
    ctx.font = "700 25px Rajdhani, sans-serif";
    ctx.fillStyle = complete ? "#f0d18b" : "#e69a7e";
    ctx.fillText(complete ? "HARBOR OPERATIONS COMPLETE" : "MISSION TIME EXPIRED", 500, y + 43);

    ctx.font = "600 15px Rajdhani, sans-serif";
    ctx.fillStyle = "#e7e1d2";
    ctx.fillText(`BARGES DELIVERED  ${game.bargesDelivered} / ${CONFIG.targetBarges}`, 500, y + 82);
    ctx.fillText(`FINAL SCORE  ${String(game.score).padStart(4, "0")}`, 500, y + 108);
    ctx.fillText(`TIME BONUS  ${game.missionBonus}`, 500, y + 132);

    ctx.font = "600 12px Rajdhani, sans-serif";
    ctx.fillStyle = "#b9c6c3";
    ctx.fillText("Select RESTART MISSION to play again", 500, y + 163);
    ctx.restore();
}

function drawHaulPrompt() {
    if (game.state !== "running") return;
    ctx.save();
    ctx.fillStyle = "rgba(8, 17, 23, 0.82)";
    ctx.fillRect(365, 515, 270, 29);
    ctx.strokeStyle = "rgba(211, 181, 119, 0.8)";
    ctx.lineWidth = 1;
    ctx.strokeRect(365, 515, 270, 29);
    ctx.textAlign = "center";
    ctx.font = "700 11px Rajdhani, sans-serif";
    ctx.fillStyle = game.overload ? "#e58b70" : "#e8d19e";
    const message = game.overload
        ? "CHAIN OVERLOAD — REDUCE POWER"
        : game.hauling
            ? "E  •  STOP HAULING"
            : "E  •  HAUL NEXT BARGE";
    ctx.fillText(message, 500, 534);
    ctx.restore();
}

/* ========================================= 9. SKY RENDERING
========================================= */

function drawSky() { const gradient = ctx.createLinearGradient(0, 0, 0,
300);

    gradient.addColorStop(0, "#182d40");
    gradient.addColorStop(0.6, "#34556a");
    gradient.addColorStop(1, "#bd9362");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, GAME_WIDTH, 300);

    const sunGradient = ctx.createRadialGradient(
        780, 115, 5,
        780, 115, 95
    );

    sunGradient.addColorStop(0, "#f6d48b");
    sunGradient.addColorStop(0.4, "#d5a46c");
    sunGradient.addColorStop(1, "rgba(213,164,108,0)");

    ctx.fillStyle = sunGradient;
    ctx.fillRect(660, 0, 240, 240);

    ctx.fillStyle = "rgba(220, 205, 178, 0.13)";

    for (let i = 0; i < 5; i++) {
        const x = 100 + i * 190;
        const y = 65 + (i % 2) * 35;

        ctx.beginPath();
        ctx.ellipse(x, y, 55, 9, 0, 0, Math.PI * 2);
        ctx.fill();
    }

}

/* ========================================= 10. DISTANT HARBOR
========================================= */

function drawHarbor() { const hillGradient = ctx.createLinearGradient(0,
205, 0, 330);

    hillGradient.addColorStop(0, "#40565a");
    hillGradient.addColorStop(1, "#263b43");

    ctx.fillStyle = hillGradient;

    ctx.beginPath();
    ctx.moveTo(0, 250);
    ctx.quadraticCurveTo(150, 205, 285, 245);
    ctx.quadraticCurveTo(430, 195, 570, 240);
    ctx.quadraticCurveTo(740, 205, 1000, 235);
    ctx.lineTo(1000, 330);
    ctx.lineTo(0, 330);
    ctx.closePath();
    ctx.fill();

    const buildings = [
        [22, 184, 82, 116],
        [118, 205, 92, 95],
        [226, 176, 78, 124],
        [318, 195, 104, 105],
        [438, 164, 88, 136],
        [540, 195, 100, 105],
        [654, 174, 96, 126],
        [765, 198, 82, 102],
        [862, 168, 105, 132]
    ];

    buildings.forEach(([x, y, w, h], index) => {
        ctx.fillStyle = "rgba(12, 24, 30, 0.24)";
        ctx.fillRect(x + 5, y + 5, w, h);

        const wall = ctx.createLinearGradient(x, y, x + w, y);

        wall.addColorStop(
            0,
            index % 2 === 0 ? "#46504b" : "#39464a"
        );

        wall.addColorStop(
            1,
            index % 2 === 0 ? "#303d40" : "#2d393e"
        );

        ctx.fillStyle = wall;
        ctx.fillRect(x, y, w, h);

        ctx.fillStyle = index % 3 === 0 ? "#806044" : "#66513f";
        ctx.fillRect(x - 5, y - 5, w + 10, 10);

        ctx.fillStyle = "rgba(220, 184, 126, 0.35)";
        ctx.fillRect(x - 3, y - 5, w + 6, 2);

        for (let wx = x + 12; wx < x + w - 8; wx += 25) {
            for (let wy = y + 18; wy < y + h - 8; wy += 27) {
                ctx.fillStyle = "rgba(20, 30, 34, 0.55)";
                ctx.fillRect(wx - 2, wy - 2, 12, 16);

                ctx.fillStyle =
                    (index + Math.floor(wx / 25) +
                    Math.floor(wy / 27)) % 4 === 0
                        ? "#8d9a91"
                        : "#e5b66b";

                ctx.fillRect(wx, wy, 8, 12);
            }
        }

        ctx.fillStyle = "rgba(18, 29, 32, 0.35)";
        ctx.fillRect(x, y + h - 7, w, 7);
    });

    ctx.fillStyle = "#29383c";
    ctx.fillRect(352, 171, 12, 24);
    ctx.fillRect(356, 163, 16, 8);
    ctx.fillRect(575, 173, 10, 22);
    ctx.fillRect(572, 168, 16, 5);

    const beamSweep = Math.sin(harbor.lightAngle) * 0.34;

    ctx.save();
    ctx.translate(818, 103);
    ctx.rotate(beamSweep);

    const beam = ctx.createLinearGradient(0, 0, 300, 0);

    beam.addColorStop(0, "rgba(255, 232, 164, 0.34)");
    beam.addColorStop(1, "rgba(255, 232, 164, 0)");

    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(310, -72);
    ctx.lineTo(310, 72);
    ctx.lineTo(0, 5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();

    ctx.fillStyle = "#d7c6a1";
    ctx.fillRect(805, 101, 27, 129);

    ctx.fillStyle = "#b9a786";
    ctx.fillRect(805, 101, 5, 129);

    ctx.fillStyle = "#9a5d3d";
    ctx.fillRect(800, 91, 37, 12);

    ctx.fillStyle = "#f8dc94";
    ctx.fillRect(810, 104, 17, 18);

    ctx.fillStyle = "rgba(255, 231, 165, 0.35)";
    ctx.fillRect(806, 100, 25, 27);

    ctx.fillStyle = "#8e5436";
    ctx.beginPath();
    ctx.moveTo(798, 91);
    ctx.lineTo(818, 70);
    ctx.lineTo(839, 91);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "#d9c49b";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(797, 126);
    ctx.lineTo(840, 126);
    ctx.stroke();

    [115, 470, 700, 950].forEach((x, i) => {
        const y = 250 + (i % 2) * 12;

        ctx.fillStyle = "#2b3536";
        ctx.fillRect(x, y - 24, 4, 24);

        ctx.fillStyle = "#f5d58b";
        ctx.beginPath();
        ctx.arc(x + 2, y - 26, 4, 0, Math.PI * 2);
        ctx.fill();
    });

}

/* ========================================= 11. WATER RENDERING
========================================= */

function drawWater() { const gradient = ctx.createLinearGradient(0, 290,
0, GAME_HEIGHT);

    gradient.addColorStop(0, "#477b89");
    gradient.addColorStop(0.28, "#2d667c");
    gradient.addColorStop(0.65, "#20516b");
    gradient.addColorStop(1, "#102c40");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 290, GAME_WIDTH, 270);

    const reflectionX =
        780 + Math.sin(harbor.waterOffset * 0.012) * 18;

    const reflection = ctx.createLinearGradient(
        reflectionX - 90,
        0,
        reflectionX + 90,
        0
    );

    reflection.addColorStop(0, "rgba(244, 199, 126, 0)");
    reflection.addColorStop(0.5, "rgba(244, 199, 126, 0.13)");
    reflection.addColorStop(1, "rgba(244, 199, 126, 0)");

    ctx.fillStyle = reflection;
    ctx.fillRect(reflectionX - 90, 300, 180, 250);

    ctx.save();

    for (let i = 0; i < 18; i++) {
        const y = 307 + i * 14;
        const direction = i % 2 === 0 ? 1 : -1;

        const offset =
            (harbor.waterOffset * direction *
            (0.65 + i * 0.025)) % 150;

        ctx.strokeStyle = i % 3 === 0
            ? "rgba(211, 224, 211, 0.22)"
            : "rgba(174, 211, 214, 0.13)";

        ctx.lineWidth = i % 3 === 0 ? 2 : 1;

        for (let x = -150 + offset; x < GAME_WIDTH + 150; x += 150) {
            ctx.beginPath();
            ctx.moveTo(x, y);

            ctx.quadraticCurveTo(
                x + 28,
                y - 3 + Math.sin(
                    (x + harbor.waterOffset) * 0.018
                ) * 2,
                x + 62,
                y
            );

            ctx.stroke();
        }
    }

    for (let i = 0; i < 24; i++) {
        const x =
            (i * 53 +
            harbor.waterOffset * (0.7 + (i % 3) * 0.2))
            % GAME_WIDTH;

        const y = 320 + (i * 31) % 220;

        ctx.fillStyle = "rgba(224, 231, 207, 0.20)";
        ctx.fillRect(x, y, 8 + (i % 4) * 3, 1);
    }

    ctx.restore();

}

/* ========================================= 12. DOCK RENDERING
========================================= */

function drawDock() { ctx.fillStyle = "#342d28"; ctx.fillRect(0, 278,
GAME_WIDTH, 78);

    const dockGradient = ctx.createLinearGradient(0, 270, 0, 305);

    dockGradient.addColorStop(0, "#b08a58");
    dockGradient.addColorStop(0.2, "#806044");
    dockGradient.addColorStop(1, "#4b3a2e");

    ctx.fillStyle = dockGradient;
    ctx.fillRect(0, 270, GAME_WIDTH, 31);

    ctx.fillStyle = "#d0a66a";
    ctx.fillRect(0, 270, GAME_WIDTH, 5);

    ctx.fillStyle = "rgba(34, 25, 18, 0.45)";
    ctx.fillRect(0, 301, GAME_WIDTH, 4);

    for (let x = 0; x < GAME_WIDTH; x += 65) {
        ctx.strokeStyle = "rgba(35, 25, 17, 0.48)";
        ctx.lineWidth = 2;

        ctx.beginPath();
        ctx.moveTo(x, 276);
        ctx.lineTo(x, 299);
        ctx.stroke();

        ctx.strokeStyle = "rgba(232, 194, 133, 0.22)";
        ctx.beginPath();
        ctx.moveTo(x + 5, 279);
        ctx.lineTo(x + 55, 279);
        ctx.stroke();

        ctx.fillStyle = "rgba(35, 30, 25, 0.65)";
        ctx.beginPath();
        ctx.arc(x + 8, 289, 1.7, 0, Math.PI * 2);
        ctx.arc(x + 55, 289, 1.7, 0, Math.PI * 2);
        ctx.fill();
    }

    for (let x = 35; x < GAME_WIDTH; x += 125) {
        ctx.fillStyle = "#44372c";
        ctx.fillRect(x, 299, 12, 55);
                ctx.fillStyle = "#70543a";
        ctx.fillRect(x + 2, 301, 3, 48);

        ctx.strokeStyle = "#51402f";
        ctx.lineWidth = 7;

        ctx.beginPath();
        ctx.moveTo(x - 10, 345);
        ctx.lineTo(x + 18, 307);
        ctx.stroke();
    }

    for (let x = 115; x < GAME_WIDTH; x += 245) {
        ctx.fillStyle = "#3a3029";
        ctx.fillRect(x, 240, 18, 36);

        ctx.fillStyle = "#bd985d";
        ctx.fillRect(x - 5, 237, 28, 7);

        ctx.fillStyle = "#d7b779";
        ctx.fillRect(x + 3, 243, 3, 27);
    }

    ctx.strokeStyle = "rgba(222, 190, 137, 0.75)";
    ctx.lineWidth = 2;

    [260, 620].forEach((x) => {
        ctx.beginPath();
        ctx.ellipse(x, 286, 9, 4, 0, 0, Math.PI * 2);
        ctx.ellipse(x, 286, 5, 2, 0, 0, Math.PI * 2);
        ctx.stroke();
    });

}

/* ========================================= 13. COMMIT 09 - ANCHOR
CHAIN SYSTEM ========================================= */

function getBezierPoint(t, p0, p1, p2, p3) { const inverse = 1 - t;

    const a = inverse * inverse * inverse;
    const b = 3 * inverse * inverse * t;
    const c = 3 * inverse * t * t;
    const d = t * t * t;

    return {
        x:
            a * p0.x +
            b * p1.x +
            c * p2.x +
            d * p3.x,

        y:
            a * p0.y +
            b * p1.y +
            c * p2.y +
            d * p3.y
    };

}

function createChainPath(p0, p1, p2, p3) { const points = []; const
steps = 100;

    let totalLength = 0;

    for (let i = 0; i <= steps; i++) {
        const point = getBezierPoint(i / steps, p0, p1, p2, p3);

        if (i > 0) {
            const previous = points[i - 1];
            const dx = point.x - previous.x;
            const dy = point.y - previous.y;

            totalLength += Math.sqrt(dx * dx + dy * dy);
        }

        points.push({
            x: point.x,
            y: point.y,
            distance: totalLength
        });
    }

    return { points, length: totalLength };

}

function getChainPosition(path, distance) { const points = path.points;
const target = clamp(distance, 0, path.length);

    for (let i = 1; i < points.length; i++) {
        if (points[i].distance >= target) {
            const previous = points[i - 1];
            const current = points[i];

            const segmentLength =
                current.distance - previous.distance;

            const ratio = segmentLength > 0
                ? (target - previous.distance) / segmentLength
                : 0;

            return {
                x: previous.x + (current.x - previous.x) * ratio,
                y: previous.y + (current.y - previous.y) * ratio,

                angle: Math.atan2(
                    current.y - previous.y,
                    current.x - previous.x
                )
            };
        }
    }

    const last = points[points.length - 1];
    const previous = points[points.length - 2];

    return {
        x: last.x,
        y: last.y,
        angle: Math.atan2(
            last.y - previous.y,
            last.x - previous.x
        )
    };

}

function drawChainLink(x, y, angle, alternate = false) { ctx.save();

    ctx.translate(x, y);
    ctx.rotate(angle + (alternate ? Math.PI / 2 : 0));

    ctx.strokeStyle = "rgba(8, 16, 21, 0.8)";
    ctx.lineWidth = 5;

    ctx.beginPath();
    ctx.ellipse(1, 2, 5.5, 2.7, 0, 0, Math.PI * 2);
    ctx.stroke();

    const linkGradient = ctx.createLinearGradient(-6, -3, 6, 3);

    linkGradient.addColorStop(0, "#4d5b5d");
    linkGradient.addColorStop(0.35, "#e0d0a5");
    linkGradient.addColorStop(0.65, "#9b895f");
    linkGradient.addColorStop(1, "#354246");

    ctx.strokeStyle = linkGradient;
    ctx.lineWidth = 3.5;

    ctx.beginPath();
    ctx.ellipse(0, 0, CONFIG.chainLinkSize, 2.4, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(255, 235, 180, 0.8)";
    ctx.lineWidth = 1;

    ctx.beginPath();
    ctx.arc(-1, -0.5, 3.2, Math.PI * 1.05, Math.PI * 1.8);
    ctx.stroke();

    ctx.restore();

}

function drawAnchorChain(p0, p1, p2, p3, phase = 0) { const path =
createChainPath(p0, p1, p2, p3);

    ctx.save();

    ctx.strokeStyle = "rgba(8, 16, 22, 0.65)";
    ctx.lineWidth = 8;

    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.bezierCurveTo(
        p1.x, p1.y,
        p2.x, p2.y,
        p3.x, p3.y
    );
    ctx.stroke();

    ctx.strokeStyle = "#777765";
    ctx.lineWidth = 4;

    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.bezierCurveTo(
        p1.x, p1.y,
        p2.x, p2.y,
        p3.x, p3.y
    );
    ctx.stroke();

    ctx.strokeStyle = "rgba(239, 218, 167, 0.7)";
    ctx.lineWidth = 1.2;

    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y - 1);
    ctx.bezierCurveTo(
        p1.x, p1.y - 1,
        p2.x, p2.y - 1,
        p3.x, p3.y - 1
    );
    ctx.stroke();

    ctx.restore();

    const spacing = CONFIG.chainLinkSpacing;
    const offset = (harbor.chainOffset + phase) % spacing;

    let linkIndex = 0;

    for (
        let distance = offset;
        distance < path.length;
        distance += spacing
    ) {
        const position = getChainPosition(path, distance);

        drawChainLink(
            position.x,
            position.y,
            position.angle,
            linkIndex % 2 === 1
        );

        linkIndex++;
    }

}

function drawAnchorFitting(x, y, angle) { ctx.save();

    ctx.translate(x, y);
    ctx.rotate(angle);

    ctx.fillStyle = "rgba(5, 12, 17, 0.4)";
    ctx.beginPath();
    ctx.ellipse(3, 5, 18, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    const metal = ctx.createLinearGradient(-12, 0, 12, 0);

    metal.addColorStop(0, "#3b494d");
    metal.addColorStop(0.5, "#d3c49a");
    metal.addColorStop(1, "#596466");

    ctx.strokeStyle = metal;
    ctx.lineWidth = 6;

    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(0, 12);
    ctx.stroke();

    ctx.lineWidth = 4;

    ctx.beginPath();
    ctx.ellipse(0, -15, 5, 4, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 5;

    ctx.beginPath();
    ctx.moveTo(-15, 10);
    ctx.lineTo(0, 1);
    ctx.lineTo(15, 10);
    ctx.stroke();

    ctx.fillStyle = "#a99467";

    ctx.beginPath();
    ctx.moveTo(-15, 10);
    ctx.lineTo(-20, 17);
    ctx.lineTo(-7, 14);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(15, 10);
    ctx.lineTo(20, 17);
    ctx.lineTo(7, 14);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#e0c78e";
    ctx.beginPath();
    ctx.arc(0, 1, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

}

function drawChainGuide(x, y, angle) { ctx.save();

    ctx.translate(x, y);
    ctx.rotate(angle);

    ctx.fillStyle = "#343e40";
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#d6b779";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = "#8b7148";
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#e6c989";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 2, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();

}

function drawAnchorChains() { const sway = Math.sin(harbor.chainSway) *
2;

    const leftStart = { x: 462, y: 210 };
    const leftControl1 = { x: 430, y: 224 + sway };
    const leftControl2 = { x: 405, y: 250 + sway };
    const leftEnd = { x: 365, y: 365 };

    const rightStart = { x: 538, y: 210 };
    const rightControl1 = { x: 570, y: 224 - sway };
    const rightControl2 = { x: 595, y: 250 - sway };
    const rightEnd = { x: 635, y: 365 };

    drawAnchorChain(
        leftStart,
        leftControl1,
        leftControl2,
        leftEnd,
        0
    );

    drawAnchorChain(
        rightStart,
        rightControl1,
        rightControl2,
        rightEnd,
        CONFIG.chainLinkSpacing / 2
    );

    drawChainGuide(462, 210, -0.65);
    drawChainGuide(538, 210, 0.65);

    drawAnchorFitting(365, 365, 0.1);
    drawAnchorFitting(635, 365, -0.1);

}

function drawChainConnection() { ctx.save();

    ctx.strokeStyle = "#d6b779";
    ctx.lineWidth = 4;

    ctx.beginPath();
    ctx.moveTo(462, 210);
    ctx.quadraticCurveTo(450, 203, 445, 194);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(538, 210);
    ctx.quadraticCurveTo(550, 203, 555, 194);
    ctx.stroke();

    ctx.restore();

}

/* ========================================= 14. MECHANICAL CAPSTAN
SYSTEM ========================================= */

function drawCapstanBolt(x, y, radius = 3) { ctx.fillStyle = "#d6b779";
ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = "#5c4931";
    ctx.lineWidth = 1;

    ctx.beginPath();
    ctx.moveTo(x - radius * 0.55, y);
    ctx.lineTo(x + radius * 0.55, y);
    ctx.stroke();

}

function drawCapstanBase() { const baseGradient =
ctx.createLinearGradient(0, 0, 0, 24);

    baseGradient.addColorStop(0, "#d3ad69");
    baseGradient.addColorStop(0.45, "#765337");
    baseGradient.addColorStop(1, "#382c25");

    ctx.fillStyle = "rgba(10, 17, 22, 0.42)";
    ctx.beginPath();
    ctx.ellipse(500, 273, 91, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = baseGradient;
    ctx.beginPath();
    ctx.moveTo(418, 247);
    ctx.lineTo(582, 247);
    ctx.lineTo(570, 273);
    ctx.lineTo(430, 273);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "#e0bd7b";
    ctx.lineWidth = 3;
        ctx.stroke();

    ctx.fillStyle = "#3c4140";
    ctx.fillRect(425, 258, 150, 5);

    ctx.fillStyle = "#c7a15f";
    ctx.fillRect(430, 266, 140, 4);

    [435, 457, 479, 521, 543, 565].forEach(x => {
        drawCapstanBolt(x, 253, 3);
    });

    const wood = ctx.createLinearGradient(0, 215, 0, 250);

    wood.addColorStop(0, "#bd8d51");
    wood.addColorStop(0.5, "#765037");
    wood.addColorStop(1, "#493327");

    ctx.fillStyle = wood;
    ctx.fillRect(446, 216, 108, 34);

    ctx.strokeStyle = "#d0a66a";
    ctx.lineWidth = 3;
    ctx.strokeRect(446, 216, 108, 34);

    ctx.strokeStyle = "rgba(45, 28, 18, 0.5)";
    ctx.lineWidth = 1;

    for (let y = 224; y <= 242; y += 7) {
        ctx.beginPath();
        ctx.moveTo(451, y);
        ctx.quadraticCurveTo(500, y + 3, 549, y);
        ctx.stroke();
    }

    [454, 546].forEach(x => {
        drawCapstanBolt(x, 222, 3);
        drawCapstanBolt(x, 244, 3);
    });

}

function drawCapstanDrum() { const drumGradient =
ctx.createLinearGradient(425, 0, 575, 0);

    drumGradient.addColorStop(0, "#49382d");
    drumGradient.addColorStop(0.18, "#b17d42");
    drumGradient.addColorStop(0.48, "#e0b96e");
    drumGradient.addColorStop(0.72, "#946437");
    drumGradient.addColorStop(1, "#382d27");

    ctx.fillStyle = drumGradient;
    ctx.fillRect(463, 174, 74, 69);

    ctx.fillStyle = "rgba(24, 27, 28, 0.48)";
    ctx.fillRect(463, 174, 8, 69);
    ctx.fillRect(529, 174, 8, 69);

    ctx.strokeStyle = "rgba(53, 37, 24, 0.65)";
    ctx.lineWidth = 3;

    for (let x = 477; x <= 523; x += 12) {
        ctx.beginPath();
        ctx.moveTo(x, 181);
        ctx.lineTo(x, 237);
        ctx.stroke();
    }

    ctx.strokeStyle = "rgba(255, 222, 153, 0.45)";
    ctx.lineWidth = 2;

    [473, 497, 521].forEach(x => {
        ctx.beginPath();
        ctx.moveTo(x, 180);
        ctx.lineTo(x, 237);
        ctx.stroke();
    });

    const ringGradient = ctx.createLinearGradient(0, 168, 0, 183);

    ringGradient.addColorStop(0, "#f0d18b");
    ringGradient.addColorStop(0.45, "#8e673d");
    ringGradient.addColorStop(1, "#3e332b");

    ctx.fillStyle = ringGradient;
    ctx.fillRect(455, 168, 90, 13);

    ctx.strokeStyle = "#e6c27e";
    ctx.lineWidth = 2;
    ctx.strokeRect(455, 168, 90, 13);

    ctx.fillStyle = "#9b713f";
    ctx.fillRect(455, 237, 90, 11);

    ctx.strokeStyle = "#e0b96e";
    ctx.lineWidth = 2;
    ctx.strokeRect(455, 237, 90, 11);

    [463, 481, 500, 519, 537].forEach(x => {
        drawCapstanBolt(x, 174, 2.5);
        drawCapstanBolt(x, 242, 2.5);
    });

    ctx.fillStyle = "#28343a";
    ctx.beginPath();
    ctx.ellipse(500, 205, 17, 21, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#d7b46f";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = "#e5c17b";
    ctx.beginPath();
    ctx.arc(500, 205, 7, 0, Math.PI * 2);
    ctx.fill();

}

function drawCapstanAxle() { const axleGradient =
ctx.createLinearGradient(490, 0, 510, 0);

    axleGradient.addColorStop(0, "#4b5556");
    axleGradient.addColorStop(0.35, "#e1d2a5");
    axleGradient.addColorStop(0.7, "#8a7958");
    axleGradient.addColorStop(1, "#343d40");

    ctx.fillStyle = axleGradient;
    ctx.fillRect(491, 151, 18, 100);

    ctx.fillStyle = "#b98e4d";
    ctx.fillRect(485, 150, 30, 9);

    ctx.strokeStyle = "#f0d18b";
    ctx.lineWidth = 2;
    ctx.strokeRect(485, 150, 30, 9);

    const capGradient = ctx.createRadialGradient(
        496, 147, 2,
        500, 150, 15
    );

    capGradient.addColorStop(0, "#f3d994");
    capGradient.addColorStop(0.55, "#b48748");
    capGradient.addColorStop(1, "#51402d");

    ctx.fillStyle = capGradient;
    ctx.beginPath();
    ctx.arc(500, 150, 13, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#e5c17b";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#3b4446";
    ctx.beginPath();
    ctx.arc(500, 150, 5, 0, Math.PI * 2);
    ctx.fill();

    drawCapstanBolt(500, 150, 2.5);

}

function drawCapstanHandle() { ctx.save();

    ctx.translate(500, 169);
    ctx.rotate(harbor.capstanAngle);

    const handleGradient = ctx.createLinearGradient(0, -5, 0, 5);

    handleGradient.addColorStop(0, "#f0d18b");
    handleGradient.addColorStop(0.5, "#9a713f");
    handleGradient.addColorStop(1, "#4a3728");

    ctx.fillStyle = handleGradient;
    ctx.fillRect(-88, -5, 176, 10);

    ctx.strokeStyle = "#e8c783";
    ctx.lineWidth = 2;
    ctx.strokeRect(-88, -5, 176, 10);

    [-72, 72].forEach(x => {
        ctx.fillStyle = "#354147";
        ctx.fillRect(x - 5, -9, 10, 18);

        ctx.strokeStyle = "#d8b46d";
        ctx.lineWidth = 2;
        ctx.strokeRect(x - 5, -9, 10, 18);
    });

    [-88, 88].forEach(x => {
        const gripGradient = ctx.createLinearGradient(
            x - 7, 0, x + 7, 0
        );

        gripGradient.addColorStop(0, "#352b26");
        gripGradient.addColorStop(0.5, "#a06e3d");
        gripGradient.addColorStop(1, "#352b26");

        ctx.fillStyle = gripGradient;
        ctx.fillRect(x - 8, -9, 16, 18);

        ctx.strokeStyle = "#d6b779";
        ctx.lineWidth = 2;
        ctx.strokeRect(x - 8, -9, 16, 18);

        drawCapstanBolt(x, 0, 2.5);
    });

    ctx.fillStyle = "#343e42";
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#e5c17b";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = "#d6b779";
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

}

function drawCapstanRope() { ctx.save();

    ctx.strokeStyle = "#d7b779";
    ctx.lineWidth = 3;

    for (let i = 0; i < 3; i++) {
        const y = 190 + i * 10;

        ctx.beginPath();
        ctx.ellipse(500, y, 39, 7, 0, 0, Math.PI * 2);
        ctx.stroke();
    }

    ctx.strokeStyle = "#c5a36c";
    ctx.lineWidth = 3;

    ctx.beginPath();
    ctx.moveTo(538, 211);
    ctx.quadraticCurveTo(568, 220, 592, 250);
    ctx.stroke();

    ctx.restore();

}

function drawMechanicalCapstan() { ctx.save();

    ctx.fillStyle = "rgba(8, 15, 20, 0.25)";
    ctx.beginPath();
    ctx.ellipse(500, 275, 105, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    drawCapstanBase();
    drawCapstanDrum();
    drawCapstanRope();
    drawCapstanAxle();
    drawCapstanHandle();

    ctx.fillStyle = "#25343a";
    ctx.fillRect(470, 250, 60, 12);

    ctx.strokeStyle = "#d6b779";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(470, 250, 60, 12);

    ctx.fillStyle = "#f0d18b";
    ctx.font = "700 8px Rajdhani, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("G1040 CAPSTAN", 500, 259);

    ctx.restore();

}

/* ========================================= 15. COMMIT 11 - MECHANICAL
RATCHET ========================================= */

function drawRatchetTeeth(radius, teeth) { const toothAngle = (Math.PI *
2) / teeth;

    for (let i = 0; i < teeth; i++) {
        ctx.save();
        ctx.rotate(i * toothAngle);

        const outerRadius = radius + 7;
        const innerRadius = radius - 3;

        ctx.beginPath();
        ctx.moveTo(-4, -innerRadius);
        ctx.lineTo(-5, -outerRadius);
        ctx.lineTo(5, -outerRadius);
        ctx.lineTo(4, -innerRadius);
        ctx.closePath();

        const toothGradient = ctx.createLinearGradient(
            -5, -outerRadius,
            5, -innerRadius
        );

        toothGradient.addColorStop(0, "#f1d99c");
        toothGradient.addColorStop(0.5, "#b98a49");
        toothGradient.addColorStop(1, "#64452c");

        ctx.fillStyle = toothGradient;
        ctx.fill();

        ctx.strokeStyle = "#463622";
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.restore();
    }

}

function drawRatchetWheel(x, y, radius) { ctx.save();

    ctx.translate(x, y);
    ctx.rotate(harbor.ratchetAngle);

    ctx.fillStyle = "rgba(5, 12, 17, 0.35)";
    ctx.beginPath();
    ctx.arc(3, 4, radius + 9, 0, Math.PI * 2);
    ctx.fill();

    drawRatchetTeeth(radius, CONFIG.ratchetTeeth);

    const wheelGradient = ctx.createRadialGradient(
        -radius * 0.3,
        -radius * 0.3,
        2,
        0,
        0,
        radius
    );

    wheelGradient.addColorStop(0, "#f0d99f");
    wheelGradient.addColorStop(0.35, "#c49a59");
    wheelGradient.addColorStop(0.75, "#8a6138");
    wheelGradient.addColorStop(1, "#42332a");

    ctx.fillStyle = wheelGradient;
    ctx.beginPath();
    ctx.arc(0, 0, radius - 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#edcf8c";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.strokeStyle = "#63482e";
    ctx.lineWidth = 3;

    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.69, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(54, 40, 27, 0.75)";
    ctx.lineWidth = 4;

    for (let i = 0; i < 6; i++) {
        const angle = (Math.PI * 2 / 6) * i;

        ctx.beginPath();
        ctx.moveTo(
            Math.cos(angle) * radius * 0.22,
            Math.sin(angle) * radius * 0.22
        );

        ctx.lineTo(
            Math.cos(angle) * radius * 0.66,
            Math.sin(angle) * radius * 0.66
        );

        ctx.stroke();
    }

    const hubGradient = ctx.createRadialGradient(
        -4, -4, 1,
        0, 0, radius * 0.3
    );

    hubGradient.addColorStop(0, "#f6e0a5");
    hubGradient.addColorStop(0.5, "#c39750");
    hubGradient.addColorStop(1, "#493629");

    ctx.fillStyle = hubGradient;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#f0d18b";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#26343a";
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

}

function drawRatchetPawl(x, y) { ctx.save();

    ctx.translate(x, y);
    ctx.rotate(harbor.pawlAngle);

    ctx.strokeStyle = "rgba(5, 12, 17, 0.4)";
    ctx.lineWidth = 10;
        ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-28, 27);
    ctx.stroke();

    const armGradient = ctx.createLinearGradient(0, 0, -28, 27);

    armGradient.addColorStop(0, "#e7ca89");
    armGradient.addColorStop(0.5, "#a47a43");
    armGradient.addColorStop(1, "#59412c");

    ctx.strokeStyle = armGradient;
    ctx.lineWidth = 7;

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-28, 27);
    ctx.stroke();

    ctx.strokeStyle = "rgba(255, 235, 185, 0.65)";
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.moveTo(-2, 1);
    ctx.lineTo(-27, 25);
    ctx.stroke();

    ctx.fillStyle = "#e0bc78";
    ctx.beginPath();
    ctx.arc(-28, 27, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#513b28";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#374449";
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#e5c17b";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#d9b875";
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

}

function drawRatchetMount() { ctx.save();

    ctx.fillStyle = "rgba(8, 15, 20, 0.3)";
    ctx.beginPath();
    ctx.ellipse(565, 176, 43, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    const mountGradient = ctx.createLinearGradient(0, 165, 0, 185);

    mountGradient.addColorStop(0, "#d4b477");
    mountGradient.addColorStop(0.5, "#765536");
    mountGradient.addColorStop(1, "#382c25");

    ctx.fillStyle = mountGradient;
    ctx.beginPath();
    ctx.roundRect(529, 164, 73, 18, 4);
    ctx.fill();

    ctx.strokeStyle = "#e1c17f";
    ctx.lineWidth = 2;
    ctx.stroke();

    [537, 594].forEach(x => {
        drawCapstanBolt(x, 173, 2.5);
    });

    ctx.restore();

}

function drawMechanicalRatchet() { ctx.save();

    const x = 565;
    const y = 137;

    drawRatchetMount();

    drawRatchetWheel(x, y, CONFIG.ratchetRadius);
    drawRatchetPawl(592, 111);

    const lockGlow = harbor.ratchetLock > 0.5;

    ctx.fillStyle = lockGlow ? "#79c98a" : "#d5a34e";

    ctx.beginPath();
    ctx.arc(600, 145, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(17, 28, 34, 0.85)";
    ctx.fillRect(531, 185, 68, 13);

    ctx.font = "700 8px Rajdhani, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#e8c989";

    ctx.fillText(
        lockGlow ? "RATCHET LOCKED" : "RATCHET RELEASE",
        565,
        194
    );

    ctx.restore();

}

function updateRatchet(deltaTime) { const mechanicalMultiplier =
getMechanicalMultiplier();

    harbor.ratchetAngle +=
        CONFIG.ratchetSpeed *
        mechanicalMultiplier *
        deltaTime *
        harbor.ratchetDirection;

    harbor.ratchetPulse +=
        CONFIG.ratchetLockSpeed * deltaTime;

    const toothCycle = Math.sin(harbor.ratchetPulse * 2.5);
    const engagement = harbor.ratchetLock > 0.5 ? 1 : 0;

    harbor.pawlAngle =
        -0.12 +
        toothCycle * 0.035 * engagement;

    harbor.ratchetAngle %= Math.PI * 2;

    if (harbor.ratchetAngle < 0) {
        harbor.ratchetAngle += Math.PI * 2;
    }

}

/* ========================================= 16. COMMIT 12 - ADVANCED
MECHANICAL BRAKE ========================================= */

function drawBrakeMount() { ctx.save();

    ctx.fillStyle = "rgba(5, 12, 17, 0.3)";
    ctx.fillRect(535, 226, 58, 30);

    const mountGradient = ctx.createLinearGradient(0, 226, 0, 255);

    mountGradient.addColorStop(0, "#d4b477");
    mountGradient.addColorStop(0.5, "#795735");
    mountGradient.addColorStop(1, "#382c25");

    ctx.fillStyle = mountGradient;
    ctx.fillRect(538, 225, 52, 25);

    ctx.strokeStyle = "#e1c17f";
    ctx.lineWidth = 2;
    ctx.strokeRect(538, 225, 52, 25);

    [545, 583].forEach(x => {
        drawCapstanBolt(x, 237, 2.5);
    });

    ctx.restore();

}

function drawBrakeShoe() { ctx.save();

    const pressure = harbor.brakePressure;

    ctx.translate(548, 205);

    ctx.fillStyle = "#394448";
    ctx.fillRect(-5, -13, 13, 28);

    ctx.strokeStyle = "#d4b477";
    ctx.lineWidth = 2;
    ctx.strokeRect(-5, -13, 13, 28);

    ctx.fillStyle = game.brakeEngaged ? "#c36b42" : "#7c6348";

    ctx.fillRect(-9, -10 - pressure * 2, 8, 22);

    ctx.strokeStyle = "#e4c28a";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-9, -10 - pressure * 2, 8, 22);

    ctx.fillStyle = game.brakeEngaged ? "#e3a05c" : "#8c9a91";

    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

}

function drawBrakeLever() { ctx.save();

    const pivotX = 570;
    const pivotY = 240;

    ctx.translate(pivotX, pivotY);
    ctx.rotate(harbor.brakeLeverAngle);

    ctx.strokeStyle = "rgba(5, 12, 17, 0.4)";
    ctx.lineWidth = 11;

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -43);
    ctx.stroke();

    const leverGradient = ctx.createLinearGradient(-5, 0, 5, -43);

    leverGradient.addColorStop(0, "#59432d");
    leverGradient.addColorStop(0.5, "#d9b875");
    leverGradient.addColorStop(1, "#765334");

    ctx.strokeStyle = leverGradient;
    ctx.lineWidth = 7;

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -43);
    ctx.stroke();

    ctx.fillStyle = "#49352a";
    ctx.beginPath();
    ctx.roundRect(-6, -52, 12, 15, 4);
    ctx.fill();

    ctx.strokeStyle = "#d8b875";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#394448";
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#e5c17b";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#e2c17c";
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

}

function drawMechanicalBrake() { ctx.save();

    drawBrakeMount();
    drawBrakeShoe();
    drawBrakeLever();

    ctx.fillStyle = "rgba(17, 28, 34, 0.9)";
    ctx.fillRect(598, 224, 88, 25);

    ctx.strokeStyle = "#b99355";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(598, 224, 88, 25);

    ctx.font = "700 9px Rajdhani, sans-serif";
    ctx.textAlign = "center";

    ctx.fillStyle = game.brakeEngaged
        ? "#e5a36d"
        : "#8fd0a0";

    ctx.fillText(
        game.brakeEngaged ? "BRAKE ENGAGED" : "BRAKE RELEASED",
        642,
        240
    );

    ctx.restore();

}

function updateMechanicalBrake(deltaTime) { const targetAngle =
game.brakeEngaged ? -0.65 : 0;

    const targetPressure = game.brakeEngaged
        ? CONFIG.brakeShoePressure
        : 0;

    const smoothing = Math.min(
        1,
        CONFIG.brakeLeverSpeed * deltaTime
    );

    harbor.brakeLeverAngle +=
        (targetAngle - harbor.brakeLeverAngle) * smoothing;

    harbor.brakePressure +=
        (targetPressure - harbor.brakePressure) * smoothing;

    harbor.brakePulse += deltaTime;

    harbor.brakePressure = clamp(
        harbor.brakePressure,
        0,
        CONFIG.brakeShoePressure
    );

}

function toggleMechanicalBrake() { if ( game.state !== "running" &&
game.state !== "paused" ) { return; }
    if (game.safetyLock && game.brakeEngaged) return;

    game.brakeEngaged = !game.brakeEngaged;

    console.log(
        game.brakeEngaged
            ? "Mechanical Brake Engaged"
            : "Mechanical Brake Released"
    );

    updateHUD();

}

/* ========================================= 17. COMMIT 13 - MECHANICAL
CONTROL PANEL ========================================= */

function drawMechanicalControlPanel() { ctx.save();

    const x = 20;
    const y = 20;
    const width = 190;
    const height = 125;

    ctx.fillStyle = "rgba(5, 12, 17, 0.45)";
    ctx.fillRect(x + 4, y + 5, width, height);

    const panelGradient = ctx.createLinearGradient(
        x, y, x, y + height
    );

    panelGradient.addColorStop(0, "#46545a");
    panelGradient.addColorStop(0.5, "#29383e");
    panelGradient.addColorStop(1, "#17262e");

    ctx.fillStyle = panelGradient;
    ctx.fillRect(x, y, width, height);

    ctx.strokeStyle = "#c9a568";
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, width, height);

    ctx.fillStyle = "#e8c989";
    ctx.font = "700 12px Rajdhani, sans-serif";
    ctx.textAlign = "left";

    ctx.fillText(
        "MECHANICAL CONTROL",
        x + 10,
        y + 17
    );

    ctx.strokeStyle = "rgba(218, 188, 127, 0.5)";
    ctx.lineWidth = 1;

    ctx.beginPath();
    ctx.moveTo(x + 10, y + 24);
    ctx.lineTo(x + width - 10, y + 24);
    ctx.stroke();

    const power = getPowerSettings();

    ctx.fillStyle = "#d9bd82";
    ctx.font = "700 10px Rajdhani, sans-serif";

    ctx.fillText("ENGINE POWER", x + 12, y + 43);

    ctx.fillStyle = "#ffffff";
    ctx.font = "700 15px Rajdhani, sans-serif";

    ctx.fillText(power.name, x + 12, y + 62);

    // Power indicator bars.
    for (let i = 0; i < CONFIG.powerLevels.length; i++) {
        const barX = x + 12 + i * 28;
        const active = i <= game.powerLevel;
                ctx.fillStyle = active ? "#d8ad5d" : "#34434a";
        ctx.fillRect(barX, y + 75, 21, 7);

        ctx.strokeStyle = "#9d8257";
        ctx.lineWidth = 1;
        ctx.strokeRect(barX, y + 75, 21, 7);
    }

    // Throttle housing.
    ctx.fillStyle = "#111e25";
    ctx.fillRect(x + 137, y + 38, 38, 76);

    ctx.strokeStyle = "#c5a36b";
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 137, y + 38, 38, 76);

    const leverPositions = [
        y + 101,
        y + 83,
        y + 65,
        y + 47
    ];

    ctx.strokeStyle = "#b8a27b";
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(x + 156, y + 43);
    ctx.lineTo(x + 156, y + 108);
    ctx.stroke();

    const leverY = leverPositions[game.powerLevel];

    ctx.save();

    ctx.translate(x + 156, leverY);
    ctx.rotate(harbor.controlLeverAngle);

    ctx.strokeStyle = "#f1d08c";
    ctx.lineWidth = 5;

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-12, -10);
    ctx.stroke();

    ctx.fillStyle = "#d5a85e";
    ctx.beginPath();
    ctx.arc(-12, -10, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#fff0c4";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.restore();

    ctx.fillStyle = game.brakeEngaged
        ? "#e28b61"
        : "#82c995";

    ctx.font = "700 10px Rajdhani, sans-serif";

    ctx.fillText(
        game.brakeEngaged ? "BRAKE ACTIVE" : "BRAKE RELEASED",
        x + 12,
        y + 105
    );

    ctx.restore();

}

function updateMechanicalControls(deltaTime) { const targetAngle =
-0.35 + game.powerLevel * 0.23;

    const smoothing = Math.min(
        1,
        CONFIG.controlLeverSpeed * deltaTime
    );

    harbor.controlLeverAngle +=
        (targetAngle - harbor.controlLeverAngle) * smoothing;

}

/* ========================================= 17A. COMMIT 14 - MECHANICAL
CLUTCH ASSEMBLY ========================================= */

function drawClutchPlate(x, y, radius, rotation, engaged) { ctx.save();
ctx.translate(x, y); ctx.rotate(rotation);

    const plateGradient = ctx.createRadialGradient(
        0, 0, radius * 0.2,
        0, 0, radius
    );

    plateGradient.addColorStop(0, "#d9bd82");
    plateGradient.addColorStop(0.65, "#80613d");
    plateGradient.addColorStop(1, "#29353a");

    ctx.fillStyle = plateGradient;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = engaged ? "#e8c987" : "#879397";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.strokeStyle = "rgba(27, 36, 39, 0.85)";
    ctx.lineWidth = 3;

    for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * (radius * 0.42), Math.sin(angle) * (radius * 0.42));
        ctx.lineTo(Math.cos(angle) * (radius * 0.86), Math.sin(angle) * (radius * 0.86));
        ctx.stroke();
    }

    ctx.fillStyle = "#29343a";
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.28, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#e6c783";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();

}

function drawMechanicalClutch() { ctx.save();

    const x = 635;
    const y = 305;
    const engagement = getClutchMultiplier();
    const separation = 5 + (1 - engagement) * 17;
    const rotation = harbor.gearTrainAngle * 0.7;
    const engaged = game.clutchEngaged;

    // Shadow and support bracket.
    ctx.fillStyle = "rgba(5, 12, 17, 0.28)";
    ctx.fillRect(x - 51, y + 27, 102, 12);

    const mount = ctx.createLinearGradient(x, y + 20, x, y + 38);
    mount.addColorStop(0, "#d4b477");
    mount.addColorStop(1, "#4a392b");
    ctx.fillStyle = mount;
    ctx.fillRect(x - 48, y + 20, 96, 13);
    ctx.strokeStyle = "#e0c184";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x - 48, y + 20, 96, 13);

    // Transmission shaft.
    ctx.strokeStyle = "#b7a17a";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(x - 62, y);
    ctx.lineTo(x + 62, y);
    ctx.stroke();

    ctx.strokeStyle = "#f0d79d";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 62, y - 2);
    ctx.lineTo(x + 62, y - 2);
    ctx.stroke();

    // Two friction plates move together as the clutch engages.
    drawClutchPlate(x - separation, y, 24, rotation, engaged);
    drawClutchPlate(x + separation, y, 24, -rotation, engaged);

    // Engagement glow communicates torque transfer.
    if (engagement > 0.03) {
        ctx.globalAlpha = 0.15 + engagement * 0.45;
        ctx.strokeStyle = "#e6bd70";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x, y, 32, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * engagement);
        ctx.stroke();
        ctx.globalAlpha = 1;
    }

    // Compact clutch status plate.
    ctx.fillStyle = "rgba(17, 28, 34, 0.92)";
    ctx.fillRect(x - 54, y + 43, 108, 31);
    ctx.strokeStyle = "#b99355";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x - 54, y + 43, 108, 31);

    ctx.textAlign = "center";
    ctx.font = "700 10px Rajdhani, sans-serif";
    ctx.fillStyle = engaged ? "#8fd0a0" : "#e5a36d";
    ctx.fillText(engaged ? "CLUTCH ENGAGED" : "CLUTCH RELEASED", x, y + 56);

    ctx.font = "600 9px Rajdhani, sans-serif";
    ctx.fillStyle = "#e8c989";
    ctx.fillText(`TORQUE ${Math.round(engagement * 100)}%`, x, y + 68);

    ctx.restore();

}

/* ========================================= 18. CARGO BARGE RENDERING
========================================= */

function drawBargeReflection(barge, x, y) { ctx.save(); ctx.globalAlpha
= 0.16;

    const reflectionGradient = ctx.createLinearGradient(
        0, y, 0, y + barge.height + 30
    );

    reflectionGradient.addColorStop(0, "#172d39");
    reflectionGradient.addColorStop(1, "rgba(15, 35, 48, 0)");

    ctx.fillStyle = reflectionGradient;

    ctx.beginPath();
    ctx.moveTo(x + 10, y + 5);
    ctx.lineTo(x + barge.width - 10, y + 5);
    ctx.lineTo(x + barge.width - 27, y + barge.height + 25);
    ctx.lineTo(x + 28, y + barge.height + 25);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "rgba(218, 202, 166, 0.24)";
    ctx.lineWidth = 2;

    for (let i = 0; i < 5; i++) {
        const rx = x + 24 + i * 29;
        const ry = y + barge.height + 8 + (i % 2) * 7;

        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + 15, ry + 2);
        ctx.stroke();
    }

    ctx.restore();

}

function drawCargoCrate(crate, x, y) { const cx = x + crate.x; const cy
= y + crate.y;

    ctx.fillStyle = "rgba(10, 20, 25, 0.28)";
    ctx.fillRect(cx + 3, cy + 4, crate.w, crate.h);

    const crateGradient = ctx.createLinearGradient(
        cx, cy, cx + crate.w, cy
    );

    crateGradient.addColorStop(0, crate.color);
    crateGradient.addColorStop(0.5, "#c09259");
    crateGradient.addColorStop(1, "#68472f");

    ctx.fillStyle = crateGradient;
    ctx.fillRect(cx, cy, crate.w, crate.h);

    ctx.fillStyle = "rgba(235, 194, 132, 0.55)";
    ctx.fillRect(cx, cy, crate.w, 4);

    ctx.strokeStyle = "rgba(48, 34, 23, 0.58)";
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(cx + crate.w * 0.32, cy + 5);
    ctx.lineTo(cx + crate.w * 0.32, cy + crate.h - 3);
    ctx.moveTo(cx + crate.w * 0.68, cy + 5);
    ctx.lineTo(cx + crate.w * 0.68, cy + crate.h - 3);
    ctx.stroke();

    ctx.fillStyle = "rgba(49, 39, 29, 0.38)";
    ctx.fillRect(cx + 2, cy + crate.h * 0.48, crate.w - 4, 4);

    ctx.fillStyle = "#d0b47e";

    [
        [cx + 4, cy + 5],
        [cx + crate.w - 6, cy + 5],
        [cx + 4, cy + crate.h - 6],
        [cx + crate.w - 6, cy + crate.h - 6]
    ].forEach(([px, py]) => {
        ctx.beginPath();
        ctx.arc(px, py, 1.5, 0, Math.PI * 2);
        ctx.fill();
    });

}

function drawBargeWake(barge, x, y, movement) { ctx.save();

    const wakeStrength = Math.abs(movement);

    ctx.globalAlpha = clamp(
        CONFIG.bargeWakeOpacity + wakeStrength * 0.015,
        0.1,
        0.3
    );

    ctx.strokeStyle = "#d7e5d9";
    ctx.lineWidth = 1.5;

    const direction = movement >= 0 ? -1 : 1;

    for (let i = 0; i < 4; i++) {
        const offsetY = i * 5;

        const startX = movement >= 0
            ? x + barge.width - 8
            : x + 8;

        const endX = startX + direction * (22 + i * 7);

        ctx.beginPath();

        ctx.moveTo(
            startX,
            y + barge.height + 7 + offsetY
        );

        ctx.quadraticCurveTo(
            startX + direction * 12,
            y + barge.height + 3 + offsetY,
            endX,
            y + barge.height + 8 + offsetY
        );

        ctx.stroke();
    }

    ctx.restore();

}

function getBargeMovement(barge) { const bob = Math.sin(
harbor.waterOffset * 0.035 + barge.phase ) * CONFIG.bargeBobStrength;

    const sway =
        Math.sin(
            harbor.waterOffset * 0.018 + barge.phase
        ) * barge.drift * 8;

    const travel =
        Math.sin(
            game.elapsedTime * barge.moveSpeed +
            barge.movePhase
        ) * barge.moveRange;

    const current =
        Math.sin(
            harbor.currentOffset +
            barge.phase
        ) * 4 * barge.currentFactor;

    const x = barge.x + sway + travel + current;
    const y = barge.baseY + bob;

    const movement =
        Math.cos(
            game.elapsedTime * barge.moveSpeed +
            barge.movePhase
        ) * barge.moveRange * barge.moveSpeed;

    return { x, y, movement };

}

function drawCargoBarge(barge) { const movement =
getBargeMovement(barge);

    const x = movement.x;
    const y = movement.y;

    ctx.save();

    ctx.fillStyle = "rgba(8, 20, 29, 0.28)";

    ctx.beginPath();
    ctx.ellipse(
        x + barge.width * 0.5,
        y + barge.height + 5,
        barge.width * 0.48,
        10,
        0,
        0,
        Math.PI * 2
    );
    ctx.fill();

    drawBargeReflection(barge, x, y);

    drawBargeWake(
        barge,
        x,
        y,
                movement.movement
    );

    const hullGradient = ctx.createLinearGradient(
        x,
        y,
        x,
        y + barge.height
    );

    hullGradient.addColorStop(0, "#79543a");
    hullGradient.addColorStop(0.42, "#4d392e");
    hullGradient.addColorStop(1, "#252d32");

    ctx.fillStyle = hullGradient;

    ctx.beginPath();
    ctx.moveTo(x + 4, y);
    ctx.lineTo(x + barge.width - 4, y);
    ctx.lineTo(x + barge.width - 22, y + barge.height);
    ctx.lineTo(x + 22, y + barge.height);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "#d0a66a";
    ctx.lineWidth = 4;

    ctx.beginPath();
    ctx.moveTo(x + 5, y + 1);
    ctx.lineTo(x + barge.width - 5, y + 1);
    ctx.stroke();

    ctx.strokeStyle = "rgba(220, 177, 112, 0.34)";
    ctx.lineWidth = 1.5;

    for (let i = 1; i <= 4; i++) {
        const px = x + 20 + i * ((barge.width - 40) / 5);

        ctx.beginPath();
        ctx.moveTo(px, y + 8);
        ctx.lineTo(px - 5, y + barge.height - 8);
        ctx.stroke();
    }

    ctx.fillStyle = "#b18a58";
    ctx.fillRect(x + 13, y - 5, barge.width - 26, 8);

    ctx.strokeStyle = "rgba(53, 39, 27, 0.65)";
    ctx.lineWidth = 1;

    for (
        let px = x + 20;
        px < x + barge.width - 15;
        px += 18
    ) {
        ctx.beginPath();
        ctx.moveTo(px, y - 4);
        ctx.lineTo(px, y + 2);
        ctx.stroke();
    }

    barge.cargo.forEach(crate => {
        drawCargoCrate(crate, x, y);
    });

    ctx.strokeStyle = "#d0b47e";
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(x + 13, y + 7);

    ctx.quadraticCurveTo(
        x - 2,
        y + 20,
        x + 8,
        y + 28
    );

    ctx.stroke();

    ctx.fillStyle = "#d2b078";

    [x + 17, x + barge.width - 17].forEach(px => {
        ctx.beginPath();
        ctx.arc(px, y + 5, 3, 0, Math.PI * 2);
        ctx.fill();
    });

    ctx.fillStyle = "rgba(20, 29, 34, 0.82)";
    ctx.fillRect(
        x + barge.width * 0.5 - 34,
        y + barge.height - 20,
        68,
        12
    );

    ctx.fillStyle = "#e4c58b";
    ctx.font = "700 8px Rajdhani, sans-serif";
    ctx.textAlign = "center";

    ctx.fillText(
        `BARGE ${String(barge.id).padStart(2, "0")}`,
        x + barge.width * 0.5,
        y + barge.height - 11
    );

    ctx.strokeStyle = "rgba(204, 224, 218, 0.42)";
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.moveTo(x + 25, y + barge.height + 2);

    ctx.quadraticCurveTo(
        x + barge.width * 0.5,
        y + barge.height + 7 +
        Math.sin(
            harbor.waterOffset * 0.04 + barge.phase
        ) * 2,
        x + barge.width - 25,
        y + barge.height + 2
    );

    ctx.stroke();

    if (game.selectedBargeIndex === barge.id - 1 && !barge.delivered && game.state === "running") {
        ctx.strokeStyle = "rgba(245, 211, 139, 0.9)";
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 3, y - 49, barge.width - 6, barge.height + 53);
    }

    if (barge.delivered) {
        ctx.fillStyle = "rgba(22, 45, 38, 0.72)";
        ctx.fillRect(x + 28, y + 8, barge.width - 56, 22);
        ctx.fillStyle = "#a8e0b5";
        ctx.font = "700 11px Rajdhani, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("DELIVERED", x + barge.width * 0.5, y + 23);
    }

    ctx.restore();

}

function drawCargoBarges() { [...barges] .sort((a, b) => a.baseY -
b.baseY) .forEach(drawCargoBarge); }

/* ========================================= 19. DECORATIVE GEAR
========================================= */

function drawGear(x, y, radius, angle) { ctx.save(); ctx.translate(x,
y); ctx.rotate(angle);

    ctx.fillStyle = "#a77b3e";

    for (let i = 0; i < 12; i++) {
        ctx.save();
        ctx.rotate((Math.PI * 2 / 12) * i);

        ctx.fillRect(
            -radius * 0.12,
            -radius * 1.12,
            radius * 0.24,
            radius * 0.28
        );

        ctx.restore();
    }

    ctx.strokeStyle = "#d6a84f";
    ctx.lineWidth = radius * 0.15;

    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.85, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#263746";
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.55, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#d6a84f";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = "#e5c17b";
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

}

/* ========================================= 20. ADVANCED GEAR SYSTEM
========================================= */

function drawPrecisionGear(x, y, radius, teeth, angle, color) {
ctx.save();

    ctx.translate(x, y);
    ctx.rotate(angle);

    const innerRadius = radius * 0.76;
    const toothDepth = radius * 0.20;
    const toothAngle = (Math.PI * 2) / teeth;

    ctx.fillStyle = "rgba(5, 12, 17, 0.35)";
    ctx.beginPath();
    ctx.arc(3, 4, radius + toothDepth, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < teeth; i++) {
        ctx.save();
        ctx.rotate(i * toothAngle);

        const halfWidth = toothAngle * 0.29;

        ctx.fillStyle = color;

        ctx.beginPath();

        ctx.moveTo(
            Math.cos(-halfWidth) * innerRadius,
            Math.sin(-halfWidth) * innerRadius
        );

        ctx.lineTo(
            Math.cos(-halfWidth) * (radius + toothDepth),
            Math.sin(-halfWidth) * (radius + toothDepth)
        );

        ctx.lineTo(
            Math.cos(halfWidth) * (radius + toothDepth),
            Math.sin(halfWidth) * (radius + toothDepth)
        );

        ctx.lineTo(
            Math.cos(halfWidth) * innerRadius,
            Math.sin(halfWidth) * innerRadius
        );

        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = "#463722";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.restore();
    }

    const metalGradient = ctx.createRadialGradient(
        -radius * 0.3,
        -radius * 0.3,
        2,
        0,
        0,
        radius
    );

    metalGradient.addColorStop(0, "#f0d18b");
    metalGradient.addColorStop(0.45, color);
    metalGradient.addColorStop(1, "#493a2b");

    ctx.fillStyle = metalGradient;
    ctx.beginPath();
    ctx.arc(0, 0, innerRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#e8c783";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#28363b";

    for (let i = 0; i < 6; i++) {
        const holeAngle = (Math.PI * 2 / 6) * i;

        const hx = Math.cos(holeAngle) * radius * 0.49;
        const hy = Math.sin(holeAngle) * radius * 0.49;

        ctx.beginPath();
        ctx.arc(hx, hy, radius * 0.105, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "#d1ad6c";
        ctx.lineWidth = 1.5;
        ctx.stroke();
    }

    const hubGradient = ctx.createRadialGradient(
        -4, -4, 1,
        0, 0, radius * 0.3
    );

    hubGradient.addColorStop(0, "#f5dda0");
    hubGradient.addColorStop(0.5, "#a47a43");
    hubGradient.addColorStop(1, "#40372d");

    ctx.fillStyle = hubGradient;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.29, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#e7c47e";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#26343a";
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.11, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#e5c17b";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.restore();

}

function drawGearTrain() { ctx.save();

    const plateGradient = ctx.createLinearGradient(
        0, 165, 0, 267
    );

    plateGradient.addColorStop(0, "#566065");
    plateGradient.addColorStop(0.5, "#303c40");
    plateGradient.addColorStop(1, "#1e292e");

    ctx.fillStyle = plateGradient;

    ctx.beginPath();
    ctx.roundRect(605, 176, 166, 91, 8);
    ctx.fill();

    ctx.strokeStyle = "#c49a59";
    ctx.lineWidth = 3;
    ctx.stroke();

    [
        [615, 185],
        [760, 185],
        [615, 258],
        [760, 258]
    ].forEach(([x, y]) => {
        drawCapstanBolt(x, y, 3);
    });

    drawPrecisionGear(
        630,
        220,
        24,
        16,
        harbor.gearTrainAngle,
        "#bd914e"
    );

    drawPrecisionGear(
        677,
        220,
        23,
        16,
        -harbor.gearTrainAngle,
        "#a8a08a"
    );

    drawPrecisionGear(
        723,
        220,
        23,
        16,
        harbor.gearTrainAngle,
        "#c49a59"
    );

    ctx.fillStyle = "#f0d18b";
    ctx.font = "700 9px Rajdhani, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("SYNCHRONISED GEAR TRAIN", 688, 258);

    ctx.restore();

}

/* ========================================= 21. HARBOR DECORATIONS
========================================= */

function drawDecorations() { for (let i = 0; i < 3; i++) { const x =
120 + i * 340; const y = 370 + (i % 2) * 55;

        ctx.fillStyle = "#172a35";

        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 100, y);
        ctx.lineTo(x + 82, y + 19);
        ctx.lineTo(x + 18, y + 19);
        ctx.closePath();
                ctx.fill();

        ctx.strokeStyle = "#d0b27c";
        ctx.lineWidth = 3;

        ctx.beginPath();
        ctx.moveTo(x + 48, y);
        ctx.lineTo(x + 48, y - 52);
        ctx.stroke();

        ctx.fillStyle = "#d9c7a1";

        ctx.beginPath();
        ctx.moveTo(x + 48, y - 47);
        ctx.lineTo(x + 82, y - 12);
        ctx.lineTo(x + 48, y - 12);
        ctx.closePath();
        ctx.fill();
    }

    drawGear(920, 470, 43, harbor.gearAngle);
    drawGear(70, 465, 30, -harbor.gearAngle * 1.3);

    drawText(
        "CLOCKWORK HARBOR",
        500,
        345,
        17,
        "rgba(255, 232, 181, 0.8)",
        "center"
    );

}

/* =========================================
   PREMIUM ATMOSPHERE - CINEMATIC HARBOR
========================================= */

function drawAtmosphere() {
    const t = game.elapsedTime;
    ctx.save();

    // Soft moving sun rays over the distant harbor.
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = 0.075;
    for (let i = 0; i < 4; i++) {
        const drift = Math.sin(t * 0.12 + i * 1.7) * 24;
        const ray = ctx.createLinearGradient(650 + i * 55 + drift, 70, 500 + i * 80, 330);
        ray.addColorStop(0, "rgba(255, 224, 164, 0.42)");
        ray.addColorStop(1, "rgba(255, 224, 164, 0)");
        ctx.fillStyle = ray;
        ctx.beginPath();
        ctx.moveTo(650 + i * 55 + drift, 70);
        ctx.lineTo(700 + i * 75, 70);
        ctx.lineTo(540 + i * 90, 330);
        ctx.lineTo(480 + i * 75, 330);
        ctx.closePath();
        ctx.fill();
    }
    ctx.restore();

    // Subtle animated mist along the skyline and waterline.
    const mist = ctx.createLinearGradient(0, 240, 0, 355);
    mist.addColorStop(0, "rgba(213, 205, 180, 0)");
    mist.addColorStop(0.55, "rgba(213, 205, 180, 0.055)");
    mist.addColorStop(1, "rgba(213, 205, 180, 0)");
    ctx.fillStyle = mist;
    ctx.fillRect(0, 235, GAME_WIDTH, 125);

    // Floating harbor motes, anchored to time for smooth frame-to-frame motion.
    for (let i = 0; i < 22; i++) {
        const x = (i * 173 + Math.sin(t * 0.18 + i) * 18 + t * (3 + i % 3)) % GAME_WIDTH;
        const y = 120 + ((i * 47 + Math.sin(t * 0.32 + i * 2) * 13) % 270);
        const pulse = 0.18 + (0.5 + 0.5 * Math.sin(t * 1.3 + i)) * 0.28;
        ctx.globalAlpha = pulse;
        ctx.fillStyle = i % 4 === 0 ? "#f3d58a" : "#d8e2dc";
        ctx.beginPath();
        ctx.arc(x, y, i % 5 === 0 ? 1.6 : 0.85, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Warm edge lighting and a restrained cinematic vignette.
    const vignette = ctx.createRadialGradient(500, 270, 170, 500, 280, 650);
    vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
    vignette.addColorStop(0.72, "rgba(4, 10, 15, 0.07)");
    vignette.addColorStop(1, "rgba(3, 8, 13, 0.34)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // Fine inset brass frame.
    ctx.strokeStyle = "rgba(224, 190, 125, 0.24)";
    ctx.lineWidth = 1;
    ctx.strokeRect(5.5, 5.5, GAME_WIDTH - 11, GAME_HEIGHT - 11);
    ctx.restore();
}

/* ========================================= 22. COMPLETE SCENE
RENDERING ========================================= */

function render() { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    if (settings.fx && (game.safetyFlash > 0 || game.chainTension > 92)) ctx.translate((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4);

    drawSky();
    drawHarbor();
    drawWater();
    drawDock();

    // Commit 13: Mechanical control panel.
    if (!isCompact()) drawMechanicalControlPanel();

    // Commit 09: Anchor chains.
    drawAnchorChains();

    // Mechanical capstan.
    drawMechanicalCapstan();

    // Commit 12: Mechanical brake.
    drawMechanicalBrake();

    // Commit 14: Mechanical clutch and torque transmission.
    drawMechanicalClutch();

    // Commit 15: Flywheel energy storage and momentum system.
    drawFlywheel();

    // Commit 11: Mechanical ratchet.
    drawMechanicalRatchet();

    // Advanced gear system.
    drawGearTrain();

    // Commit 10: Cargo barges.
    drawCargoBarges();

    drawDecorations();
    drawAtmosphere();
    drawEffects();

    if (!isCompact()) drawMaintenancePanel();
    if (!isCompact()) drawSafetyInterlockPanel();
    if (!isCompact()) drawOperationalPanel();
    if (!isCompact()) drawHaulPrompt();
    drawEmergencyBanner();
    drawMissionBanner();

}

/* ========================================= 23. GAME HUD UPDATES
========================================= */

function updateHUD() { $("score").textContent =
String(game.score).padStart(4, "0");

    $("timer").textContent =
        formatTime(game.elapsedTime);

    $("level").textContent = String(game.level).padStart(2, "0");
    const missionBadge = $("missionBadge");
    if (missionBadge) missionBadge.textContent = String(game.level).padStart(2, "0");

    $("barges").textContent =
        `${String(game.bargesDelivered).padStart(2, "0")} / ${CONFIG.targetBarges}`;

    const progressPercent = Math.round((game.bargesDelivered / CONFIG.targetBarges) * 100);
    const progressText = $("progressText");
    const progressBar = $("progressBar");
    if (progressText) progressText.textContent = `${progressPercent}%`;
    if (progressBar) progressBar.style.width = `${progressPercent}%`;

    const currentStatus = $("currentStatus");
    if (currentStatus) currentStatus.textContent = game.weatherSeverity > 0.72 ? "ROUGH" : game.weatherSeverity > 0.48 ? "SHIFTING" : "STABLE";

    const springStatus = $("springStatus");
    if (springStatus) springStatus.textContent = game.flywheelSpeed > 0.72 ? "CHARGED" : game.flywheelSpeed > 0.18 ? "BUILDING" : "NORMAL";

    $("capstanStatus").textContent =
        game.safetyLock ? "SAFETY LOCK" :
        game.state === "running" ? (game.hauling ? "HAULING" : "ACTIVE") : game.state.toUpperCase();

    let chainStatus = "READY";

    if (game.state === "running") {
        chainStatus = "MOVING";
    } else if (game.state === "paused") {
        chainStatus = "PAUSED";
    }

    $("chainStatus").textContent = chainStatus;

    // Commit 11: Ratchet status.
    const ratchetStatus = $("ratchetStatus");

    if (ratchetStatus) {
        ratchetStatus.textContent =
            game.state === "running"
                ? "LOCKED"
                : game.state === "paused"
                    ? "PAUSED"
                    : "IDLE";
    }

    // Commit 12: Brake status.
    const brakeStatus = $("brakeStatus");

    if (brakeStatus) {
        brakeStatus.textContent =
            game.brakeEngaged ? "ENGAGED" : "RELEASED";
    }

    // Commit 13: Power status.
    const powerStatus = $("powerStatus");

    if (powerStatus) {
        powerStatus.textContent = getPowerSettings().name;
    }

    // Commit 14: Clutch status (optional HUD element).
    const clutchStatus = $("clutchStatus");

    if (clutchStatus) {
        clutchStatus.textContent = game.clutchEngaged
            ? `ENGAGED ${Math.round(game.clutchEngagement * 100)}%`
            : `RELEASED ${Math.round(game.clutchEngagement * 100)}%`;
    }

    // Commit 15: Optional flywheel status element.
    const flywheelStatus = $("flywheelStatus");

    if (flywheelStatus) {
        flywheelStatus.textContent = `${game.flywheelEnergy}% ENERGY`;
    }

    const loadStatus = $("loadStatus");
    if (loadStatus) loadStatus.textContent = `${Math.round(game.chainTension)}%`;

    const deliveryStatus = $("deliveryStatus");
    if (deliveryStatus) deliveryStatus.textContent = `${game.bargesDelivered}/${CONFIG.targetBarges}`;

    const haulStatus = $("haulStatus");
    if (haulStatus) haulStatus.textContent = game.overload
        ? "OVERLOAD"
        : game.hauling
            ? `${Math.round(game.haulProgress * 100)}%`
            : "STANDBY";

    const conditionStatus = $("conditionStatus");
    if (conditionStatus) conditionStatus.textContent = `${Math.round(game.machineCondition)}%`;

    const engineStatus = $("engineStatus");

    if (engineStatus) {
        engineStatus.textContent =
            game.state !== "running"
                ? game.state.toUpperCase()
                : game.brakeEngaged
                    ? "BRAKED"
                    : !game.clutchEngaged && game.clutchEngagement < 0.05
                    ? "CLUTCH OPEN"
                    : game.powerLevel === 0
                        ? "IDLE"
                        : "RUNNING";
    }

}

function setMissionOverlay(kicker, title, description, buttonLabel, hint) {
    const kickerEl = $("overlayKicker");
    const titleEl = $("overlayTitle");
    const descriptionEl = $("overlayDescription");
    const hintEl = $("overlayHint");
    if (kickerEl) kickerEl.textContent = kicker;
    if (titleEl) titleEl.innerHTML = title;
    if (descriptionEl) descriptionEl.textContent = description;
    if (hintEl) hintEl.textContent = hint;
    startBtn.innerHTML = `<span>▶</span> ${buttonLabel}`;
    startOverlay.classList.remove("hidden");
    pauseOverlay.classList.add("hidden");
}
function advanceCampaign() {

    // Level 2 cannot be entered without completing Level 1.
    if (game.level < 2 && !settings.level1Completed) {
        return;
    }

    if (game.level < 2) {

        game.level++;

        applyLevelSettings();
        restartGame();

        setMissionOverlay(
            "G1040 • HARBOR AUTHORITY",
            "SECTOR 0" + game.level + "<br><em>HIGH TIDE.</em>",
            "The second harbor sector brings stronger currents and a tighter operating envelope. Manage power, tension and machine condition carefully.",
            "START LEVEL 0" + game.level,
            "LEVEL 0" + game.level + " • ADVANCED OPERATIONS"
        );

    } else {

        game.level = 1;

        applyLevelSettings();
        restartGame();
    }
}

/* ========================================= 24. START GAME
========================================= */

function startGame() { if (game.state !== "ready") return;

    game.state = "running";
    game.lastFrame = performance.now();

    if (startOverlay) {
        startOverlay.classList.add("hidden");
    }

    if (pauseOverlay) {
        pauseOverlay.classList.add("hidden");
    }

    pauseBtn.textContent = "⏸ PAUSE";

    updateHUD();

}

/* ========================================= 25. PAUSE GAME
========================================= */

function pauseGame() { if (game.state !== "running") return;

    game.state = "paused";

    if (pauseOverlay) {
        pauseOverlay.classList.remove("hidden");
    }

    pauseBtn.textContent = "▶ RESUME";

    updateHUD();

}

/* ========================================= 26. RESUME GAME
========================================= */

function resumeGame() { if (game.state !== "paused") return;

    game.state = "running";
    game.lastFrame = performance.now();

    if (pauseOverlay) {
        pauseOverlay.classList.add("hidden");
    }

    pauseBtn.textContent = "⏸ PAUSE";

    updateHUD();

}

/* ========================================= 27. RESTART GAME
========================================= */

function restartGame() { applyLevelSettings(); game.state = "ready"; game.score = 0;
game.elapsedTime = 0; game.deltaTime = 0; game.lastFrame = 0; game.fps =
0; game.frameCount = 0; game.fpsTimer = 0;

    // Commit 12: Reset brake.
    game.brakeEngaged = false;

    // Commit 13: Reset power control.
    game.powerLevel = 2;

    // Commit 14: Reset clutch to fully engaged.
    game.clutchEngaged = true;
    game.clutchEngagement = 1;

    // Commit 15: Reset stored flywheel momentum.
    game.flywheelSpeed = 0;
    game.flywheelEnergy = 0;

    // Final systems: reset mission, cargo, load and weather.
    game.anchorLoad = 0;
    game.chainTension = 0;
    game.weatherSeverity = 0.35;
    game.hauling = false;
    game.haulProgress = 0;
    game.selectedBargeIndex = 0;
    game.bargesDelivered = 0;
    game.missionBonus = 0;
    game.overload = false;
    game.bestTension = 0;
    game.machineCondition = 100;
    game.maintenanceCount = 0;
    game.maintenanceFlash = 0;
    game.maintenanceMessage = "MACHINE OPTIMAL";
    game.emergencyActive = false;
    game.safetyLock = false;
    game.emergencyReason = "";
    game.emergencyCount = 0;
    game.safetyFlash = 0;
    barges.forEach((barge) => { barge.delivered = false; });

    harbor.waterOffset = 0;
    harbor.gearAngle = 0;
    harbor.lightAngle = 0;
    harbor.capstanAngle = 0;
    harbor.gearTrainAngle = 0;
    harbor.flywheelAngle = 0;

    // Commit 09: Reset anchor chain.
    harbor.chainOffset = 0;
    harbor.chainSway = 0;

    // Commit 10: Reset water current.
    harbor.currentOffset = 0;

    // Commit 11: Reset ratchet.
    harbor.ratchetAngle = 0;
    harbor.pawlAngle = 0;
    harbor.ratchetLock = 1;
    harbor.ratchetDirection = 1;
    harbor.ratchetPulse = 0;

    // Commit 12: Reset brake animation.
    harbor.brakeLeverAngle = 0;
    harbor.brakePressure = 0;
    harbor.brakePulse = 0;

    // Commit 13: Reset throttle animation.
    harbor.controlLeverAngle = 0;
    harbor.tensionPulse = 0;
    harbor.windOffset = 0;

    if (startOverlay) {
        startOverlay.classList.remove("hidden");
    }

    if (pauseOverlay) {
        pauseOverlay.classList.add("hidden");
    }

    pauseBtn.textContent = "⏸ PAUSE";
    setMissionOverlay(
        game.level === 1 ? "G1040 • HARBOR AUTHORITY" : "G1040 • ADVANCED HARBOR AUTHORITY",
        game.level === 1 ? "THE MACHINERY<br><em>AWAITS.</em>" : "SECTOR 0" + game.level + "<br><em>HIGH TIDE.</em>",
        game.level === 1 ? "Bring the clockwork harbor to life. Check your systems, manage the load and deliver every barge safely." : "Stronger currents and a tighter operating envelope await. Balance the machinery and deliver every barge safely.",
        game.level === 1 ? "START MISSION" : "START LEVEL 0" + game.level,
        game.level === 1 ? "PRESS ENTER TO BEGIN" : "LEVEL 0" + game.level + " • ADVANCED OPERATIONS"
    );

    updateHUD();
    render();

}

/* ========================================= 28. SOUND SETTING
========================================= */

function toggleSound() { game.soundEnabled = !game.soundEnabled;

    soundBtn.textContent = game.soundEnabled
        ? "♫ SOUND ON"
        : "♫ SOUND OFF";

    soundBtn.setAttribute(
        "aria-pressed",
        String(game.soundEnabled)
    );

}

/* ========================================= 29. GAME UPDATE
========================================= */

function update(deltaTime) { if (game.state !== "running") return;

    game.elapsedTime += deltaTime;

    // Final systems: changing harbor weather and anchor load.
    updateWeather(deltaTime);
    updateMechanicalWear(deltaTime);
    if (game.machineCondition <= 0 && !game.safetyLock) {
        triggerEmergencyStop("MECHANICAL CONDITION CRITICAL");
    }
    updateSafetyInterlock(deltaTime);

    // Water and environment.
    harbor.waterOffset +=
        CONFIG.waveSpeed * deltaTime;

    harbor.lightAngle +=
        0.55 * deltaTime;

    // Commit 14: Smoothly move clutch plates before calculating torque.
    updateMechanicalClutch(deltaTime);

    // Commit 15: Update stored rotational energy before torque transmission.
    updateFlywheel(deltaTime);

    // Update dynamic anchor load before calculating transmitted torque.
    updateAnchorLoad(deltaTime);
    updateSafetyInterlock(deltaTime);

    // Power, brake, clutch, flywheel and anchor load jointly control torque.
    const mechanicalMultiplier = getMechanicalMultiplier();

    // Final systems: cargo handling progresses only under safe conditions.
    updateHauling(deltaTime, mechanicalMultiplier);

    // Gear system responds to selected power.
    harbor.gearAngle +=
        CONFIG.gearSpeed *
        mechanicalMultiplier *
        deltaTime;

    harbor.gearTrainAngle +=
        CONFIG.gearSpeed *
        mechanicalMultiplier *
        deltaTime;

    // Capstan responds to selected power.
    harbor.capstanAngle +=
        CONFIG.capstanSpeed *
        mechanicalMultiplier *
        deltaTime;

    // Anchor chains respond to selected power.
    harbor.chainOffset +=
        CONFIG.chainSpeed *
        mechanicalMultiplier *
        deltaTime;

    harbor.chainSway +=
        0.8 * deltaTime;

    // Water current remains independent.
    harbor.currentOffset +=
        CONFIG.bargeCurrentSpeed * deltaTime;

    // Ratchet responds to power and brake.
    updateRatchet(deltaTime);

    // Brake animation.
    updateMechanicalBrake(deltaTime);

    // Throttle animation.
    updateMechanicalControls(deltaTime);

    // Keep chain offset within a manageable range.
    if (harbor.chainOffset >= CONFIG.chainLinkSpacing) {
        harbor.chainOffset %= CONFIG.chainLinkSpacing;
    }

    if (game.elapsedTime >= CONFIG.duration && game.state === "running") {
        game.elapsedTime = CONFIG.duration;
        game.state = "failed";
        game.hauling = false;
        game.brakeEngaged = true;

        setMissionOverlay("MISSION FAILED", "TIME <em>EXPIRED.</em>", "The delivery window has closed. Review your power, brake and chain tension, then try the sector again.", "RETRY SECTOR", "MISSION WINDOW CLOSED");
    }

    updateHUD();

}

/* ========================================= 30. MAIN ANIMATION LOOP
========================================= */

function gameLoop(timestamp) { const currentTime = timestamp ||
performance.now();

    let deltaTime = 0;

    if (game.lastFrame > 0) {
        deltaTime =
            (currentTime - game.lastFrame) / 1000;
    }

    game.lastFrame = currentTime;

    deltaTime = clamp(deltaTime, 0, 0.05);
    game.deltaTime = deltaTime;

    game.frameCount++;
    game.fpsTimer += deltaTime;

    if (game.fpsTimer >= 1) {
        game.fps = game.frameCount;
        game.frameCount = 0;
        game.fpsTimer = 0;
    }

    update(deltaTime);
    render();

    requestAnimationFrame(gameLoop);

}

/* ========================================= 31. EVENT LISTENERS
========================================= */

startBtn.addEventListener("click", () => {
    if (game.state === "complete" && game.level < 2) {
        advanceCampaign();
    } else if (game.state === "complete" && game.level === 2) {
        game.level = 1;
        applyLevelSettings();
        restartGame();
    } else if (game.state === "failed") {
        restartGame();
    }
    if (game.state === "ready") startGame();
});

pauseBtn.addEventListener("click", () => { if (game.state === "running")
{ pauseGame(); } else if (game.state === "paused") { resumeGame(); } });

resumeBtn.addEventListener("click", resumeGame);
restartBtn.addEventListener("click", restartGame);
soundBtn.addEventListener("click", toggleSound);

canvas.addEventListener("click", (event) => {
    if (game.state !== "running") return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = GAME_WIDTH / rect.width;
    const scaleY = GAME_HEIGHT / rect.height;
    const px = (event.clientX - rect.left) * scaleX;
    const py = (event.clientY - rect.top) * scaleY;
    const hit = barges.findIndex((barge) => {
        if (barge.delivered) return false;
        const movement = getBargeMovement(barge);
        const bx = movement.x;
        const by = movement.y;
        return px >= bx - 15 && px <= bx + barge.width + 15 && py >= by - 70 && py <= by + 18;
    });
    if (hit >= 0) {
        game.selectedBargeIndex = hit;
        game.hauling = false;
        updateHUD();
    }
});

/* ========================================= 32. KEYBOARD CONTROLS
========================================= */

document.addEventListener("keydown", (event) => {
    if (document.body.classList.contains("menu-open")) return; if (event.code ===
"Space") { event.preventDefault();

        if (event.repeat) return;

        if (game.state === "running") {
            pauseGame();
        } else if (game.state === "paused") {
            resumeGame();
        }
    }

    if (event.code === "Enter" && !event.repeat) {
        if (game.state === "ready" || game.state === "complete" || game.state === "failed") {
            startBtn.click();
        }
    }

    // Commit 14: Engage or release the mechanical clutch.
    if (event.code === "KeyC") {
        if (event.repeat) return;
        toggleMechanicalClutch();
    }

    // Commit 12: Mechanical brake.
    if (event.code === "KeyB") {
        if (event.repeat) return;

        toggleMechanicalBrake();
    }

    // Commit 13: Increase power.
    if (
        event.code === "ArrowUp" ||
        event.code === "KeyW"
    ) {
        if (event.repeat) return;

        event.preventDefault();
        increasePower();
    }

    // Commit 13: Decrease power.
    if (
        event.code === "ArrowDown" ||
        event.code === "KeyS"
    ) {
        if (event.repeat) return;

        event.preventDefault();
        decreasePower();
    }

    // Commit 17: service the machinery after safely stopping it.
    if (event.code === "KeyM") {
        if (event.repeat) return;
        performMaintenance();
    }

    // Commit 18: emergency stop and safety interlock reset.
    if (event.code === "KeyX") {
        if (event.repeat) return;
        if (game.state === "running" || game.state === "paused") {
            triggerEmergencyStop("MANUAL EMERGENCY STOP");
        }
    }

    if (event.code === "KeyR") {
        if (event.repeat) return;
        resetSafetyInterlock();
    }

    // Final systems: start or stop the cargo hauling operation.
    if (event.code === "KeyE") {
        if (event.repeat) return;
        startHauling();
    }

});

/* ========================================= 33. INITIALIZE GAME
========================================= */

function initializeGame() { updateHUD(); render();

    requestAnimationFrame(gameLoop);

    console.log("--------------------------------");
    console.log("G1040 - HOROLOGY CAPSTAN");
    console.log("Canvas Game Engine Initialized");
    console.log("Mechanical Capstan System Loaded");
    console.log("Advanced Gear Rotation System Loaded");
    console.log("Animated Anchor Chain System Loaded");
    console.log("Animated Cargo Barge Movement System Loaded");
    console.log("Mechanical Ratchet System Loaded");
    console.log("Advanced Mechanical Brake System Loaded");
    console.log("Advanced Mechanical Control System Loaded");
    console.log("Mechanical Clutch & Torque Transmission Loaded");
    console.log("Clutch Control: C");
    console.log("Flywheel Energy Storage & Momentum System Loaded");
    console.log("Anchor Load & Chain Tension Monitoring Loaded");
    console.log("Cargo Hauling & Delivery Objectives Loaded");
    console.log("Dynamic Harbor Weather System Loaded");
    console.log("Mission Scoring & Completion System Loaded");
    console.log("Commit 17: Mechanical Wear & Maintenance System Loaded");
    console.log("Commit 18: Emergency Safety Interlock System Loaded");
    console.log("Controls: X = Emergency Stop, R = Safety Reset");
    console.log("Controls: M = Service (Power STOP, Brake ON, Clutch OPEN)");
    console.log("Controls: E = Haul / Stop, B = Brake, C = Clutch");
    console.log("Power Levels:", CONFIG.powerLevels.length);
    console.log("Water Current System Loaded");
    console.log("Canvas:", GAME_WIDTH, "x", GAME_HEIGHT);
    console.log("Game State:", game.state);
    console.log("--------------------------------");

}



/* ========================================= 35. SOUND ENGINE (Web Audio, no files needed)
========================================= */
let AC, master, musicGain, engOsc, engGain, waveGain;
function initAudio() {
    if (AC) { if (AC.state === "suspended") AC.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    AC = new A(); master = AC.createGain(); master.connect(AC.destination);
    const buf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = AC.createBufferSource(); n.buffer = buf; n.loop = true;
    const lp = AC.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 520;
    waveGain = AC.createGain(); waveGain.gain.value = 0.06;
    const lfo = AC.createOscillator(), lg = AC.createGain(); lfo.frequency.value = 0.13; lg.gain.value = 0.04;
    lfo.connect(lg); lg.connect(waveGain.gain); lfo.start();
    n.connect(lp); lp.connect(waveGain); waveGain.connect(master); n.start();
    engOsc = AC.createOscillator(); engOsc.type = "sawtooth"; engOsc.frequency.value = 40;
    const ef = AC.createBiquadFilter(); ef.type = "lowpass"; ef.frequency.value = 240;
    engGain = AC.createGain(); engGain.gain.value = 0;
    engOsc.connect(ef); ef.connect(engGain); engGain.connect(master); engOsc.start();
    musicGain = AC.createGain(); musicGain.gain.value = 0; musicGain.connect(master);
    [110, 164.81, 220, 277.18].forEach((f, i) => {
        const o = AC.createOscillator(), g = AC.createGain(); o.type = "triangle"; o.frequency.value = f; o.detune.value = (i - 1.5) * 5;
        g.gain.value = 0.045; o.connect(g); g.connect(musicGain); o.start();
    });
    applyAudio();
}
function applyAudio() {
    if (!AC) return;
    master.gain.setTargetAtTime(game.soundEnabled ? settings.volume : 0, AC.currentTime, 0.05);
    musicGain.gain.setTargetAtTime(settings.music ? 0.7 : 0, AC.currentTime, 0.3);
}
function tone(f, dur, type = "sine", vol = 0.2, slide = 0) {
    if (!AC || !game.soundEnabled || !settings.sfx) return;
    const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f + slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master); o.start(); o.stop(t + dur);
}
const sfx = {
    click: () => tone(660, 0.07, "square", 0.07),
    lever: () => tone(190, 0.12, "triangle", 0.22, -70),
    brake: () => { tone(900, 0.3, "sawtooth", 0.05, -520); tone(90, 0.2, "square", 0.16); },
    clutch: () => tone(130, 0.16, "square", 0.2, -50),
    service: () => tone(300, 0.35, "triangle", 0.2, 220),
    chime: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.55, "sine", 0.2), i * 110)),
    alarm: () => { tone(880, 0.22, "square", 0.1); setTimeout(() => tone(660, 0.22, "square", 0.1), 250); },
    clank: () => tone(1700 + Math.random() * 300, 0.04, "square", 0.03)
};
const hook = (fn, snd) => function () { initAudio(); const r = fn.apply(this, arguments); snd(); return r; };
increasePower = hook(increasePower, sfx.lever); decreasePower = hook(decreasePower, sfx.lever);
toggleMechanicalBrake = hook(toggleMechanicalBrake, sfx.brake); toggleMechanicalClutch = hook(toggleMechanicalClutch, sfx.clutch);
startHauling = hook(startHauling, sfx.click); performMaintenance = hook(performMaintenance, sfx.service);
triggerEmergencyStop = hook(triggerEmergencyStop, sfx.alarm); resetSafetyInterlock = hook(resetSafetyInterlock, sfx.click);
["pointerdown", "keydown"].forEach((e) => document.addEventListener(e, initAudio));
soundBtn.addEventListener("click", () => { initAudio(); applyAudio(); });
document.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { if (!b.dataset.action) sfx.click(); }));

let prevDelivered = 0, prevState = "ready", prevLock = false, alarmClock = 0, clankClock = 0;
setInterval(() => {
    const running = game.state === "running", m = running ? getMechanicalMultiplier() : 0;
    if (AC) {
        engGain.gain.setTargetAtTime(running ? 0.03 + m * 0.09 : 0, AC.currentTime, 0.1);
        engOsc.frequency.setTargetAtTime(38 + m * 48, AC.currentTime, 0.1);
        waveGain.gain.value = 0.05 + game.weatherSeverity * 0.05;
    }
    clankClock += 0.08; if (running && m > 0.08 && clankClock > 0.34 / m) { clankClock = 0; sfx.clank(); }
    alarmClock += 0.08; if (running && game.safetyLock && alarmClock > 0.8) { alarmClock = 0; sfx.alarm(); }
    if (game.bargesDelivered > prevDelivered) sfx.chime();
    if (game.state !== prevState) {
if (game.state === "complete") {
    sfx.chime();
}        if (game.state === "failed") sfx.alarm();
    }
    prevDelivered = game.bargesDelivered; prevState = game.state;
}, 80);

/* ========================================= 36. REALISTIC EFFECTS: steam, sparks, rain
========================================= */
const fxSteam = [], fxSpark = [];
function drawEffects() {
    if (!settings.fx) return;
    const dt = game.deltaTime || 0.016, t = game.elapsedTime, m = game.state === "running" ? getMechanicalMultiplier() : 0;
    if (m > 0.05 && Math.random() < 0.3) fxSteam.push({ x: 688 + (Math.random() - 0.5) * 60, y: 205, vx: (Math.random() - 0.3) * 10 + 14 * game.weatherSeverity, vy: -20 - Math.random() * 14, r: 3, a: 0.35 });
    if (game.brakeEngaged && m > 0.02 && Math.random() < 0.6) fxSpark.push({ x: 548, y: 205, vx: (Math.random() - 0.2) * 90, vy: -Math.random() * 80, a: 1 });
    ctx.save();
    fxSteam.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.r += 9 * dt; p.a -= 0.14 * dt; ctx.globalAlpha = Math.max(0, p.a); ctx.fillStyle = "#e8eef0"; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill(); });
    fxSpark.forEach((p) => { p.x += p.vx * dt; p.vy += 260 * dt; p.y += p.vy * dt; p.a -= 2.4 * dt; ctx.globalAlpha = Math.max(0, p.a); ctx.fillStyle = "#ffd27a"; ctx.fillRect(p.x, p.y, 2, 2); });
    [fxSteam, fxSpark].forEach((a) => { for (let i = a.length - 1; i >= 0; i--) if (a[i].a <= 0) a.splice(i, 1); });
    ctx.globalAlpha = 1;
    if (game.weatherSeverity > 0.6) {
        ctx.strokeStyle = "rgba(190,215,230,0.35)"; ctx.lineWidth = 1; ctx.beginPath();
        const n = Math.floor((game.weatherSeverity - 0.5) * 170);
        for (let i = 0; i < n; i++) { const x = (i * 97 + t * 70) % 1040 - 20, y = (i * 53 + t * 480) % 560; ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 12); }
        ctx.stroke();
    }
    ctx.restore();
}

/* ========================================= 37. MENU, LEVEL SELECT & SETTINGS
========================================= */
const menuEl = $("menuOverlay");
function showView(v) {
    document.querySelectorAll(".view").forEach((e) => e.classList.toggle("hidden", e.id !== "view-" + v));
    $("mContinue").classList.toggle("hidden", game.state !== "paused");
    document.querySelectorAll(".lvl").forEach((b) => b.classList.toggle("locked", Number(b.dataset.lvl) > settings.unlocked));
    document.body.classList.add("menu-open");
}
function closeMenu() { document.body.classList.remove("menu-open"); }
function openMenu() { if (game.state === "running") pauseGame(); pauseOverlay.classList.add("hidden"); showView("main"); }
$("mPlay").onclick = () => { if (!settings.seenHow) { settings.seenHow = true; saveSettings(); showView("how"); } else showView("levels"); };
$("mSettings").onclick = () => { syncSettingsUI(); showView("settings"); };
$("mHow").onclick = () => showView("how");
$("mContinue").onclick = () => { closeMenu(); resumeGame(); };
document.querySelectorAll("[data-back]").forEach((b) => b.onclick = () => showView("main"));
document.querySelectorAll(".lvl").forEach((b) => b.onclick = () => {
    game.level = Number(b.dataset.lvl); applyLevelSettings(); restartGame(); closeMenu();
});
$("menuBtn").onclick = openMenu;
document.addEventListener("keydown", (e) => { if (e.code === "Escape" && !e.repeat) { document.body.classList.contains("menu-open") ? (game.state === "paused" ? ($("mContinue").click()) : showView("main")) : openMenu(); } });
const setDetails = (on) => { document.body.classList.toggle("details-on", on); settings.details = on; saveSettings(); };
setDetails(settings.details);
const mqSmall = matchMedia("(max-width:1100px)"), mqPhone = matchMedia("(max-width:700px) and (orientation:portrait)");
$("infoBtn").onclick = () => (mqSmall.matches && !mqPhone.matches) ? document.body.classList.toggle("info-open") : setDetails(!document.body.classList.contains("details-on"));
$("infoClose").onclick = () => document.body.classList.remove("info-open");

function syncSettingsUI() {
    $("setVol").value = Math.round(settings.volume * 100);
    [["setMusic", "music"], ["setSfx", "sfx"], ["setFx", "fx"], ["setCoach", "coach"], ["setAssist", "assist"], ["setDetails", "details"]].forEach(([id, k]) => { const b = $(id); b.textContent = settings[k] ? "ON" : "OFF"; b.classList.toggle("on", settings[k]); });
    document.querySelectorAll("#setDiff button").forEach((b) => b.classList.toggle("on", b.dataset.d === settings.difficulty));
}
$("setVol").oninput = (e) => { settings.volume = e.target.value / 100; saveSettings(); initAudio(); applyAudio(); };
[["setMusic", "music"], ["setSfx", "sfx"], ["setFx", "fx"]].forEach(([id, k]) => $(id).onclick = () => { settings[k] = !settings[k]; saveSettings(); syncSettingsUI(); applyAudio(); });
document.querySelectorAll("#setDiff button").forEach((b) => b.onclick = () => { settings.difficulty = b.dataset.d; saveSettings(); syncSettingsUI(); applyLevelSettings(); updateHUD(); });
showView("main");


/* ========================================= 38. HINT BAR (tells the player what to do next)
========================================= */
const coachEl = $("coach"), coachText = $("coachText"), coachTag = $("coachTag");
function coachStep() {
    const req = CONFIG.requiredPower;
    const safe = game.powerLevel === 0 &&
        game.brakeEngaged &&
        !game.clutchEngaged;

    const b = getActiveBarge();
    const n = game.selectedBargeIndex + 1;

    if (settings.assist) {
        if (game.safetyLock)
            return ["warn", "LOCKED",
                "Safety lock! Press RESET (R) to continue.", "reset"];

        if (game.machineCondition < CONFIG.maintenanceMinimumCondition)
            return ["warn", "WORN",
                "Machine is worn. Press SERVICE (M) to fix it.", "service"];

        if (game.hauling)
            return ["good", "HAULING",
                "Barge " + n + " is coming in. Just wait!", null];

        if (game.elapsedTime < 4)
            return ["", "GOAL",
                "Bring " + CONFIG.targetBarges +
                " boats to the dock. Tap a boat, then press HAUL (E).", "haul"];

        if (!b || b.delivered)
            return ["", "TAP A BOAT",
                "Tap or click a boat that is not delivered yet.", null];

        return ["", "PRESS HAUL",
            "Boat " + n + " is selected. Press HAUL (E) to pull it in.", "haul"];
    }

    if (game.safetyLock) {
        return safe
            ? ["warn", "LOCKED",
                "Safe now. Press RESET (R) to unlock the machine.", "reset"]
            : ["warn", "SAFETY LOCK",
                "Set POWER to STOP (S / ↓), BRAKE ON (B), CLUTCH OFF (C), then RESET (R).",
                game.powerLevel > 0 ? "power-down" :
                !game.brakeEngaged ? "brake" : "clutch"];
    }

    if (game.machineCondition < CONFIG.maintenanceMinimumCondition) {
        return safe
            ? ["warn", "WORN",
                "Press SERVICE (M) to repair the machine.", "service"]
            : ["warn", "WORN",
                "Set POWER to STOP (S / ↓), BRAKE ON (B), CLUTCH OFF (C), then SERVICE (M).",
                game.powerLevel > 0 ? "power-down" :
                !game.brakeEngaged ? "brake" : "clutch"];
    }

    if (game.hauling && game.chainTension > 80)
        return ["warn", "TENSION HIGH",
            "Chain is too tight! Reduce POWER (S / ↓) to ease the load.",
            "power-down"];

    if (game.hauling)
        return ["good", "HAULING",
            "Barge " + n +
            " is coming in. Keep tension low. Wait for delivery.", null];

    if (game.elapsedTime < 5)
        return ["", "GOAL",
            "Deliver " + CONFIG.targetBarges +
            " barges to the dock before time runs out.", null];

    if (!b || b.delivered)
        return ["", "STEP 1",
            "Tap or click a barge that is not delivered yet to select it.", null];

    if (game.brakeEngaged)
        return ["", "STEP 2",
            "BRAKE is ON. Press BRAKE (B) to release it.", "brake"];

    if (!game.clutchEngaged)
        return ["", "STEP 2",
            "CLUTCH is OFF. Press CLUTCH (C) to connect the engine.", "clutch"];

    if (game.powerLevel < req)
        return ["", "STEP 2",
            "Not enough power. Increase POWER (W / ↑).", "power-up"];

    return ["", "STEP 3",
        "Barge " + n + " is selected. Press HAUL (E) to pull it to the dock.",
        "haul"];
}
let coachSig = "";
function syncCoach() {
    const show = settings.coach && game.state === "running" && !document.body.classList.contains("menu-open");
    coachEl.classList.toggle("off", !show);
    if (!show) { document.querySelectorAll(".pad-btn.nudge").forEach((x) => x.classList.remove("nudge")); return; }
    const [type, tag, text, btn] = coachStep(), sig = type + tag + text + btn;
    if (sig === coachSig) return; coachSig = sig;
    coachEl.className = "coach " + type; coachTag.textContent = tag; coachText.textContent = text;
    document.querySelectorAll(".pad-btn").forEach((x) => x.classList.toggle("nudge", x.dataset.action === btn));
}
setInterval(syncCoach, 200);
$("setCoach").onclick = () => { settings.coach = !settings.coach; saveSettings(); syncSettingsUI(); };
$("mHowPlay").onclick = () => showView("levels");


/* ========================================= 39. EASY ASSIST (auto setup so anyone can play)
========================================= */
const baseHaul = startHauling, baseReset = resetSafetyInterlock, baseService = performMaintenance;
function makeSafe() { while (game.powerLevel > 0) decreasePower(); if (!game.brakeEngaged) toggleMechanicalBrake(); if (game.clutchEngaged) toggleMechanicalClutch(); }
startHauling = function () {
    if (settings.assist && !game.hauling && !game.safetyLock && game.state === "running") {
        const b = getActiveBarge();
        if (!b || b.delivered) { const i = barges.findIndex((x) => !x.delivered); if (i >= 0) game.selectedBargeIndex = i; }
        if (game.brakeEngaged) toggleMechanicalBrake();
        if (!game.clutchEngaged) toggleMechanicalClutch();
        let guard = 6; while (game.powerLevel < CONFIG.requiredPower && guard--) increasePower();
    }
    return baseHaul.apply(this, arguments);
};
resetSafetyInterlock = function () { if (settings.assist && game.safetyLock) makeSafe(); return baseReset.apply(this, arguments); };
performMaintenance = function () { if (settings.assist) makeSafe(); return baseService.apply(this, arguments); };
setInterval(() => { if (settings.assist && game.state === "running" && game.hauling && game.chainTension > 85 && game.powerLevel > CONFIG.requiredPower) decreasePower(); }, 700);

/* ========================================= 34. TOUCH / ON-SCREEN CONTROLS
========================================= */
const padActions = {
    "power-up": increasePower,
    "power-down": decreasePower,
    "brake": toggleMechanicalBrake,
    "clutch": toggleMechanicalClutch,
    "haul": startHauling,
    "service": performMaintenance,
    "reset": resetSafetyInterlock,
    "estop": () => { if (game.state === "running" || game.state === "paused") triggerEmergencyStop("MANUAL EMERGENCY STOP"); }
};
document.querySelectorAll("[data-action]").forEach((btn) => {
    btn.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        const action = padActions[btn.dataset.action];
        if (action) action();
    });
});
function syncPad() {
    const set = (id, on) => { const el = $(id); if (el) el.classList.toggle("on", !!on); };
    set("padBrake", game.brakeEngaged);
    set("padClutch", game.clutchEngaged);
    set("padHaul", game.hauling);
    set("padStop", game.safetyLock);
    const p = $("padPower"); if (p) p.textContent = getPowerSettings().name;
}
setInterval(syncPad, 120);
window.addEventListener("resize", render);

// Start the engine.
applyLevelSettings();
initializeGame();