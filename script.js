
/* =========================================
   G1040 - HOROLOGY CAPSTAN
   COMMIT 04 - HTML5 CANVAS GAME ENGINE
========================================= */


/* =========================================
   1. DOM ELEMENTS
========================================= */

const $ = (id) => document.getElementById(id);

const canvas = $("gameCanvas");
const ctx = canvas.getContext("2d");

const startOverlay = $("startOverlay");
const pauseOverlay = $("pauseOverlay");

const startBtn = $("startBtn");
const pauseBtn = $("pauseBtn");
const resumeBtn = $("resumeBtn");
const restartBtn = $("restartBtn");
const soundBtn = $("soundBtn");


/* =========================================
   2. CANVAS CONFIGURATION
========================================= */

const GAME_WIDTH = 1000;
const GAME_HEIGHT = 560;

canvas.width = GAME_WIDTH;
canvas.height = GAME_HEIGHT;

ctx.lineCap = "round";
ctx.lineJoin = "round";


/* =========================================
   3. GAME STATE
========================================= */

const game = {

    state: "ready",

    score: 0,

    elapsedTime: 0,

    deltaTime: 0,

    lastFrame: 0,

    fps: 0,

    frameCount: 0,

    fpsTimer: 0,

    soundEnabled: true

};


/* =========================================
   4. GAME CONFIGURATION
========================================= */

const CONFIG = {

    duration: 150,

    targetBarges: 3,

    backgroundColor: "#142b3a",

    waterColor: "#24516a",

    goldColor: "#d6a84f"

};


/* =========================================
   5. HARBOR ENVIRONMENT
========================================= */

const harbor = {

    waterOffset: 0,

    gearAngle: 0,

    waveSpeed: 12,

    gearSpeed: 0.25

};


/* =========================================
   6. HELPER FUNCTIONS
========================================= */

function clamp(value, min, max) {

    return Math.max(min, Math.min(max, value));

}


function formatTime(seconds) {

    const remaining = Math.max(
        0,
        Math.ceil(CONFIG.duration - seconds)
    );

    const minutes = Math.floor(remaining / 60);

    const secs = remaining % 60;

    return `${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;

}


function drawText(text, x, y, size, color, align = "left") {

    ctx.save();

    ctx.font = `600 ${size}px Rajdhani, sans-serif`;

    ctx.fillStyle = color;

    ctx.textAlign = align;

    ctx.fillText(text, x, y);

    ctx.restore();

}


/* =========================================
   7. BACKGROUND RENDERING
========================================= */

function drawSky() {

    const gradient = ctx.createLinearGradient(
        0, 0, 0, 300
    );

    gradient.addColorStop(0, "#182d40");

    gradient.addColorStop(0.6, "#34556a");

    gradient.addColorStop(1, "#bd9362");

    ctx.fillStyle = gradient;

    ctx.fillRect(0, 0, GAME_WIDTH, 300);


    // Sunset

    const sunGradient = ctx.createRadialGradient(
        780, 115, 5,
        780, 115, 95
    );

    sunGradient.addColorStop(0, "#f6d48b");

    sunGradient.addColorStop(0.4, "#d5a46c");

    sunGradient.addColorStop(1, "rgba(213,164,108,0)");

    ctx.fillStyle = sunGradient;

    ctx.fillRect(660, 0, 240, 240);


    // Distant clouds

    ctx.fillStyle = "rgba(220, 205, 178, 0.13)";

    for (let i = 0; i < 5; i++) {

        const x = 100 + i * 190;

        const y = 65 + (i % 2) * 35;

        ctx.beginPath();

        ctx.ellipse(x, y, 55, 9, 0, 0, Math.PI * 2);

        ctx.fill();

    }

}


/* =========================================
   8. DISTANT HARBOR
========================================= */

function drawHarbor() {

    ctx.fillStyle = "#263b43";

    ctx.beginPath();

    ctx.moveTo(0, 250);

    ctx.lineTo(1000, 230);

    ctx.lineTo(1000, 330);

    ctx.lineTo(0, 330);

    ctx.closePath();

    ctx.fill();


    // Harbor buildings

    const buildings = [

        [30, 180, 90, 120],

        [145, 205, 105, 95],

        [290, 165, 95, 135],

        [410, 200, 100, 100],

        [570, 175, 110, 125],

        [720, 205, 105, 95],

        [865, 170, 95, 130]

    ];


    buildings.forEach(([x, y, w, h], index) => {

        ctx.fillStyle = index % 2 === 0
            ? "#3d4542"
            : "#343e42";

        ctx.fillRect(x, y, w, h);

        // Roof

        ctx.fillStyle = "#725b42";

        ctx.fillRect(x - 5, y, w + 10, 9);


        // Windows

        ctx.fillStyle = "#e5b66b";

        for (let wx = x + 15; wx < x + w - 10; wx += 27) {

            for (let wy = y + 20; wy < y + h - 10; wy += 30) {

                ctx.fillRect(wx, wy, 8, 11);

            }

        }

    });


    // Lighthouse

    ctx.fillStyle = "#d7c6a1";

    ctx.fillRect(805, 95, 27, 135);

    ctx.fillStyle = "#9a5d3d";

    ctx.fillRect(800, 90, 37, 12);

    ctx.fillStyle = "#f1cf83";

    ctx.fillRect(810, 103, 17, 18);

    ctx.fillStyle = "#8e5436";

    ctx.beginPath();

    ctx.moveTo(798, 90);

    ctx.lineTo(818, 70);

    ctx.lineTo(839, 90);

    ctx.closePath();

    ctx.fill();

}


/* =========================================
   9. WATER RENDERING
========================================= */

function drawWater() {

    const gradient = ctx.createLinearGradient(
        0, 290, 0, GAME_HEIGHT
    );

    gradient.addColorStop(0, "#356c83");

    gradient.addColorStop(0.5, "#20516b");

    gradient.addColorStop(1, "#102c40");

    ctx.fillStyle = gradient;

    ctx.fillRect(0, 290, GAME_WIDTH, 270);


    // Animated water lines

    ctx.save();

    ctx.strokeStyle = "rgba(174, 211, 214, 0.20)";

    ctx.lineWidth = 2;

    for (let i = 0; i < 13; i++) {

        const y = 315 + i * 19;

        const offset = (
            harbor.waterOffset * (i % 2 === 0 ? 1 : -1)
        ) % 100;

        ctx.beginPath();

        for (let x = -100; x <= GAME_WIDTH + 100; x += 10) {

            const waveY =
                y + Math.sin((x + offset) * 0.025) * 3;

            if (x === -100) {

                ctx.moveTo(x, waveY);

            } else {

                ctx.lineTo(x, waveY);

            }

        }

        ctx.stroke();

    }

    ctx.restore();

}


/* =========================================
   10. DOCK RENDERING
========================================= */

function drawDock() {

    // Main dock

    ctx.fillStyle = "#594532";

    ctx.fillRect(0, 270, 1000, 30);


    // Dock top

    ctx.fillStyle = "#98744c";

    ctx.fillRect(0, 270, 1000, 7);


    // Wooden plank details

    ctx.strokeStyle = "rgba(30, 22, 15, 0.55)";

    ctx.lineWidth = 2;

    for (let x = 0; x < GAME_WIDTH; x += 65) {

        ctx.beginPath();

        ctx.moveTo(x, 279);

        ctx.lineTo(x, 299);

        ctx.stroke();

    }


    // Dock supports

    ctx.fillStyle = "#44372c";

    for (let x = 35; x < GAME_WIDTH; x += 125) {

        ctx.fillRect(x, 298, 12, 55);

    }


    // Mooring posts

    for (let x = 115; x < GAME_WIDTH; x += 245) {

        ctx.fillStyle = "#3a3029";

        ctx.fillRect(x, 240, 18, 36);

        ctx.fillStyle = "#bd985d";

        ctx.fillRect(x - 5, 237, 28, 7);

    }

}


/* =========================================
   11. DECORATIVE GEAR
========================================= */

function drawGear(x, y, radius, angle) {

    ctx.save();

    ctx.translate(x, y);

    ctx.rotate(angle);


    // Gear teeth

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


    // Outer ring

    ctx.strokeStyle = "#d6a84f";

    ctx.lineWidth = radius * 0.15;

    ctx.beginPath();

    ctx.arc(0, 0, radius * 0.85, 0, Math.PI * 2);

    ctx.stroke();


    // Inner circle

    ctx.fillStyle = "#263746";

    ctx.beginPath();

    ctx.arc(0, 0, radius * 0.55, 0, Math.PI * 2);

    ctx.fill();


    ctx.strokeStyle = "#d6a84f";

    ctx.lineWidth = 3;

    ctx.stroke();


    // Hub

    ctx.fillStyle = "#e5c17b";

    ctx.beginPath();

    ctx.arc(0, 0, radius * 0.15, 0, Math.PI * 2);

    ctx.fill();


    ctx.restore();

}


/* =========================================
   12. HARBOR DECORATIONS
========================================= */

function drawDecorations() {

    // Small ship silhouettes

    for (let i = 0; i < 3; i++) {

        const x = 120 + i * 340;

        const y = 370 + (i % 2) * 55;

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


    // Decorative gear on the dock

    drawGear(920, 470, 43, harbor.gearAngle);

    drawGear(70, 465, 30, -harbor.gearAngle * 1.3);


    // Harbor title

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
   13. COMPLETE SCENE RENDERING
========================================= */

function render() {

    ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    drawSky();

    drawHarbor();

    drawWater();

    drawDock();

    drawDecorations();

}


/* =========================================
   14. GAME HUD UPDATES
========================================= */

function updateHUD() {

    $("score").textContent = String(game.score).padStart(4, "0");

    $("timer").textContent = formatTime(game.elapsedTime);

    $("level").textContent = "01";

    $("barges").textContent = `00 / ${CONFIG.targetBarges}`;

    $("capstanStatus").textContent =
        game.state === "running" ? "ACTIVE" : "IDLE";

    $("chainStatus").textContent =
        game.state === "running" ? "READY" : "READY";

}


/* =========================================
   15. START GAME
========================================= */

function startGame() {

    if (game.state !== "ready") return;

    game.state = "running";

    game.lastFrame = performance.now();

    startOverlay.classList.add("hidden");

    pauseOverlay.classList.add("hidden");

    pauseBtn.textContent = "⏸ PAUSE";

    updateHUD();

}


/* =========================================
   16. PAUSE GAME
========================================= */

function pauseGame() {

    if (game.state !== "running") return;

    game.state = "paused";

    pauseOverlay.classList.remove("hidden");

    pauseBtn.textContent = "▶ RESUME";

    updateHUD();

}


/* =========================================
   17. RESUME GAME
========================================= */

function resumeGame() {

    if (game.state !== "paused") return;

    game.state = "running";

    game.lastFrame = performance.now();

    pauseOverlay.classList.add("hidden");

    pauseBtn.textContent = "⏸ PAUSE";

    updateHUD();

}


/* =========================================
   18. RESTART GAME
========================================= */

function restartGame() {

    game.state = "ready";

    game.score = 0;

    game.elapsedTime = 0;

    game.deltaTime = 0;

    game.lastFrame = 0;

    game.fps = 0;

    game.frameCount = 0;

    game.fpsTimer = 0;

    harbor.waterOffset = 0;

    harbor.gearAngle = 0;

    startOverlay.classList.remove("hidden");

    pauseOverlay.classList.add("hidden");

    pauseBtn.textContent = "⏸ PAUSE";

    updateHUD();

    render();

}


/* =========================================
   19. SOUND SETTING
========================================= */

function toggleSound() {

    game.soundEnabled = !game.soundEnabled;

    soundBtn.textContent = game.soundEnabled
        ? "♫ SOUND ON"
        : "♫ SOUND OFF";

    soundBtn.setAttribute(
        "aria-pressed",
        String(game.soundEnabled)
    );

}


/* =========================================
   20. GAME UPDATE
========================================= */

function update(deltaTime) {

    if (game.state !== "running") return;

    game.elapsedTime += deltaTime;

    harbor.waterOffset += CONFIG.waveSpeed * deltaTime;

    harbor.gearAngle += CONFIG.gearSpeed * deltaTime;


    // End the current prototype session when time expires.

    if (game.elapsedTime >= CONFIG.duration) {

        game.elapsedTime = CONFIG.duration;

        game.state = "ready";

        startOverlay.classList.remove("hidden");

        startBtn.textContent = "RESTART MISSION";

    }

    updateHUD();

}


/* =========================================
   21. MAIN ANIMATION LOOP
========================================= */

function gameLoop(timestamp) {

    const currentTime = timestamp || performance.now();

    let deltaTime = 0;

    if (game.lastFrame > 0) {

        deltaTime = (currentTime - game.lastFrame) / 1000;

    }

    game.lastFrame = currentTime;

    // Prevent large time jumps.

    deltaTime = clamp(deltaTime, 0, 0.05);

    game.deltaTime = deltaTime;


    // FPS calculation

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


/* =========================================
   22. EVENT LISTENERS
========================================= */

startBtn.addEventListener("click", () => {

    if (game.state === "ready") {

        if (game.elapsedTime >= CONFIG.duration) {

            restartGame();

        }

        startGame();

    }

});


pauseBtn.addEventListener("click", () => {

    if (game.state === "running") {

        pauseGame();

    } else if (game.state === "paused") {

        resumeGame();

    }

});


resumeBtn.addEventListener("click", resumeGame);

restartBtn.addEventListener("click", restartGame);

soundBtn.addEventListener("click", toggleSound);


/* =========================================
   23. KEYBOARD CONTROLS
========================================= */

document.addEventListener("keydown", (event) => {

    if (event.code === "Space") {

        event.preventDefault();

        if (event.repeat) return;

        if (game.state === "running") {

            pauseGame();

        } else if (game.state === "paused") {

            resumeGame();

        }

    }

    if (event.code === "Enter" && game.state === "ready") {

        if (event.repeat) return;

        if (game.elapsedTime >= CONFIG.duration) {

            restartGame();

        }

        startGame();

    }

});


/* =========================================
   24. INITIALIZE GAME
========================================= */

function initializeGame() {

    updateHUD();

    render();

    requestAnimationFrame(gameLoop);

    console.log("--------------------------------");

    console.log("G1040 - HOROLOGY CAPSTAN");

    console.log("Canvas Game Engine Initialized");

    console.log("Canvas:", GAME_WIDTH, "x", GAME_HEIGHT);

    console.log("Game State:", game.state);

    console.log("--------------------------------");

}


// Start the engine

initializeGame();
