/* =========================================
   G1040 - HOROLOGY CAPSTAN
   COMMIT 06 - CARGO BARGES AND WATER INTERACTION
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

    lightAngle: 0,

    waveSpeed: 12,

    gearSpeed: 0.25

};


/* =========================================
   6. CARGO BARGE DATA
========================================= */

const barges = [

    {
        id: 1,
        name: "NORTH CARGO",
        x: 185,
        baseY: 382,
        width: 176,
        height: 54,
        phase: 0.2,
        drift: 0.55,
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
        cargo: [
            { x: 23, y: -36, w: 36, h: 29, color: "#a36d3e" },
            { x: 64, y: -44, w: 39, h: 37, color: "#79543a" },
            { x: 108, y: -35, w: 38, h: 28, color: "#c08b50" }
        ]
    }

];


/* =========================================
   7. HELPER FUNCTIONS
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

    // Distant shoreline and layered hills

    const hillGradient = ctx.createLinearGradient(
        0, 205, 0, 330
    );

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


    // Harbor buildings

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

        // Building shadow

        ctx.fillStyle = "rgba(12, 24, 30, 0.24)";

        ctx.fillRect(x + 5, y + 5, w, h);


        // Building walls

        const wall = ctx.createLinearGradient(
            x, y, x + w, y
        );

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


        // Roof and roof trim

        ctx.fillStyle = index % 3 === 0
            ? "#806044"
            : "#66513f";

        ctx.fillRect(x - 5, y - 5, w + 10, 10);

        ctx.fillStyle = "rgba(220, 184, 126, 0.35)";

        ctx.fillRect(x - 3, y - 5, w + 6, 2);


        // Windows

        for (
            let wx = x + 12;
            wx < x + w - 8;
            wx += 25
        ) {

            for (
                let wy = y + 18;
                wy < y + h - 8;
                wy += 27
            ) {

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


        // Small facade ledge

        ctx.fillStyle = "rgba(18, 29, 32, 0.35)";

        ctx.fillRect(x, y + h - 7, w, 7);

    });


    // Warehouse roof vents and chimney silhouettes

    ctx.fillStyle = "#29383c";

    ctx.fillRect(352, 171, 12, 24);

    ctx.fillRect(356, 163, 16, 8);

    ctx.fillRect(575, 173, 10, 22);

    ctx.fillRect(572, 168, 16, 5);


    // Lighthouse rotating beam

    const beamSweep = Math.sin(harbor.lightAngle) * 0.34;

    ctx.save();

    ctx.translate(818, 103);

    ctx.rotate(beamSweep);

    const beam = ctx.createLinearGradient(
        0, 0, 300, 0
    );

    beam.addColorStop(
        0,
        "rgba(255, 232, 164, 0.34)"
    );

    beam.addColorStop(
        1,
        "rgba(255, 232, 164, 0)"
    );

    ctx.fillStyle = beam;

    ctx.beginPath();

    ctx.moveTo(0, -5);

    ctx.lineTo(310, -72);

    ctx.lineTo(310, 72);

    ctx.lineTo(0, 5);

    ctx.closePath();

    ctx.fill();

    ctx.restore();


    // Lighthouse tower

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


    // Lighthouse balcony

    ctx.strokeStyle = "#d9c49b";

    ctx.lineWidth = 3;

    ctx.beginPath();

    ctx.moveTo(797, 126);

    ctx.lineTo(840, 126);

    ctx.stroke();


    // Shoreline lamps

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


/* =========================================
   9. WATER RENDERING
========================================= */

function drawWater() {

    const gradient = ctx.createLinearGradient(
        0, 290, 0, GAME_HEIGHT
    );

    gradient.addColorStop(0, "#477b89");

    gradient.addColorStop(0.28, "#2d667c");

    gradient.addColorStop(0.65, "#20516b");

    gradient.addColorStop(1, "#102c40");

    ctx.fillStyle = gradient;

    ctx.fillRect(0, 290, GAME_WIDTH, 270);


    // Soft moving reflection from the sunset

    const reflectionX =
        780 + Math.sin(harbor.waterOffset * 0.012) * 18;

    const reflection = ctx.createLinearGradient(
        reflectionX - 90,
        0,
        reflectionX + 90,
        0
    );

    reflection.addColorStop(
        0,
        "rgba(244, 199, 126, 0)"
    );

    reflection.addColorStop(
        0.5,
        "rgba(244, 199, 126, 0.13)"
    );

    reflection.addColorStop(
        1,
        "rgba(244, 199, 126, 0)"
    );

    ctx.fillStyle = reflection;

    ctx.fillRect(reflectionX - 90, 300, 180, 250);


    // Animated wave lines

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


        for (
            let x = -150 + offset;
            x < GAME_WIDTH + 150;
            x += 150
        ) {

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


    // Small moving glints

    for (let i = 0; i < 24; i++) {

        const x =
            (i * 53 +
            harbor.waterOffset * (0.7 + (i % 3) * 0.2))
            % GAME_WIDTH;

        const y = 320 + (i * 31) % 220;

        ctx.fillStyle = "rgba(224, 231, 207, 0.20)";

        ctx.fillRect(
            x,
            y,
            8 + (i % 4) * 3,
            1
        );

    }

    ctx.restore();

}


/* =========================================
   10. DOCK RENDERING
========================================= */

function drawDock() {

    // Dark support structure below the pier

    ctx.fillStyle = "#342d28";

    ctx.fillRect(0, 278, GAME_WIDTH, 78);


    // Main dock body

    const dockGradient = ctx.createLinearGradient(
        0, 270, 0, 305
    );

    dockGradient.addColorStop(0, "#b08a58");

    dockGradient.addColorStop(0.2, "#806044");

    dockGradient.addColorStop(1, "#4b3a2e");

    ctx.fillStyle = dockGradient;

    ctx.fillRect(0, 270, GAME_WIDTH, 31);


    // Highlighted dock edge

    ctx.fillStyle = "#d0a66a";

    ctx.fillRect(0, 270, GAME_WIDTH, 5);

    ctx.fillStyle = "rgba(34, 25, 18, 0.45)";

    ctx.fillRect(0, 301, GAME_WIDTH, 4);


    // Individual wooden planks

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


        // Nail heads

        ctx.fillStyle = "rgba(35, 30, 25, 0.65)";

        ctx.beginPath();

        ctx.arc(x + 8, 289, 1.7, 0, Math.PI * 2);

        ctx.arc(x + 55, 289, 1.7, 0, Math.PI * 2);

        ctx.fill();

    }


    // Dock support posts and diagonal braces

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


    // Mooring posts with metal caps

    for (let x = 115; x < GAME_WIDTH; x += 245) {

        ctx.fillStyle = "#3a3029";

        ctx.fillRect(x, 240, 18, 36);

        ctx.fillStyle = "#bd985d";

        ctx.fillRect(x - 5, 237, 28, 7);

        ctx.fillStyle = "#d7b779";

        ctx.fillRect(x + 3, 243, 3, 27);

    }


    // Rope coils beside the dock

    ctx.strokeStyle = "rgba(222, 190, 137, 0.75)";

    ctx.lineWidth = 2;

    [260, 620].forEach((x) => {

        ctx.beginPath();

        ctx.ellipse(x, 286, 9, 4, 0, 0, Math.PI * 2);

        ctx.ellipse(x, 286, 5, 2, 0, 0, Math.PI * 2);

        ctx.stroke();

    });

}


/* =========================================
   11. CARGO BARGE RENDERING
========================================= */

function drawBargeReflection(barge, x, y) {

    ctx.save();

    ctx.globalAlpha = 0.16;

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

    // Broken reflection streaks on the water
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


function drawCargoCrate(crate, x, y) {

    const cx = x + crate.x;
    const cy = y + crate.y;

    // Crate shadow
    ctx.fillStyle = "rgba(10, 20, 25, 0.28)";
    ctx.fillRect(cx + 3, cy + 4, crate.w, crate.h);

    // Wooden body
    const crateGradient = ctx.createLinearGradient(
        cx, cy, cx + crate.w, cy
    );

    crateGradient.addColorStop(0, crate.color);
    crateGradient.addColorStop(0.5, "#c09259");
    crateGradient.addColorStop(1, "#68472f");

    ctx.fillStyle = crateGradient;
    ctx.fillRect(cx, cy, crate.w, crate.h);

    // Top edge
    ctx.fillStyle = "rgba(235, 194, 132, 0.55)";
    ctx.fillRect(cx, cy, crate.w, 4);

    // Vertical wooden slats
    ctx.strokeStyle = "rgba(48, 34, 23, 0.58)";
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(cx + crate.w * 0.32, cy + 5);
    ctx.lineTo(cx + crate.w * 0.32, cy + crate.h - 3);
    ctx.moveTo(cx + crate.w * 0.68, cy + 5);
    ctx.lineTo(cx + crate.w * 0.68, cy + crate.h - 3);
    ctx.stroke();

    // Center reinforcement band
    ctx.fillStyle = "rgba(49, 39, 29, 0.38)";
    ctx.fillRect(cx + 2, cy + crate.h * 0.48, crate.w - 4, 4);

    // Corner metal fasteners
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


function drawCargoBarge(barge) {

    const bob = Math.sin(harbor.waterOffset * 0.035 + barge.phase) * 3.2;
    const sway = Math.sin(harbor.waterOffset * 0.018 + barge.phase) * barge.drift * 8;
    const x = barge.x + sway;
    const y = barge.baseY + bob;

    ctx.save();

    // Soft shadow beneath the floating hull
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

    // Water reflection
    drawBargeReflection(barge, x, y);

    // Hull body
    const hullGradient = ctx.createLinearGradient(
        x, y, x, y + barge.height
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

    // Hull rim
    ctx.strokeStyle = "#d0a66a";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + 5, y + 1);
    ctx.lineTo(x + barge.width - 5, y + 1);
    ctx.stroke();

    // Hull side panels
    ctx.strokeStyle = "rgba(220, 177, 112, 0.34)";
    ctx.lineWidth = 1.5;

    for (let i = 1; i <= 4; i++) {
        const px = x + 20 + i * ((barge.width - 40) / 5);

        ctx.beginPath();
        ctx.moveTo(px, y + 8);
        ctx.lineTo(px - 5, y + barge.height - 8);
        ctx.stroke();
    }

    // Cargo platform
    ctx.fillStyle = "#b18a58";
    ctx.fillRect(x + 13, y - 5, barge.width - 26, 8);

    ctx.strokeStyle = "rgba(53, 39, 27, 0.65)";
    ctx.lineWidth = 1;

    for (let px = x + 20; px < x + barge.width - 15; px += 18) {
        ctx.beginPath();
        ctx.moveTo(px, y - 4);
        ctx.lineTo(px, y + 2);
        ctx.stroke();
    }

    // Cargo crates
    barge.cargo.forEach(crate => {
        drawCargoCrate(crate, x, y);
    });

    // Mooring rope and front bollards
    ctx.strokeStyle = "#d0b47e";
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(x + 13, y + 7);
    ctx.quadraticCurveTo(x - 2, y + 20, x + 8, y + 28);
    ctx.stroke();

    ctx.fillStyle = "#d2b078";
    [x + 17, x + barge.width - 17].forEach(px => {
        ctx.beginPath();
        ctx.arc(px, y + 5, 3, 0, Math.PI * 2);
        ctx.fill();
    });

    // Small identification plate
    ctx.fillStyle = "rgba(20, 29, 34, 0.82)";
    ctx.fillRect(x + barge.width * 0.5 - 34, y + barge.height - 20, 68, 12);

    ctx.fillStyle = "#e4c58b";
    ctx.font = "700 8px Rajdhani, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`BARGE ${String(barge.id).padStart(2, "0")}`,
        x + barge.width * 0.5,
        y + barge.height - 11
    );

    // Waterline ripples around the hull
    ctx.strokeStyle = "rgba(204, 224, 218, 0.42)";
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.moveTo(x + 25, y + barge.height + 2);
    ctx.quadraticCurveTo(
        x + barge.width * 0.5,
        y + barge.height + 7 + Math.sin(harbor.waterOffset * 0.04 + barge.phase) * 2,
        x + barge.width - 25,
        y + barge.height + 2
    );
    ctx.stroke();

    ctx.restore();

}


function drawCargoBarges() {

    // Draw distant barges first, then the foreground vessel
    [...barges]
        .sort((a, b) => a.baseY - b.baseY)
        .forEach(drawCargoBarge);

}


/* =========================================
   12. DECORATIVE GEAR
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
   13. HARBOR DECORATIONS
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


    // Decorative gears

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
   14. COMPLETE SCENE RENDERING
========================================= */

function render() {

    ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    drawSky();

    drawHarbor();

    drawWater();

    drawDock();

    drawCargoBarges();

    drawDecorations();

}


/* =========================================
   15. GAME HUD UPDATES
========================================= */

function updateHUD() {

    $("score").textContent =
        String(game.score).padStart(4, "0");

    $("timer").textContent =
        formatTime(game.elapsedTime);

    $("level").textContent = "01";

    $("barges").textContent =
        `00 / ${CONFIG.targetBarges}`;

    $("capstanStatus").textContent =
        game.state === "running" ? "ACTIVE" : "IDLE";

    $("chainStatus").textContent = "READY";

}


/* =========================================
   16. START GAME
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
   17. PAUSE GAME
========================================= */

function pauseGame() {

    if (game.state !== "running") return;

    game.state = "paused";

    pauseOverlay.classList.remove("hidden");

    pauseBtn.textContent = "▶ RESUME";

    updateHUD();

}


/* =========================================
   18. RESUME GAME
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
   19. RESTART GAME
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

    harbor.lightAngle = 0;

    startOverlay.classList.remove("hidden");

    pauseOverlay.classList.add("hidden");

    pauseBtn.textContent = "⏸ PAUSE";

    startBtn.textContent = "START MISSION";

    updateHUD();

    render();

}


/* =========================================
   20. SOUND SETTING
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
   21. GAME UPDATE
========================================= */

function update(deltaTime) {

    if (game.state !== "running") return;

    game.elapsedTime += deltaTime;

    harbor.waterOffset +=
        CONFIG.waveSpeed * deltaTime;

    harbor.gearAngle +=
        CONFIG.gearSpeed * deltaTime;

    harbor.lightAngle +=
        0.55 * deltaTime;


    // Cargo barges gently drift with the harbor current.
    // Their bobbing and sideways sway are calculated during rendering.


    // End the current prototype session when time expires

    if (game.elapsedTime >= CONFIG.duration) {

        game.elapsedTime = CONFIG.duration;

        game.state = "ready";

        startOverlay.classList.remove("hidden");

        startBtn.textContent = "RESTART MISSION";

    }

    updateHUD();

}


/* =========================================
   22. MAIN ANIMATION LOOP
========================================= */

function gameLoop(timestamp) {

    const currentTime =
        timestamp || performance.now();

    let deltaTime = 0;

    if (game.lastFrame > 0) {

        deltaTime =
            (currentTime - game.lastFrame) / 1000;

    }

    game.lastFrame = currentTime;


    // Prevent large time jumps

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
   23. EVENT LISTENERS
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
   24. KEYBOARD CONTROLS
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


    if (
        event.code === "Enter" &&
        game.state === "ready"
    ) {

        if (event.repeat) return;

        if (game.elapsedTime >= CONFIG.duration) {

            restartGame();

        }

        startGame();

    }

});


/* =========================================
   25. INITIALIZE GAME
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