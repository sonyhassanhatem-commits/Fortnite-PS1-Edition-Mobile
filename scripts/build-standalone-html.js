import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const outputFile = path.join(rootDir, 'public', 'standalone-game.html');

console.log('Generating standalone single-file HTML at:', outputFile);

// Helper to escape closing script tag inside JS strings if needed
const escScript = (str) => str.replace(/<\/script>/gi, '<\\/script>');

const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>FORTNITE: PlayStation 1 Edition</title>
    <meta name="description" content="A faithful 1999 PlayStation 1 reimagining of Fortnite Battle Royale with low-poly 3D graphics, classic island POIs, building, harvesting, AI opponents, and a shrinking storm." />
    <meta property="og:title" content="FORTNITE: PlayStation 1 Edition" />
    <meta property="og:description" content="A faithful 1999 PlayStation 1 reimagining of Fortnite Battle Royale with low-poly 3D graphics, classic island POIs, building, harvesting, AI opponents, and a shrinking storm." />
    <meta property="og:type" content="website" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:ital,wght@0,700;0,800;1,700;1,800;1,900&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap"
      rel="stylesheet"
    />
    <!-- Three.js CDN for standalone 3D graphics without a build step -->
    <script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>

    <style>
      *, *::before, *::after {
        box-sizing: border-box;
        margin: 0;
        padding: 0;
        user-select: none;
        -webkit-user-select: none;
      }

      body, html {
        width: 100%;
        height: 100%;
        overflow: hidden;
        background-color: #050508;
        color: #ffffff;
        font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
      }

      #game-canvas {
        position: fixed;
        inset: 0;
        width: 100vw;
        height: 100vh;
        display: block;
        z-index: 1;
        cursor: crosshair;
      }

      .font-display {
        font-family: 'Barlow Condensed', sans-serif;
        font-weight: 800;
        font-style: italic;
        letter-spacing: 0.04em;
        text-transform: uppercase;
      }

      /* CRT Scanline & PS1 Dither Overlay */
      .scanlines {
        position: fixed;
        inset: 0;
        pointer-events: none;
        background: linear-gradient(rgba(18, 16, 16, 0) 50%, rgba(0, 0, 0, 0.22) 50%);
        background-size: 100% 4px;
        z-index: 40;
        opacity: 0.7;
      }

      .hud-layer {
        position: fixed;
        inset: 0;
        pointer-events: none;
        z-index: 20;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        padding: 14px 18px;
      }

      /* Compass at Top Center */
      .compass-bar {
        position: absolute;
        top: 14px;
        left: 50%;
        transform: translateX(-50%);
        display: flex;
        flex-direction: column;
        align-items: center;
        background: rgba(6, 15, 33, 0.82);
        border: 2px solid #38e4ff;
        border-radius: 6px;
        padding: 4px 18px;
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.6);
      }

      .compass-ticks {
        display: flex;
        align-items: center;
        gap: 12px;
        font-size: 15px;
        font-weight: 800;
        color: #e2e8f0;
      }

      .compass-ticks .cardinal {
        color: #facc15;
        font-size: 17px;
      }

      .compass-poi {
        font-size: 12px;
        font-weight: 800;
        color: #facc15;
        letter-spacing: 0.08em;
        margin-top: 2px;
      }

      /* Top Right: Minimap & Stats */
      .top-right-group {
        position: absolute;
        top: 14px;
        right: 18px;
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 8px;
      }

      .minimap-card {
        width: 136px;
        height: 136px;
        background: #071226;
        border: 2px solid #38e4ff;
        border-radius: 8px;
        overflow: hidden;
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.7);
        position: relative;
      }

      #minimap-canvas {
        width: 100%;
        height: 100%;
        display: block;
      }

      .status-pill {
        display: flex;
        align-items: center;
        gap: 10px;
        background: rgba(7, 18, 44, 0.88);
        border: 2px solid #1e3a8a;
        border-radius: 6px;
        padding: 4px 10px;
        font-size: 13px;
        font-weight: 800;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.5);
      }

      .status-pill .time {
        color: #38e4ff;
      }

      .status-pill .alive-tag {
        color: #94a3b8;
      }
      .status-pill .alive-val {
        color: #f8fafc;
        margin-left: 3px;
      }

      .status-pill .elims-val {
        color: #facc15;
        margin-left: 3px;
      }

      /* Building Materials Pills */
      .mat-group {
        display: flex;
        gap: 6px;
      }

      .mat-badge {
        display: flex;
        align-items: center;
        gap: 5px;
        background: rgba(15, 23, 42, 0.9);
        border: 2px solid #334155;
        border-radius: 6px;
        padding: 3px 8px;
        font-size: 13px;
        font-weight: 800;
      }

      .mat-wood { color: #f59e0b; border-color: #b45309; }
      .mat-stone { color: #cbd5e1; border-color: #64748b; }
      .mat-metal { color: #38bdf8; border-color: #0284c7; }

      .btn-reset-builds {
        pointer-events: auto;
        background: #dc2626;
        border: 2px solid #f87171;
        color: #ffffff;
        font-size: 12px;
        font-weight: 900;
        padding: 4px 10px;
        border-radius: 4px;
        cursor: pointer;
        transition: transform 0.1s, background 0.15s;
        box-shadow: 0 2px 8px rgba(220, 38, 38, 0.4);
      }
      .btn-reset-builds:hover {
        background: #ef4444;
        transform: scale(1.04);
      }

      /* Bottom Left: Health & Shield */
      .vitals-group {
        position: absolute;
        bottom: 20px;
        left: 20px;
        display: flex;
        flex-direction: column;
        gap: 6px;
        width: 270px;
      }

      .ammo-badge {
        font-size: 32px;
        font-weight: 900;
        line-height: 1;
        text-shadow: 0 2px 8px rgba(0, 0, 0, 0.8);
        display: flex;
        align-items: baseline;
        gap: 4px;
        color: #facc15;
      }

      .ammo-badge .reserve {
        font-size: 18px;
        font-weight: 700;
        color: #94a3b8;
      }

      .bar-frame {
        width: 100%;
        height: 22px;
        background: rgba(15, 23, 42, 0.85);
        border: 2px solid #1e293b;
        border-radius: 4px;
        overflow: hidden;
        position: relative;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.5);
      }

      .bar-fill {
        height: 100%;
        transition: width 0.15s ease-out;
      }

      .bar-shield {
        background: linear-gradient(90deg, #0284c7, #38bdf8);
      }

      .bar-health {
        background: linear-gradient(90deg, #16a34a, #4ade80);
      }

      .bar-text {
        position: absolute;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0 8px;
        font-size: 13px;
        font-weight: 900;
        text-shadow: 0 1px 3px rgba(0, 0, 0, 0.8);
      }

      /* Bottom Right: Build Hotbar & Weapon Hotbar */
      .bottom-right-group {
        position: absolute;
        bottom: 20px;
        right: 20px;
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 8px;
      }

      .action-row {
        display: flex;
        align-items: center;
        gap: 6px;
      }

      .action-btn {
        pointer-events: auto;
        background: rgba(15, 23, 42, 0.88);
        border: 2px solid #334155;
        border-radius: 5px;
        padding: 4px 10px;
        font-size: 13px;
        font-weight: 800;
        color: #e2e8f0;
        cursor: pointer;
        display: flex;
        align-items: center;
        gap: 6px;
        transition: all 0.15s ease;
      }

      .action-btn:hover {
        border-color: #38e4ff;
        background: rgba(30, 41, 59, 0.95);
        color: #38e4ff;
      }

      .action-btn.active {
        border-color: #facc15;
        color: #facc15;
        background: rgba(40, 30, 10, 0.9);
      }

      .build-pieces-row {
        display: flex;
        gap: 5px;
      }

      .build-piece-btn {
        pointer-events: auto;
        width: 44px;
        height: 44px;
        background: rgba(15, 23, 42, 0.85);
        border: 2px solid #475569;
        border-radius: 5px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        font-size: 11px;
        font-weight: 800;
        color: #94a3b8;
        transition: all 0.15s;
        position: relative;
      }

      .build-piece-btn svg {
        width: 18px;
        height: 18px;
        stroke: currentColor;
        fill: none;
        stroke-width: 2.2;
      }

      .build-piece-btn.active {
        border-color: #38e4ff;
        color: #38e4ff;
        box-shadow: 0 0 10px rgba(56, 228, 255, 0.5);
      }

      .build-piece-btn .key-hint {
        position: absolute;
        top: 2px;
        left: 4px;
        font-size: 10px;
        color: #facc15;
      }

      .hotbar-row {
        display: flex;
        gap: 6px;
      }

      .slot-item {
        pointer-events: auto;
        width: 58px;
        height: 58px;
        background: rgba(15, 23, 42, 0.9);
        border: 2px solid #475569;
        border-radius: 6px;
        position: relative;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: all 0.15s ease;
      }

      .slot-item.active {
        border-color: #facc15 !important;
        transform: translateY(-4px);
        box-shadow: 0 0 14px rgba(250, 204, 21, 0.6);
      }

      .slot-item .slot-key {
        position: absolute;
        top: 2px;
        left: 5px;
        font-size: 11px;
        font-weight: 900;
        color: #facc15;
      }

      .slot-item .slot-label {
        font-size: 10px;
        font-weight: 800;
        text-align: center;
        padding: 0 3px;
        line-height: 1.1;
      }

      .slot-item .slot-ammo {
        position: absolute;
        bottom: 2px;
        right: 4px;
        font-size: 11px;
        font-weight: 900;
        color: #f8fafc;
      }

      .rarity-common { border-color: #94a3b8; }
      .rarity-uncommon { border-color: #22c55e; }
      .rarity-rare { border-color: #3b82f6; }
      .rarity-epic { border-color: #a855f7; }
      .rarity-legendary { border-color: #eab308; }

      /* Event Banner Notification */
      .event-banner {
        position: absolute;
        top: 75px;
        left: 50%;
        transform: translateX(-50%);
        background: rgba(7, 18, 44, 0.92);
        border: 2px solid #38e4ff;
        border-radius: 6px;
        padding: 6px 20px;
        font-size: 15px;
        font-weight: 900;
        color: #facc15;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.7);
        opacity: 0;
        transition: opacity 0.25s, transform 0.25s;
        pointer-events: none;
      }

      .event-banner.show {
        opacity: 1;
        transform: translateX(-50%) translateY(4px);
      }

      /* Crosshairs Center Overlay */
      .crosshair-wrap {
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        pointer-events: none;
        z-index: 25;
        width: 80px;
        height: 80px;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .crosshair-wrap svg {
        overflow: visible;
      }

      .hitmarker {
        position: absolute;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        opacity: 0;
        transform: scale(0.8);
        transition: opacity 0.1s, transform 0.1s;
      }

      .hitmarker.active {
        opacity: 1;
        transform: scale(1.1);
      }

      /* Floating Damage Numbers */
      .damage-numbers-container {
        position: fixed;
        inset: 0;
        pointer-events: none;
        z-index: 26;
      }

      .damage-float {
        position: absolute;
        transform: translate(-50%, -100%);
        font-size: 24px;
        font-weight: 900;
        text-shadow: 0 2px 6px rgba(0, 0, 0, 0.9);
        animation: floatUp 0.85s forwards ease-out;
      }

      @keyframes floatUp {
        0% { opacity: 1; transform: translate(-50%, 0) scale(1.3); }
        50% { opacity: 1; transform: translate(-50%, -24px) scale(1); }
        100% { opacity: 0; transform: translate(-50%, -48px) scale(0.9); }
      }

      /* Modals (Menu, Locker, Emote Wheel) */
      .modal-backdrop {
        position: fixed;
        inset: 0;
        background: rgba(0, 0, 0, 0.75);
        backdrop-filter: blur(4px);
        z-index: 50;
        display: flex;
        align-items: center;
        justify-content: center;
        opacity: 0;
        pointer-events: none;
        transition: opacity 0.2s ease;
      }

      .modal-backdrop.open {
        opacity: 1;
        pointer-events: auto;
      }

      .modal-box {
        background: #0b1730;
        border: 3px solid #38e4ff;
        border-radius: 10px;
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.8);
        width: 90%;
        max-width: 640px;
        padding: 24px;
        display: flex;
        flex-direction: column;
        gap: 16px;
      }

      .modal-title {
        font-size: 32px;
        font-weight: 900;
        color: #facc15;
        text-shadow: 0 2px 8px rgba(0,0,0,0.6);
        text-align: center;
      }

      .btn-primary {
        background: #eab308;
        border: 2px solid #fef08a;
        color: #0f172a;
        font-size: 18px;
        font-weight: 900;
        padding: 10px 20px;
        border-radius: 6px;
        cursor: pointer;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        transition: all 0.15s ease;
        text-align: center;
      }

      .btn-primary:hover {
        background: #facc15;
        transform: translateY(-2px);
        box-shadow: 0 4px 14px rgba(250, 204, 21, 0.4);
      }

      .btn-secondary {
        background: #1e293b;
        border: 2px solid #38e4ff;
        color: #ffffff;
        font-size: 16px;
        font-weight: 800;
        padding: 8px 16px;
        border-radius: 6px;
        cursor: pointer;
        text-transform: uppercase;
        transition: all 0.15s ease;
        text-align: center;
      }

      .btn-secondary:hover {
        background: #334155;
        border-color: #7dd3fc;
      }

      /* Emote Wheel Slices */
      .emote-wheel-grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 10px;
      }

      .emote-card {
        background: #1e293b;
        border: 2px solid #475569;
        border-radius: 8px;
        padding: 12px;
        text-align: center;
        cursor: pointer;
        font-weight: 800;
        font-size: 14px;
        color: #f8fafc;
        transition: all 0.15s;
      }

      .emote-card:hover {
        border-color: #facc15;
        color: #facc15;
        background: #334155;
        transform: scale(1.04);
      }

      /* Locker Skin Grid */
      .skin-grid {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 10px;
        max-height: 280px;
        overflow-y: auto;
      }

      .skin-card {
        background: #1e293b;
        border: 2px solid #475569;
        border-radius: 6px;
        padding: 10px 6px;
        text-align: center;
        cursor: pointer;
        font-size: 13px;
        font-weight: 800;
        transition: all 0.15s;
      }

      .skin-card.selected {
        border-color: #facc15;
        background: rgba(250, 204, 21, 0.15);
      }

      .skin-card:hover {
        border-color: #38e4ff;
      }

      .bottom-info-banner {
        position: absolute;
        bottom: 6px;
        left: 50%;
        transform: translateX(-50%);
        font-size: 11px;
        font-weight: 700;
        color: rgba(255, 255, 255, 0.65);
        letter-spacing: 0.04em;
        text-align: center;
        text-shadow: 0 1px 3px rgba(0,0,0,0.8);
      }
    </style>
  </head>
  <body data-state="playing">
    <!-- WebGL Canvas for 3D Game Engine -->
    <canvas id="game-canvas"></canvas>

    <!-- PS1 Scanlines Overlay -->
    <div class="scanlines"></div>

    <!-- Dynamic HUD Layer -->
    <div class="hud-layer">
      <!-- Top Compass -->
      <div class="compass-bar">
        <div class="compass-ticks font-display">
          <span>NW</span>
          <span>·</span>
          <span class="cardinal">N</span>
          <span>·</span>
          <span>NE</span>
        </div>
        <div class="compass-poi font-display" id="hud-poi">1v1 Arena</div>
      </div>

      <!-- Top Right: Minimap, Alive/Elims, Materials -->
      <div class="top-right-group">
        <div class="minimap-card">
          <canvas id="minimap-canvas" width="256" height="256"></canvas>
        </div>

        <div class="status-pill font-display">
          <span class="time" id="hud-timer">Ph1 2:45</span>
          <span class="alive-tag">ALIVE<strong class="alive-val" id="hud-alive">2</strong></span>
          <span class="alive-tag">ELIMS<strong class="elims-val" id="hud-elims">0</strong></span>
        </div>

        <div class="mat-group font-display">
          <div class="mat-badge mat-wood" id="mat-wood">W 999</div>
          <div class="mat-badge mat-stone" id="mat-stone">S 999</div>
          <div class="mat-badge mat-metal" id="mat-metal">M 999</div>
        </div>

        <button class="btn-reset-builds font-display" id="btn-reset-builds" title="Reset all placed structures instantly">[K] RESET BUILDS</button>
      </div>

      <!-- Center Event Banner -->
      <div class="event-banner font-display" id="hud-banner">1V1 ARENA — CLICK ANY WEAPON ON THE WALL!</div>

      <!-- Crosshairs Container -->
      <div class="crosshair-wrap" id="crosshair-container" data-testid="p1-crosshair" data-weapon="pump_shotgun" data-crosshair-shape="shotgun_square_pump">
        <svg id="crosshair-svg" width="64" height="64" viewBox="0 0 64 64"></svg>
        <div class="hitmarker" id="hitmarker">
          <svg width="40" height="40" viewBox="0 0 40 40">
            <line x1="8" y1="8" x2="16" y2="16" stroke="#ef4444" stroke-width="3" stroke-linecap="round" />
            <line x1="32" y1="8" x2="24" y2="16" stroke="#ef4444" stroke-width="3" stroke-linecap="round" />
            <line x1="8" y1="32" x2="16" y2="24" stroke="#ef4444" stroke-width="3" stroke-linecap="round" />
            <line x1="32" y1="32" x2="24" y2="24" stroke="#ef4444" stroke-width="3" stroke-linecap="round" />
          </svg>
        </div>
      </div>

      <!-- Floating Damage Numbers Container -->
      <div class="damage-numbers-container" id="damage-container"></div>

      <!-- Bottom Left: Ammo & Vitals -->
      <div class="vitals-group">
        <div class="ammo-badge font-display" id="hud-ammo-wrap">
          <span id="hud-mag">5</span>
          <span class="reserve" id="hud-reserve">/ 999</span>
        </div>

        <!-- Shield Bar -->
        <div class="bar-frame">
          <div class="bar-fill bar-shield" id="bar-shield" style="width: 100%;"></div>
          <div class="bar-text font-display">
            <span>🛡 SHIELD</span>
            <span id="txt-shield">100 / 100</span>
          </div>
        </div>

        <!-- Health Bar -->
        <div class="bar-frame">
          <div class="bar-fill bar-health" id="bar-health" style="width: 100%;"></div>
          <div class="bar-text font-display">
            <span>❤ HEALTH</span>
            <span id="txt-health">100 / 100</span>
          </div>
        </div>
      </div>

      <!-- Bottom Right: Building Selector & 6-Slot Hotbar -->
      <div class="bottom-right-group">
        <div class="action-row">
          <button class="action-btn font-display" id="btn-drop">[G] DROP</button>
          <button class="action-btn font-display" id="btn-emote">[B] EMOTE</button>
          <button class="action-btn font-display" id="btn-mode">[M] 1V1 / ISLAND</button>

          <!-- Building Pieces -->
          <div class="build-pieces-row">
            <button class="build-piece-btn" data-piece="wall" id="btn-wall" title="Wall [Z]">
              <span class="key-hint">Z</span>
              <svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2" /></svg>
            </button>
            <button class="build-piece-btn" data-piece="floor" id="btn-floor" title="Floor [X]">
              <span class="key-hint">X</span>
              <svg viewBox="0 0 24 24"><polygon points="12,3 22,12 12,21 2,12" /></svg>
            </button>
            <button class="build-piece-btn" data-piece="ramp" id="btn-ramp" title="Ramp [C]">
              <span class="key-hint">C</span>
              <svg viewBox="0 0 24 24"><polygon points="3,21 21,21 21,5" /></svg>
            </button>
            <button class="build-piece-btn" data-piece="roof" id="btn-roof" title="Roof [V]">
              <span class="key-hint">V</span>
              <svg viewBox="0 0 24 24"><polygon points="12,3 21,21 3,21" /></svg>
            </button>
          </div>
        </div>

        <!-- Hotbar Slots -->
        <div class="hotbar-row" id="hotbar-slots">
          <div class="slot-item rarity-common" data-slot="0" id="slot-0">
            <span class="slot-key font-display">F</span>
            <span class="slot-label font-display">PICK</span>
          </div>
          <div class="slot-item rarity-epic active" data-slot="1" id="slot-1">
            <span class="slot-key font-display">1</span>
            <span class="slot-label font-display">PUMP</span>
            <span class="slot-ammo font-display">5</span>
          </div>
          <div class="slot-item rarity-legendary" data-slot="2" id="slot-2">
            <span class="slot-key font-display">2</span>
            <span class="slot-label font-display">SCAR</span>
            <span class="slot-ammo font-display">30</span>
          </div>
          <div class="slot-item rarity-common" data-slot="3" id="slot-3">
            <span class="slot-key font-display">3</span>
            <span class="slot-label font-display">-</span>
          </div>
          <div class="slot-item rarity-common" data-slot="4" id="slot-4">
            <span class="slot-key font-display">4</span>
            <span class="slot-label font-display">-</span>
          </div>
          <div class="slot-item rarity-common" data-slot="5" id="slot-5">
            <span class="slot-key font-display">5</span>
            <span class="slot-label font-display">-</span>
          </div>
        </div>
      </div>

      <!-- Controls Hint -->
      <div class="bottom-info-banner">Click viewport or ←/→ Look · [WASD] Move · [1-5/F] Weapons · [Z/X/C/V] Build · [H] Edit · [G] Drop · [B] Emotes · [K] Reset Builds · [Esc] Menu</div>
    </div>

    <!-- Modals -->
    <!-- Emote Wheel Modal -->
    <div class="modal-backdrop" id="modal-emotes">
      <div class="modal-box">
        <div class="modal-title font-display">EMOTE WHEEL</div>
        <div class="emote-wheel-grid font-display" id="emote-grid">
          <div class="emote-card" data-emote="default_dance">DEFAULT DANCE</div>
          <div class="emote-card" data-emote="floss">FLOSS</div>
          <div class="emote-card" data-emote="orange_justice">ORANGE JUSTICE</div>
          <div class="emote-card" data-emote="dab">INFINITE DAB</div>
          <div class="emote-card" data-emote="take_the_l">TAKE THE L</div>
          <div class="emote-card" data-emote="robot">THE ROBOT</div>
        </div>
        <button class="btn-secondary font-display" id="btn-close-emotes">CLOSE [B]</button>
      </div>
    </div>

    <!-- Main Menu / Pause Modal -->
    <div class="modal-backdrop" id="modal-menu">
      <div class="modal-box">
        <div class="modal-title font-display">FORTNITE PS1</div>
        <button class="btn-primary font-display" id="btn-resume">RESUME MATCH</button>
        <button class="btn-secondary font-display" id="btn-select-1v1">1V1 ARENA DUEL</button>
        <button class="btn-secondary font-display" id="btn-select-island">BATTLE ROYALE ISLAND</button>
        <button class="btn-secondary font-display" id="btn-open-locker">LOCKER (SKINS)</button>
      </div>
    </div>

    <!-- Locker Modal -->
    <div class="modal-backdrop" id="modal-locker">
      <div class="modal-box">
        <div class="modal-title font-display">LOCKER SELECTOR</div>
        <div class="skin-grid font-display" id="skin-grid">
          <div class="skin-card selected" data-skin="ramirez">RAMIREZ</div>
          <div class="skin-card" data-skin="jonesy">JONESY</div>
          <div class="skin-card" data-skin="skull">SKULL TROOPER</div>
          <div class="skin-card" data-skin="drift">DRIFT</div>
          <div class="skin-card" data-skin="black_knight">BLACK KNIGHT</div>
          <div class="skin-card" data-skin="raven">RAVEN</div>
          <div class="skin-card" data-skin="cuddle">CUDDLE LEADER</div>
          <div class="skin-card" data-skin="peely">PEELY</div>
        </div>
        <button class="btn-secondary font-display" id="btn-close-locker">BACK</button>
      </div>
    </div>

    <!-- Single Self-Contained Vanilla JavaScript Game Engine -->
    <script>
      (function() {
        console.log("Initializing FORTNITE: PlayStation 1 Edition standalone single-file engine...");

        // =========================================================================
        // 1. WEB AUDIO API RETRO SOUND SYNTHESIZER
        // =========================================================================
        class SoundFX {
          constructor() {
            this.ctx = null;
          }
          init() {
            if (!this.ctx) {
              const AudioCtx = window.AudioContext || window.webkitAudioContext;
              if (AudioCtx) this.ctx = new AudioCtx();
            }
            if (this.ctx && this.ctx.state === 'suspended') {
              this.ctx.resume().catch(() => {});
            }
          }
          playShoot(type) {
            this.init();
            if (!this.ctx) return;
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.connect(gain);
            gain.connect(this.ctx.destination);

            if (type === 'shotgun') {
              osc.type = 'sawtooth';
              osc.frequency.setValueAtTime(140, now);
              osc.frequency.exponentialRampToValueAtTime(30, now + 0.18);
              gain.gain.setValueAtTime(0.4, now);
              gain.gain.exponentialRampToValueAtTime(0.01, now + 0.22);
              osc.start(now);
              osc.stop(now + 0.23);
            } else if (type === 'sniper') {
              osc.type = 'square';
              osc.frequency.setValueAtTime(260, now);
              osc.frequency.exponentialRampToValueAtTime(40, now + 0.35);
              gain.gain.setValueAtTime(0.5, now);
              gain.gain.exponentialRampToValueAtTime(0.01, now + 0.38);
              osc.start(now);
              osc.stop(now + 0.39);
            } else if (type === 'rocket') {
              osc.type = 'triangle';
              osc.frequency.setValueAtTime(90, now);
              osc.frequency.linearRampToValueAtTime(180, now + 0.15);
              gain.gain.setValueAtTime(0.4, now);
              gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
              osc.start(now);
              osc.stop(now + 0.41);
            } else { // AR, pistol, smg
              osc.type = 'sawtooth';
              osc.frequency.setValueAtTime(220, now);
              osc.frequency.exponentialRampToValueAtTime(60, now + 0.1);
              gain.gain.setValueAtTime(0.3, now);
              gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);
              osc.start(now);
              osc.stop(now + 0.13);
            }
          }
          playHitmarker() {
            this.init();
            if (!this.ctx) return;
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(800, now);
            osc.frequency.setValueAtTime(1200, now + 0.03);
            gain.gain.setValueAtTime(0.35, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.09);
          }
          playBuild() {
            this.init();
            if (!this.ctx) return;
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(150, now);
            osc.frequency.setValueAtTime(280, now + 0.04);
            gain.gain.setValueAtTime(0.35, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.13);
          }
          playJump() {
            this.init();
            if (!this.ctx) return;
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(160, now);
            osc.frequency.exponentialRampToValueAtTime(320, now + 0.14);
            gain.gain.setValueAtTime(0.2, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.16);
          }
          playBounce() {
            this.init();
            if (!this.ctx) return;
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(180, now);
            osc.frequency.exponentialRampToValueAtTime(680, now + 0.25);
            gain.gain.setValueAtTime(0.4, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.36);
          }
          playEmoteLoop() {
            this.init();
            if (!this.ctx) return;
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sawtooth';
            const notes = [261.63, 293.66, 329.63, 392.00, 440.00];
            const note = notes[Math.floor(Math.random() * notes.length)];
            osc.frequency.setValueAtTime(note, now);
            gain.gain.setValueAtTime(0.18, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.21);
          }
        }
        const sfx = new SoundFX();

        // =========================================================================
        // 2. WEAPON DEFINITIONS & ALL 24 UNIQUE CROSSHAIRS
        // =========================================================================
        const WEAPONS = {
          pickaxe: { id: 'pickaxe', name: 'Pickaxe', category: 'melee', damage: 20, fireRate: 1.8, range: 5.8, magSize: 0, crosshair: 'pickaxe_diamond' },
          pump_shotgun: { id: 'pump_shotgun', name: 'Pump Shotgun', category: 'shotgun', damage: 85, fireRate: 0.9, range: 72, magSize: 5, pellets: 8, crosshair: 'shotgun_square_pump' },
          tactical_shotgun: { id: 'tactical_shotgun', name: 'Tactical Shotgun', category: 'shotgun', damage: 68, fireRate: 1.4, range: 64, magSize: 8, pellets: 8, crosshair: 'shotgun_square_tac' },
          heavy_shotgun: { id: 'heavy_shotgun', name: 'Heavy Shotgun', category: 'shotgun', damage: 74, fireRate: 1.1, range: 96, magSize: 7, pellets: 6, crosshair: 'shotgun_square_heavy' },
          double_barrel: { id: 'double_barrel', name: 'Double Barrel', category: 'shotgun', damage: 95, fireRate: 2.2, range: 42, magSize: 2, pellets: 10, crosshair: 'shotgun_square_double' },
          assault_rifle: { id: 'assault_rifle', name: 'Assault Rifle', category: 'rifle', damage: 32, fireRate: 5.5, range: 280, magSize: 30, crosshair: 'ar_classic' },
          burst_ar: { id: 'burst_ar', name: 'Burst AR', category: 'rifle', damage: 29, fireRate: 4.8, range: 295, magSize: 30, crosshair: 'burst_chevron' },
          thermal_ar: { id: 'thermal_ar', name: 'Thermal Scoped AR', category: 'rifle', damage: 36, fireRate: 2.2, range: 440, magSize: 15, crosshair: 'thermal_optic' },
          smg: { id: 'smg', name: 'Submachine Gun', category: 'smg', damage: 17, fireRate: 11.0, range: 150, magSize: 30, crosshair: 'smg_compact' },
          suppressed_smg: { id: 'suppressed_smg', name: 'Suppressed SMG', category: 'smg', damage: 20, fireRate: 9.0, range: 175, magSize: 30, crosshair: 'smg_stealth' },
          minigun: { id: 'minigun', name: 'Minigun', category: 'smg', damage: 16, fireRate: 12.5, range: 195, magSize: 60, crosshair: 'minigun_gatling' },
          drum_gun: { id: 'drum_gun', name: 'Drum Gun', category: 'smg', damage: 24, fireRate: 8.8, range: 195, magSize: 50, crosshair: 'drum_gun_brackets' },
          pistol: { id: 'pistol', name: 'Pistol', category: 'pistol', damage: 23, fireRate: 4.8, range: 170, magSize: 16, crosshair: 'pistol_open_top' },
          revolver: { id: 'revolver', name: 'Revolver', category: 'pistol', damage: 54, fireRate: 0.95, range: 220, magSize: 6, crosshair: 'revolver_wheel' },
          flint_knock: { id: 'flint_knock', name: 'Flint-Knock Pistol', category: 'pistol', damage: 98, fireRate: 0.95, range: 160, magSize: 1, crosshair: 'flint_knock_compass' },
          hunting_rifle: { id: 'hunting_rifle', name: 'Hunting Rifle', category: 'sniper', damage: 78, fireRate: 0.9, range: 380, magSize: 1, crosshair: 'hunting_iron' },
          bolt_sniper: { id: 'bolt_sniper', name: 'Bolt Sniper', category: 'sniper', damage: 95, fireRate: 0.6, range: 460, magSize: 1, crosshair: 'bolt_sniper_mil' },
          heavy_sniper: { id: 'heavy_sniper', name: 'Heavy Sniper', category: 'sniper', damage: 132, fireRate: 0.45, range: 540, magSize: 1, crosshair: 'heavy_sniper_heavy_mil' },
          rocket_launcher: { id: 'rocket_launcher', name: 'Rocket Launcher', category: 'launcher', damage: 95, fireRate: 0.55, range: 340, magSize: 1, crosshair: 'rpg_blast_ladder' },
          grenade_launcher: { id: 'grenade_launcher', name: 'Grenade Launcher', category: 'launcher', damage: 88, fireRate: 0.95, range: 260, magSize: 6, crosshair: 'grenade_arc_ladder' },
          boogie_bomb: { id: 'boogie_bomb', name: 'Boogie Bomb', category: 'launcher', damage: 0, fireRate: 1.35, range: 130, magSize: 2, crosshair: 'boogie_disco' },
          grappler: { id: 'grappler', name: 'Grappler', category: 'pistol', damage: 0, fireRate: 1.15, range: 115, magSize: 10, crosshair: 'grappler_circle_x' },
        };

        const ARENA_WALL_ENTRIES = [
          // Row 1
          { id: 'assault_rifle', label: 'SCAR', rarity: 'legendary' },
          { id: 'burst_ar', label: 'BURST', rarity: 'rare' },
          { id: 'thermal_ar', label: 'THERMAL', rarity: 'legendary' },
          { id: 'pump_shotgun', label: 'PUMP', rarity: 'epic' },
          { id: 'tactical_shotgun', label: 'TAC SHOT', rarity: 'rare' },
          { id: 'heavy_shotgun', label: 'HVY SHOT', rarity: 'legendary' },
          { id: 'double_barrel', label: 'DBL BRL', rarity: 'legendary' },
          { id: 'smg', label: 'SMG', rarity: 'rare' },
          { id: 'suppressed_smg', label: 'SUPP SMG', rarity: 'rare' },
          { id: 'drum_gun', label: 'DRUM GUN', rarity: 'rare' },
          { id: 'minigun', label: 'MINIGUN', rarity: 'legendary' },
          { id: 'pistol', label: 'PISTOL', rarity: 'uncommon' },
          // Row 2
          { id: 'revolver', label: 'REVOLVER', rarity: 'rare' },
          { id: 'flint_knock', label: 'FLINT', rarity: 'uncommon' },
          { id: 'grappler', label: 'GRAPPLER', rarity: 'epic' },
          { id: 'hunting_rifle', label: 'HUNTING', rarity: 'rare' },
          { id: 'bolt_sniper', label: 'BOLT SNP', rarity: 'legendary' },
          { id: 'heavy_sniper', label: 'HVY SNP', rarity: 'legendary' },
          { id: 'rocket_launcher', label: 'RPG', rarity: 'legendary' },
          { id: 'grenade_launcher', label: 'GRENADE', rarity: 'epic' },
          { id: 'boogie_bomb', label: 'BOOGIE', rarity: 'rare' },
          { id: 'small_shield', label: 'MINIS', rarity: 'uncommon', isConsumable: true },
          { id: 'slurp_juice', label: 'SLURP', rarity: 'epic', isConsumable: true },
          { id: 'chug_jug', label: 'CHUG JUG', rarity: 'legendary', isConsumable: true },
        ];

        function renderCrosshairSVG(shape, isADS) {
          const s = isADS ? 0.75 : 1.0;
          let content = '';
          const stroke = '#ffffff';

          switch (shape) {
            case 'shotgun_square_pump':
              content = \`
                <rect x="\${32 - 14 * s}" y="\${32 - 14 * s}" width="\${28 * s}" height="\${28 * s}" stroke="\${stroke}" stroke-width="2.4" fill="none" />
                <rect x="\${32 - 7 * s}" y="\${32 - 7 * s}" width="\${14 * s}" height="\${14 * s}" stroke="rgba(255,255,255,0.7)" stroke-width="1.8" fill="none" stroke-dasharray="3 3" />
                <circle cx="32" cy="32" r="2.2" fill="\${stroke}" />
              \`;
              break;
            case 'shotgun_square_tac':
              content = \`
                <rect x="\${32 - 16 * s}" y="\${32 - 16 * s}" width="\${32 * s}" height="\${32 * s}" rx="4" stroke="\${stroke}" stroke-width="2.2" fill="none" />
                <circle cx="32" cy="32" r="2.5" fill="\${stroke}" />
              \`;
              break;
            case 'shotgun_square_heavy':
              content = \`
                <rect x="\${32 - 11 * s}" y="\${32 - 11 * s}" width="\${22 * s}" height="\${22 * s}" stroke="\${stroke}" stroke-width="2.5" fill="none" />
                <polygon points="32,\${32 - 6 * s} \${32 + 6 * s},32 32,\${32 + 6 * s} \${32 - 6 * s},32" fill="none" stroke="\${stroke}" stroke-width="1.5" />
                <circle cx="32" cy="32" r="2" fill="\${stroke}" />
              \`;
              break;
            case 'shotgun_square_double':
              content = \`
                <rect x="\${32 - 20 * s}" y="\${32 - 13 * s}" width="\${40 * s}" height="\${26 * s}" stroke="\${stroke}" stroke-width="2.2" fill="none" />
                <line x1="\${32 - 8 * s}" y1="32" x2="\${32 - 4 * s}" y2="32" stroke="\${stroke}" stroke-width="2" />
                <line x1="\${32 + 4 * s}" y1="32" x2="\${32 + 8 * s}" y2="32" stroke="\${stroke}" stroke-width="2" />
                <circle cx="32" cy="32" r="2" fill="\${stroke}" />
              \`;
              break;
            case 'grappler_circle_x':
              content = \`
                <circle cx="32" cy="32" r="\${16 * s}" stroke="\${stroke}" stroke-width="2.5" fill="none" />
                <circle cx="32" cy="32" r="\${10 * s}" stroke="rgba(56,228,255,0.6)" stroke-width="1.5" fill="none" />
                <line x1="\${32 - 11 * s}" y1="\${32 - 11 * s}" x2="\${32 + 11 * s}" y2="\${32 + 11 * s}" stroke="\${stroke}" stroke-width="2.4" />
                <line x1="\${32 + 11 * s}" y1="\${32 - 11 * s}" x2="\${32 - 11 * s}" y2="\${32 + 11 * s}" stroke="\${stroke}" stroke-width="2.4" />
                <circle cx="32" cy="32" r="2.5" fill="#38e4ff" />
              \`;
              break;
            case 'rpg_blast_ladder':
              content = \`
                <circle cx="32" cy="32" r="\${18 * s}" stroke="\${stroke}" stroke-width="2" fill="none" stroke-dasharray="6 4" />
                <line x1="32" y1="\${32 - 12 * s}" x2="32" y2="\${32 + 12 * s}" stroke="\${stroke}" stroke-width="2" />
                <line x1="\${32 - 10 * s}" y1="32" x2="\${32 + 10 * s}" y2="32" stroke="\${stroke}" stroke-width="2" />
                <line x1="\${32 - 6 * s}" y1="\${32 + 8 * s}" x2="\${32 + 6 * s}" y2="\${32 + 8 * s}" stroke="\${stroke}" stroke-width="1.8" />
              \`;
              break;
            case 'bolt_sniper_mil':
            case 'heavy_sniper_heavy_mil':
              content = \`
                <circle cx="32" cy="32" r="\${26 * s}" stroke="\${stroke}" stroke-width="2" fill="none" />
                <line x1="4" y1="32" x2="60" y2="32" stroke="\${stroke}" stroke-width="1.8" />
                <line x1="32" y1="4" x2="32" y2="60" stroke="\${stroke}" stroke-width="1.8" />
                <circle cx="32" cy="32" r="2" fill="#ef4444" />
              \`;
              break;
            case 'build_blueprint':
              content = \`
                <rect x="\${32 - 12 * s}" y="\${32 - 12 * s}" width="\${24 * s}" height="\${24 * s}" stroke="#38e4ff" stroke-width="2" fill="rgba(56,228,255,0.15)" />
                <line x1="32" y1="\${32 - 12 * s}" x2="32" y2="\${32 + 12 * s}" stroke="#38e4ff" stroke-width="1.5" />
                <line x1="\${32 - 12 * s}" y1="32" x2="\${32 + 12 * s}" y2="32" stroke="#38e4ff" stroke-width="1.5" />
              \`;
              break;
            default: // ar_classic, pistol_open_top, etc.
              content = \`
                <line x1="32" y1="\${32 - 12 * s}" x2="32" y2="\${32 - 4 * s}" stroke="\${stroke}" stroke-width="2.2" stroke-linecap="round" />
                <line x1="32" y1="\${32 + 4 * s}" x2="32" y2="\${32 + 12 * s}" stroke="\${stroke}" stroke-width="2.2" stroke-linecap="round" />
                <line x1="\${32 - 12 * s}" y1="32" x2="\${32 - 4 * s}" y2="32" stroke="\${stroke}" stroke-width="2.2" stroke-linecap="round" />
                <line x1="\${32 + 4 * s}" y1="32" x2="\${32 + 12 * s}" y2="32" stroke="\${stroke}" stroke-width="2.2" stroke-linecap="round" />
                <circle cx="32" cy="32" r="1.8" fill="\${stroke}" />
              \`;
              break;
          }
          return content;
        }

        // =========================================================================
        // 3. GAME STATE & INVENTORY
        // =========================================================================
        const state = {
          gameMode: 'arena_1v1', // 'arena_1v1' or 'island'
          screen: 'playing',
          activeSlot: 1,
          buildMode: false,
          activePiece: 'wall',
          buildEdit: 'solid',
          isADS: false,
          health: 100,
          shield: 100,
          aliveCount: 2,
          elims: 0,
          materials: { wood: 999, stone: 999, metal: 999 },
          slots: [
            { id: 'pickaxe', name: 'Pickaxe', ammo: 0, mag: 0, rarity: 'common' },
            { id: 'pump_shotgun', name: 'Pump', ammo: 999, mag: 5, rarity: 'epic' },
            { id: 'assault_rifle', name: 'SCAR', ammo: 999, mag: 30, rarity: 'legendary' },
            null,
            null,
            null
          ],
          skin: 'ramirez',
          pointerLocked: false,
          currentPOI: '1v1 Arena',
          stormTimer: 165,
          structures: [] // { mesh, piece, material, hp, key }
        };

        // URL Parameter handling for ?autostart=1, ?mode=1v1, ?poi=...
        const urlParams = new URLSearchParams(window.location.search);
        if (urlParams.get('mode') === '1v1' || urlParams.get('mode') === 'arena_1v1') {
          state.gameMode = 'arena_1v1';
        } else if (urlParams.get('mode') === 'island') {
          state.gameMode = 'island';
        }

        // =========================================================================
        // 4. THREE.JS 3D SCENE & WORLD GENERATION
        // =========================================================================
        const canvas = document.getElementById('game-canvas');
        const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.setPixelRatio(1.0);
        renderer.shadowMap.enabled = false; // PS1 low-poly aesthetic

        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0xd59b75);
        scene.fog = new THREE.Fog(0xd59b75, 40, 600);

        const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.25, 2200);

        // Lighting
        const ambLight = new THREE.AmbientLight(0xfff1e6, 0.75);
        scene.add(ambLight);
        const dirLight = new THREE.DirectionalLight(0xffedd5, 1.05);
        dirLight.position.set(60, 120, -50);
        scene.add(dirLight);

        // Materials cache
        const mats = {
          floorGrid: new THREE.MeshLambertMaterial({ color: 0x16233d }),
          neonCyan: new THREE.MeshBasicMaterial({ color: 0x38e4ff }),
          neonGold: new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
          woodPlank: new THREE.MeshLambertMaterial({ color: 0xb07237 }),
          stoneBrick: new THREE.MeshLambertMaterial({ color: 0x64748b }),
          metalWall: new THREE.MeshLambertMaterial({ color: 0x334155 }),
          greenTerrain: new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.9, flatShading: true }),
          buildingWall: new THREE.MeshLambertMaterial({ color: 0x94a3b8 }),
          roofPitched: new THREE.MeshLambertMaterial({ color: 0xb91c1c }),
          windowGlass: new THREE.MeshLambertMaterial({ color: 0x38bdf8 }),
          hologramBlue: new THREE.MeshBasicMaterial({ color: 0x38e4ff, wireframe: true, transparent: true, opacity: 0.6 }),
        };

        // World groups
        const islandGroup = new THREE.Group();
        const arenaGroup = new THREE.Group();
        scene.add(islandGroup);
        scene.add(arenaGroup);

        // Canvas Texture Helper for Text Labels
        function createTextTexture(label, bgHex, borderHex) {
          const cvs = document.createElement('canvas');
          cvs.width = 128;
          cvs.height = 128;
          const ctx = cvs.getContext('2d');
          ctx.fillStyle = bgHex;
          ctx.fillRect(0, 0, 128, 128);
          ctx.strokeStyle = borderHex;
          ctx.lineWidth = 8;
          ctx.strokeRect(4, 4, 120, 120);
          ctx.fillStyle = '#ffffff';
          ctx.font = '900 24px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, 64, 64);
          const tex = new THREE.CanvasTexture(cvs);
          tex.magFilter = THREE.NearestFilter;
          return tex;
        }

        // Build 1v1 Arena Deck & Giant Weapon Wall
        function build1v1Arena() {
          while (arenaGroup.children.length > 0) arenaGroup.remove(arenaGroup.children[0]);

          // Combat Deck (80x80)
          const deck = new THREE.Mesh(new THREE.BoxGeometry(80, 2, 80), mats.floorGrid);
          deck.position.set(0, -1, 0);
          arenaGroup.add(deck);

          // Neon Border Rails
          const railN = new THREE.Mesh(new THREE.BoxGeometry(81, 0.4, 0.6), mats.neonCyan);
          railN.position.set(0, 0.2, -40);
          const railS = new THREE.Mesh(new THREE.BoxGeometry(81, 0.4, 0.6), mats.neonCyan);
          railS.position.set(0, 0.2, 40);
          const railW = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4, 81), mats.neonCyan);
          railW.position.set(-40, 0.2, 0);
          const railE = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4, 81), mats.neonCyan);
          railE.position.set(40, 0.2, 0);
          arenaGroup.add(railN, railS, railW, railE);

          // Center 1v1 Duel Ramps
          const rampGeo = new THREE.BoxGeometry(5.2, 0.25, 3.8);
          const rampW = new THREE.Mesh(rampGeo, mats.woodPlank);
          rampW.rotation.z = 0.52;
          rampW.position.set(-2.2, 1.2, 1.5);
          const rampE = new THREE.Mesh(rampGeo, mats.woodPlank);
          rampE.rotation.z = -0.52;
          rampE.position.set(2.2, 1.2, 1.5);
          arenaGroup.add(rampW, rampE);

          // 2 Super Bounce Pads
          for (const bx of [-12, 12]) {
            const pad = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.15, 3.2), mats.neonCyan);
            pad.position.set(bx, 0.08, -2);
            arenaGroup.add(pad);
          }

          // Giant 24-Slot Weapon Wall (North Wall at z = -22)
          const wallBack = new THREE.Mesh(new THREE.BoxGeometry(46, 10, 1.2), new THREE.MeshLambertMaterial({ color: 0x071226 }));
          wallBack.position.set(0, 5, -22.6);
          const wallBorder = new THREE.Mesh(new THREE.BoxGeometry(46.8, 10.8, 0.2), mats.neonCyan);
          wallBorder.position.set(0, 5, -22);
          arenaGroup.add(wallBack, wallBorder);

          // Top Marquee Banner
          const marqueeCanvas = document.createElement('canvas');
          marqueeCanvas.width = 512;
          marqueeCanvas.height = 64;
          const mCtx = marqueeCanvas.getContext('2d');
          mCtx.fillStyle = '#07142e';
          mCtx.fillRect(0, 0, 512, 64);
          mCtx.strokeStyle = '#38e4ff';
          mCtx.lineWidth = 6;
          mCtx.strokeRect(3, 3, 506, 58);
          mCtx.fillStyle = '#facc15';
          mCtx.font = '900 28px monospace';
          mCtx.textAlign = 'center';
          mCtx.textBaseline = 'middle';
          mCtx.fillText('ALL WEAPONS - CLICK TO EQUIP', 256, 32);
          const marqueeTex = new THREE.CanvasTexture(marqueeCanvas);
          const marqueeMesh = new THREE.Mesh(
            new THREE.BoxGeometry(26, 3.2, 0.3),
            new THREE.MeshBasicMaterial({ map: marqueeTex })
          );
          marqueeMesh.position.set(0, 11.5, -22);
          arenaGroup.add(marqueeMesh);

          // Weapon Wall Grid Slots (2 rows of 12)
          window.arenaWallTiles = [];
          for (let r = 0; r < 2; r++) {
            for (let c = 0; c < 12; c++) {
              const idx = r * 12 + c;
              const entry = ARENA_WALL_ENTRIES[idx];
              if (!entry) continue;

              const x = -20 + c * 3.65;
              const y = 7.2 - r * 4.0;
              const z = -21.8;

              const bgHex = entry.rarity === 'legendary' ? '#b45309' :
                            entry.rarity === 'epic' ? '#6b21a8' :
                            entry.rarity === 'rare' ? '#1e40af' :
                            entry.rarity === 'uncommon' ? '#15803d' : '#475569';
              const borderHex = entry.rarity === 'legendary' ? '#facc15' :
                                entry.rarity === 'epic' ? '#c084fc' :
                                entry.rarity === 'rare' ? '#60a5fa' :
                                entry.rarity === 'uncommon' ? '#4ade80' : '#cbd5e1';

              const tileTex = createTextTexture(entry.label, bgHex, borderHex);
              const tileMat = new THREE.MeshBasicMaterial({ map: tileTex });
              const tile = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.4, 0.3), tileMat);
              tile.position.set(x, y, z);
              tile.userData = { entry };
              arenaGroup.add(tile);
              window.arenaWallTiles.push(tile);
            }
          }
        }

        // Build 1000m Island & POIs
        function buildIsland() {
          while (islandGroup.children.length > 0) islandGroup.remove(islandGroup.children[0]);

          // Rolling green terrain (1000m x 1000m)
          const terrainGeo = new THREE.PlaneGeometry(1000, 1000, 64, 64);
          terrainGeo.rotateX(-Math.PI / 2);
          const pos = terrainGeo.attributes.position;
          for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const z = pos.getZ(i);
            const dist = Math.hypot(x, z);
            let h = Math.sin(x * 0.015) * 5 + Math.cos(z * 0.015) * 4;
            // Flat pad at Tilted, Pleasant, Dusty
            if (Math.hypot(x - -200, z - -12) < 80) h = 4.4;
            if (Math.hypot(x - -225, z - -210) < 70) h = 4.0;
            if (Math.hypot(x - 34, z - -10) < 60) h = 3.8;
            if (dist > 450) h -= (dist - 450) * 0.2; // coast drop
            pos.setY(i, h);
          }
          terrainGeo.computeVertexNormals();
          const terrain = new THREE.Mesh(terrainGeo, mats.greenTerrain);
          islandGroup.add(terrain);

          // Pleasant Park Houses
          function addHouse(hx, hz, floors, roofColor) {
            const h = floors * 3.4;
            const b = new THREE.Mesh(new THREE.BoxGeometry(12, h, 10), mats.buildingWall);
            b.position.set(hx, 4.0 + h / 2, hz);
            const r = new THREE.Mesh(new THREE.ConeGeometry(8.5, 3.2, 4), new THREE.MeshLambertMaterial({ color: roofColor }));
            r.rotation.y = Math.PI / 4;
            r.position.set(hx, 4.0 + h + 1.6, hz);
            // Window details
            const w1 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 0.2), mats.windowGlass);
            w1.position.set(hx - 3, 4.0 + 1.8, hz + 5.1);
            const w2 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 0.2), mats.windowGlass);
            w2.position.set(hx + 3, 4.0 + 1.8, hz + 5.1);
            islandGroup.add(b, r, w1, w2);
          }
          addHouse(-240, -225, 2, 0xb91c1c);
          addHouse(-210, -225, 2, 0x1d4ed8);
          addHouse(-240, -195, 1, 0xb91c1c);
          addHouse(-210, -195, 2, 0x4b5563);

          // Tilted Towers Skyscrapers
          function addTower(tx, tz, floors) {
            const th = floors * 4.2;
            const tw = new THREE.Mesh(new THREE.BoxGeometry(15, th, 14), mats.metalWall);
            tw.position.set(tx, 4.4 + th / 2, tz);
            // Parapet & Rooftop AC
            const ac = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.2, 2.0), mats.stoneBrick);
            ac.position.set(tx + 3, 4.4 + th + 0.6, tz - 2);
            islandGroup.add(tw, ac);
          }
          addTower(-220, -25, 4);
          addTower(-180, -25, 5);
          addTower(-220, 20, 3);
          addTower(-180, 20, 4);

          // Dusty Depot (3 Warehouses: Red, Blue, Gray)
          for (let i = -1; i <= 1; i++) {
            const clr = i === -1 ? 0x7f1d1d : i === 0 ? 0x1e3a8a : 0x475569;
            const dep = new THREE.Mesh(new THREE.BoxGeometry(12, 7, 22), new THREE.MeshLambertMaterial({ color: clr }));
            dep.position.set(34 + i * 16, 3.8 + 3.5, -10);
            islandGroup.add(dep);
          }
        }

        build1v1Arena();
        buildIsland();

        // Switch World Visibility
        function updateGameModeWorld() {
          if (state.gameMode === 'arena_1v1') {
            arenaGroup.visible = true;
            islandGroup.visible = false;
            state.currentPOI = '1v1 Arena';
            document.getElementById('btn-reset-builds').style.display = 'block';
          } else {
            arenaGroup.visible = false;
            islandGroup.visible = true;
            state.currentPOI = 'Pleasant Park';
            document.getElementById('btn-reset-builds').style.display = 'none';
          }
          document.getElementById('hud-poi').textContent = state.currentPOI;
        }
        updateGameModeWorld();

        // =========================================================================
        // 5. PLAYER CHARACTER & CONTROLS
        // =========================================================================
        const player = {
          x: 0, y: 0, z: 12,
          vx: 0, vy: 0, vz: 0,
          yaw: 0, pitch: 0.05,
          grounded: true,
          mesh: new THREE.Group()
        };

        // Low-poly Character Rig
        const charGeoTorso = new THREE.BoxGeometry(0.85, 1.0, 0.45);
        const charGeoHead = new THREE.BoxGeometry(0.45, 0.45, 0.45);
        const charGeoLimb = new THREE.BoxGeometry(0.26, 0.85, 0.26);

        const playerMatTorso = new THREE.MeshLambertMaterial({ color: 0x48543d });
        const playerMatSkin = new THREE.MeshLambertMaterial({ color: 0xb97b56 });
        const playerMatPants = new THREE.MeshLambertMaterial({ color: 0x7a6343 });

        const torso = new THREE.Mesh(charGeoTorso, playerMatTorso);
        torso.position.y = 1.25;
        const head = new THREE.Mesh(charGeoHead, playerMatSkin);
        head.position.y = 1.95;
        const armL = new THREE.Mesh(charGeoLimb, playerMatSkin);
        armL.position.set(-0.58, 1.2, 0);
        const armR = new THREE.Mesh(charGeoLimb, playerMatSkin);
        armR.position.set(0.58, 1.2, 0);
        const legL = new THREE.Mesh(charGeoLimb, playerMatPants);
        legL.position.set(-0.25, 0.45, 0);
        const legR = new THREE.Mesh(charGeoLimb, playerMatPants);
        legR.position.set(0.25, 0.45, 0);

        player.mesh.add(torso, head, armL, armR, legL, legR);
        scene.add(player.mesh);

        // Building Preview Hologram Mesh
        const buildPreview = new THREE.Mesh(new THREE.BoxGeometry(4, 3.2, 0.2), mats.hologramBlue);
        buildPreview.visible = false;
        scene.add(buildPreview);

        // AI Bot Character (Opponent in 1v1 Arena)
        const bot = {
          x: 0, y: 0, z: -8,
          hp: 100, shield: 100, alive: true,
          mesh: new THREE.Group(),
          shootTimer: 1.2
        };
        const botTorso = new THREE.Mesh(charGeoTorso, new THREE.MeshLambertMaterial({ color: 0x1e3a8a }));
        botTorso.position.y = 1.25;
        const botHead = new THREE.Mesh(charGeoHead, playerMatSkin);
        botHead.position.y = 1.95;
        bot.mesh.add(botTorso, botHead);
        scene.add(bot.mesh);

        // Keyboard State
        const keys = {};
        window.addEventListener('keydown', (e) => {
          keys[e.code] = true;

          // Number keys for hotbar slots 1-5
          if (e.code.startsWith('Digit')) {
            const num = parseInt(e.code.replace('Digit', ''), 10);
            if (num >= 1 && num <= 5) selectSlot(num);
          }
          if (e.code === 'KeyF') selectSlot(0); // Pickaxe
          if (e.code === 'BracketLeft') cycleSlot(-1);
          if (e.code === 'BracketRight') cycleSlot(1);

          // Building shortcuts
          if (e.code === 'KeyZ') selectBuildPiece('wall');
          if (e.code === 'KeyX') selectBuildPiece('floor');
          if (e.code === 'KeyC') selectBuildPiece('ramp');
          if (e.code === 'KeyV') selectBuildPiece('roof');
          if (e.code === 'KeyQ') toggleBuildMode();
          if (e.code === 'KeyH') cycleBuildEdit();

          // Actions
          if (e.code === 'KeyG') dropActiveSlot();
          if (e.code === 'KeyB') toggleEmoteModal();
          if (e.code === 'KeyK') resetAllBuilds();
          if (e.code === 'KeyM') toggleGameMode();
          if (e.code === 'Escape') toggleMenuModal();
        });

        window.addEventListener('keyup', (e) => {
          keys[e.code] = false;
        });

        // Mouse Look & Pointer Lock
        canvas.addEventListener('click', () => {
          if (!state.pointerLocked) {
            canvas.requestPointerLock().catch(() => {});
          } else {
            handlePrimaryAction();
          }
        });

        document.addEventListener('pointerlockchange', () => {
          state.pointerLocked = document.pointerLockElement === canvas;
        });

        window.addEventListener('mousemove', (e) => {
          if (state.pointerLocked) {
            const sens = 0.0022;
            player.yaw -= e.movementX * sens;
            player.pitch -= e.movementY * sens;
            player.pitch = Math.max(-1.1, Math.min(1.1, player.pitch));
          }
        });

        window.addEventListener('mousedown', (e) => {
          if (e.button === 2) {
            state.isADS = true;
            updateCrosshair();
          }
        });

        window.addEventListener('mouseup', (e) => {
          if (e.button === 2) {
            state.isADS = false;
            updateCrosshair();
          }
        });

        // =========================================================================
        // 6. ACTIONS: SHOOTING, BUILDING, HARVESTING, WEAPON WALL
        // =========================================================================
        function selectSlot(idx) {
          state.activeSlot = idx;
          state.buildMode = false;
          buildPreview.visible = false;
          updateHUD();
          updateCrosshair();
          sfx.playHitmarker();
        }

        function cycleSlot(dir) {
          let next = state.activeSlot + dir;
          if (next > 5) next = 0;
          if (next < 0) next = 5;
          selectSlot(next);
        }

        function toggleBuildMode() {
          state.buildMode = !state.buildMode;
          buildPreview.visible = state.buildMode;
          updateHUD();
          updateCrosshair();
          sfx.playBuild();
        }

        function selectBuildPiece(piece) {
          state.buildMode = true;
          state.activePiece = piece;
          buildPreview.visible = true;
          updateHUD();
          updateCrosshair();
          sfx.playBuild();
        }

        function cycleBuildEdit() {
          const edits = ['solid', 'door', 'window', 'arch'];
          const idx = edits.indexOf(state.buildEdit);
          state.buildEdit = edits[(idx + 1) % edits.length];
          showBanner("EDIT: " + state.buildEdit.toUpperCase());
        }

        function showBanner(text) {
          const b = document.getElementById('hud-banner');
          b.textContent = text;
          b.classList.add('show');
          clearTimeout(window._bannerTimer);
          window._bannerTimer = setTimeout(() => b.classList.remove('show'), 2500);
        }

        function showDamageNumber(dmg, x, y, isShield) {
          const container = document.getElementById('damage-container');
          const el = document.createElement('div');
          el.className = 'damage-float font-display';
          el.textContent = dmg;
          el.style.color = isShield ? '#38e4ff' : '#f87171';
          el.style.left = x + 'px';
          el.style.top = y + 'px';
          container.appendChild(el);
          setTimeout(() => el.remove(), 900);
        }

        function handlePrimaryAction() {
          if (state.buildMode) {
            placeBuilding();
          } else {
            fireWeapon();
          }
        }

        function fireWeapon() {
          const slotItem = state.slots[state.activeSlot];
          if (!slotItem) return;
          const wDef = WEAPONS[slotItem.id];
          if (!wDef) return;

          sfx.playShoot(wDef.category);

          // Raycast from camera center
          const raycaster = new THREE.Raycaster();
          raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);

          // Check click on 1v1 Arena Weapon Wall
          if (state.gameMode === 'arena_1v1' && window.arenaWallTiles) {
            const wallHits = raycaster.intersectObjects(window.arenaWallTiles);
            if (wallHits.length > 0) {
              const tile = wallHits[0].object;
              const entry = tile.userData.entry;
              equipFromWeaponWall(entry);
              return;
            }
          }

          // Check hit on Bot
          const botHits = raycaster.intersectObjects(bot.mesh.children);
          if (botHits.length > 0 && bot.alive) {
            triggerHitmarker();
            const dmg = wDef.damage || 35;
            let isShield = false;
            if (bot.shield > 0) {
              bot.shield = Math.max(0, bot.shield - dmg);
              isShield = true;
            } else {
              bot.hp = Math.max(0, bot.hp - dmg);
            }
            showDamageNumber(dmg, window.innerWidth / 2 + (Math.random() * 40 - 20), window.innerHeight / 2 - 40, isShield);

            if (bot.hp <= 0) {
              bot.alive = false;
              bot.mesh.visible = false;
              state.elims += 1;
              state.health = Math.min(100, state.health + 25);
              state.shield = Math.min(100, state.shield + 25);
              showBanner("ELIMINATED PRACTICE BOT (+SIPHON)");
              updateHUD();
              setTimeout(() => {
                bot.alive = true;
                bot.hp = 100;
                bot.shield = 100;
                bot.mesh.visible = true;
                bot.x = 0; bot.z = -8;
              }, 3000);
            }
          }

          // Flint-Knock knockback launch physics
          if (wDef.id === 'flint_knock') {
            const fwd = new THREE.Vector3();
            camera.getWorldDirection(fwd);
            player.vx = -fwd.x * 24;
            player.vy = Math.max(14, -fwd.y * 18 + 6);
            player.vz = -fwd.z * 24;
            player.grounded = false;
          }

          // Rocket jump impulse physics for RPG
          if (wDef.id === 'rocket_launcher') {
            const fwd = new THREE.Vector3();
            camera.getWorldDirection(fwd);
            if (fwd.y < -0.4) {
              player.vy = 36;
              player.vx = -fwd.x * 16;
              player.vz = -fwd.z * 16;
              player.grounded = false;
              sfx.playBounce();
            }
          }

          // Grappler pull physics
          if (wDef.id === 'grappler') {
            const groundHits = raycaster.intersectObjects(scene.children, true);
            if (groundHits.length > 0) {
              const hit = groundHits[0];
              const dx = hit.point.x - player.x;
              const dz = hit.point.z - player.z;
              const dist = Math.hypot(dx, dz);
              if (dist > 2) {
                player.vx = (dx / dist) * 28;
                player.vy = 16;
                player.vz = (dz / dist) * 28;
                player.grounded = false;
                sfx.playJump();
              }
            }
          }
        }

        function triggerHitmarker() {
          sfx.playHitmarker();
          const hm = document.getElementById('hitmarker');
          hm.classList.add('active');
          setTimeout(() => hm.classList.remove('active'), 120);
        }

        function equipFromWeaponWall(entry) {
          const wDef = WEAPONS[entry.id];
          if (!wDef) return;
          state.slots[state.activeSlot] = {
            id: entry.id,
            name: entry.label,
            ammo: 999,
            mag: wDef.magSize,
            rarity: entry.rarity
          };
          showBanner("EQUIPPED " + entry.label + "!");
          updateHUD();
          updateCrosshair();
          sfx.playHitmarker();
        }

        function dropActiveSlot() {
          if (state.activeSlot === 0) return; // cannot drop pickaxe
          state.slots[state.activeSlot] = null;
          showBanner("DROPPED ITEM");
          updateHUD();
          updateCrosshair();
        }

        function placeBuilding() {
          if (state.materials.wood < 10) {
            showBanner("NOT ENOUGH MATERIALS!");
            return;
          }
          state.materials.wood -= 10;
          sfx.playBuild();

          const fwd = new THREE.Vector3();
          camera.getWorldDirection(fwd);
          const bx = Math.round((player.x + fwd.x * 3.2) / 4) * 4;
          const bz = Math.round((player.z + fwd.z * 3.2) / 4) * 4;
          const by = Math.max(0, Math.round(player.y / 3.2) * 3.2);

          let geo = new THREE.BoxGeometry(4, 3.2, 0.25);
          if (state.activePiece === 'floor') geo = new THREE.BoxGeometry(4, 0.25, 4);
          if (state.activePiece === 'ramp') {
            geo = new THREE.BoxGeometry(4, 0.25, 4.8);
          }

          const mesh = new THREE.Mesh(geo, mats.woodPlank);
          mesh.position.set(bx, by + 1.6, bz);
          if (state.activePiece === 'ramp') {
            mesh.rotation.x = 0.55;
          }
          scene.add(mesh);
          state.structures.push(mesh);
          updateHUD();
        }

        function resetAllBuilds() {
          for (const s of state.structures) scene.remove(s);
          state.structures = [];
          showBanner("BUILDS RESET!");
          sfx.playBuild();
        }

        function toggleGameMode() {
          state.gameMode = state.gameMode === 'arena_1v1' ? 'island' : 'arena_1v1';
          player.x = 0; player.y = 0; player.z = 12;
          player.vx = 0; player.vy = 0; player.vz = 0;
          updateGameModeWorld();
          showBanner(state.gameMode === 'arena_1v1' ? "MODE: 1V1 ARENA" : "MODE: BATTLE ROYALE ISLAND");
        }

        // =========================================================================
        // 7. HUD & CROSSHAIR SYNC
        // =========================================================================
        function updateHUD() {
          document.getElementById('hud-alive').textContent = state.aliveCount;
          document.getElementById('hud-elims').textContent = state.elims;
          document.getElementById('mat-wood').textContent = 'W ' + state.materials.wood;
          document.getElementById('mat-stone').textContent = 'S ' + state.materials.stone;
          document.getElementById('mat-metal').textContent = 'M ' + state.materials.metal;

          // Vitals
          document.getElementById('bar-health').style.width = state.health + '%';
          document.getElementById('bar-shield').style.width = state.shield + '%';
          document.getElementById('txt-health').textContent = state.health + ' / 100';
          document.getElementById('txt-shield').textContent = state.shield + ' / 100';

          // Ammo
          const cur = state.slots[state.activeSlot];
          if (cur && cur.mag !== undefined) {
            document.getElementById('hud-mag').textContent = cur.mag;
            document.getElementById('hud-reserve').textContent = '/ ' + cur.ammo;
            document.getElementById('hud-ammo-wrap').style.visibility = 'visible';
          } else {
            document.getElementById('hud-ammo-wrap').style.visibility = 'hidden';
          }

          // Hotbar Slots
          for (let i = 0; i <= 5; i++) {
            const el = document.getElementById('slot-' + i);
            if (!el) continue;
            if (i === state.activeSlot && !state.buildMode) {
              el.classList.add('active');
            } else {
              el.classList.remove('active');
            }
            const itm = state.slots[i];
            const lbl = el.querySelector('.slot-label');
            const ammoEl = el.querySelector('.slot-ammo');
            if (itm) {
              lbl.textContent = itm.name;
              if (ammoEl) ammoEl.textContent = itm.mag || '';
              el.className = 'slot-item rarity-' + itm.rarity + (i === state.activeSlot && !state.buildMode ? ' active' : '');
            } else {
              lbl.textContent = '-';
              if (ammoEl) ammoEl.textContent = '';
              el.className = 'slot-item rarity-common';
            }
          }

          // Build buttons
          ['wall', 'floor', 'ramp', 'roof'].forEach(p => {
            const btn = document.getElementById('btn-' + p);
            if (state.buildMode && state.activePiece === p) btn.classList.add('active');
            else btn.classList.remove('active');
          });
        }

        function updateCrosshair() {
          const container = document.getElementById('crosshair-container');
          const svg = document.getElementById('crosshair-svg');
          let shape = 'pistol_open_top';
          let wid = 'pistol';

          if (state.buildMode) {
            shape = 'build_blueprint';
          } else {
            const cur = state.slots[state.activeSlot];
            if (cur && WEAPONS[cur.id]) {
              wid = cur.id;
              shape = WEAPONS[cur.id].crosshair;
            }
          }

          container.setAttribute('data-weapon', wid);
          container.setAttribute('data-crosshair-shape', shape);
          svg.innerHTML = renderCrosshairSVG(shape, state.isADS);
        }

        // Minimap Render
        const mCanvas = document.getElementById('minimap-canvas');
        const mCtx = mCanvas.getContext('2d');
        function drawMinimap() {
          mCtx.fillStyle = '#071226';
          mCtx.fillRect(0, 0, 256, 256);

          if (state.gameMode === 'arena_1v1') {
            mCtx.strokeStyle = 'rgba(56, 228, 255, 0.4)';
            mCtx.strokeRect(36, 36, 184, 184);
            mCtx.fillStyle = '#facc15';
            mCtx.fillRect(56, 48, 144, 14); // Weapon wall
          } else {
            mCtx.fillStyle = '#1e3a8a';
            mCtx.beginPath();
            mCtx.arc(128, 128, 90, 0, Math.PI * 2);
            mCtx.fill();
            mCtx.fillStyle = '#4d7c0f';
            mCtx.beginPath();
            mCtx.arc(128, 128, 86, 0, Math.PI * 2);
            mCtx.fill();
          }

          // Player position dot & heading
          const mx = 128 + (player.x / 40) * 80;
          const my = 128 + (player.z / 40) * 80;
          mCtx.save();
          mCtx.translate(mx, my);
          mCtx.rotate(-player.yaw);
          mCtx.fillStyle = '#38e4ff';
          mCtx.beginPath();
          mCtx.moveTo(0, -8);
          mCtx.lineTo(6, 6);
          mCtx.lineTo(-6, 6);
          mCtx.closePath();
          mCtx.fill();
          mCtx.restore();
        }

        // =========================================================================
        // 8. MODAL CONTROLS & EVENT LISTENERS
        // =========================================================================
        const modalEmotes = document.getElementById('modal-emotes');
        const modalMenu = document.getElementById('modal-menu');
        const modalLocker = document.getElementById('modal-locker');

        function toggleEmoteModal() {
          modalEmotes.classList.toggle('open');
          if (modalEmotes.classList.contains('open')) document.exitPointerLock?.();
        }
        function toggleMenuModal() {
          modalMenu.classList.toggle('open');
          if (modalMenu.classList.contains('open')) document.exitPointerLock?.();
        }

        document.getElementById('btn-close-emotes').addEventListener('click', () => modalEmotes.classList.remove('open'));
        document.getElementById('btn-resume').addEventListener('click', () => {
          modalMenu.classList.remove('open');
          canvas.requestPointerLock().catch(() => {});
        });
        document.getElementById('btn-select-1v1').addEventListener('click', () => {
          state.gameMode = 'arena_1v1';
          updateGameModeWorld();
          modalMenu.classList.remove('open');
        });
        document.getElementById('btn-select-island').addEventListener('click', () => {
          state.gameMode = 'island';
          updateGameModeWorld();
          modalMenu.classList.remove('open');
        });
        document.getElementById('btn-open-locker').addEventListener('click', () => {
          modalMenu.classList.remove('open');
          modalLocker.classList.add('open');
        });
        document.getElementById('btn-close-locker').addEventListener('click', () => {
          modalLocker.classList.remove('open');
          modalMenu.classList.add('open');
        });

        // Hotbar & Action Buttons Click
        document.getElementById('btn-drop').addEventListener('click', dropActiveSlot);
        document.getElementById('btn-emote').addEventListener('click', toggleEmoteModal);
        document.getElementById('btn-mode').addEventListener('click', toggleGameMode);
        document.getElementById('btn-reset-builds').addEventListener('click', resetAllBuilds);

        for (let i = 0; i <= 5; i++) {
          const el = document.getElementById('slot-' + i);
          if (el) el.addEventListener('click', () => selectSlot(i));
        }

        ['wall', 'floor', 'ramp', 'roof'].forEach(p => {
          const btn = document.getElementById('btn-' + p);
          if (btn) btn.addEventListener('click', () => selectBuildPiece(p));
        });

        // Emote Card Click
        document.querySelectorAll('.emote-card').forEach(card => {
          card.addEventListener('click', () => {
            const eId = card.getAttribute('data-emote');
            showBanner("DANCING " + eId.replace('_', ' ').toUpperCase() + "!");
            modalEmotes.classList.remove('open');
            sfx.playEmoteLoop();
          });
        });

        // Skin Select
        document.querySelectorAll('.skin-card').forEach(card => {
          card.addEventListener('click', () => {
            document.querySelectorAll('.skin-card').forEach(c => c.classList.remove('selected'));
            card.classList.add('selected');
            state.skin = card.getAttribute('data-skin');
            showBanner("EQUIPPED " + state.skin.toUpperCase());
          });
        });

        // Initial setup
        updateHUD();
        updateCrosshair();

        // =========================================================================
        // 9. MAIN GAME ANIMATION LOOP
        // =========================================================================
        let lastTime = performance.now();

        function animate(now) {
          requestAnimationFrame(animate);
          const dt = Math.min(0.1, (now - lastTime) / 1000);
          lastTime = now;

          // Arrow Key Camera Turn Support (matching desktop accessibility)
          if (keys['ArrowLeft']) player.yaw += 2.8 * dt;
          if (keys['ArrowRight']) player.yaw -= 2.8 * dt;
          if (keys['ArrowUp']) player.pitch = Math.max(-1.1, player.pitch - 2.0 * dt);
          if (keys['ArrowDown']) player.pitch = Math.min(1.1, player.pitch + 2.0 * dt);

          // Player Movement Input
          let moveX = 0;
          let moveZ = 0;
          if (keys['KeyW']) moveZ -= 1;
          if (keys['KeyS']) moveZ += 1;
          if (keys['KeyA']) moveX -= 1;
          if (keys['KeyD']) moveX += 1;

          const isSprinting = Boolean(keys['ShiftLeft'] || keys['ShiftRight']);
          const speed = (isSprinting ? 14.5 : 8.5) * (state.isADS ? 0.45 : 1.0);

          if (moveX !== 0 || moveZ !== 0) {
            const len = Math.hypot(moveX, moveZ);
            const nx = moveX / len;
            const nz = moveZ / len;
            const sin = Math.sin(player.yaw);
            const cos = Math.cos(player.yaw);
            player.vx = (nx * cos - nz * sin) * speed;
            player.vz = (nx * sin + nz * cos) * speed;
          } else {
            player.vx *= 0.75;
            player.vz *= 0.75;
          }

          // Jump Input
          if (keys['Space'] && player.grounded) {
            player.vy = 12.5;
            player.grounded = false;
            sfx.playJump();
          }

          // Gravity & Physics
          player.vy -= 32 * dt;
          player.x += player.vx * dt;
          player.y += player.vy * dt;
          player.z += player.vz * dt;

          // Ground collision
          const floorY = 0;
          if (player.y <= floorY) {
            player.y = floorY;
            player.vy = 0;
            player.grounded = true;
          }

          // Super bounce pads trigger in 1v1 Arena
          if (state.gameMode === 'arena_1v1') {
            for (const bx of [-12, 12]) {
              if (Math.hypot(player.x - bx, player.z - -2) < 2.0 && player.y <= 0.6) {
                player.vy = 54; // Higher than rocket jump
                player.grounded = false;
                sfx.playBounce();
                showBanner("SUPER BOUNCE!");
              }
            }
          }

          // Update Character Rig
          player.mesh.position.set(player.x, player.y, player.z);
          player.mesh.rotation.y = player.yaw + Math.PI;

          // Running leg/arm swing animation
          if (Math.hypot(player.vx, player.vz) > 0.5) {
            const swing = Math.sin(now * 0.012);
            legL.rotation.x = swing * 0.6;
            legR.rotation.x = -swing * 0.6;
            armL.rotation.x = -swing * 0.5;
            armR.rotation.x = swing * 0.5;
          } else {
            legL.rotation.x = 0;
            legR.rotation.x = 0;
            armL.rotation.x = 0;
            armR.rotation.x = 0;
          }

          // Update Third-Person Camera (Over-the-shoulder follow)
          const camDist = state.isADS ? 2.2 : 3.8;
          const camHeight = state.isADS ? 1.7 : 1.9;
          const shoulderOffset = 0.55;

          const fwdX = -Math.sin(player.yaw);
          const fwdZ = -Math.cos(player.yaw);
          const sideX = Math.cos(player.yaw);
          const sideZ = -Math.sin(player.yaw);

          camera.position.x = player.x - fwdX * camDist + sideX * shoulderOffset;
          camera.position.y = player.y + camHeight - Math.sin(player.pitch) * camDist * 0.4;
          camera.position.z = player.z - fwdZ * camDist + sideZ * shoulderOffset;

          const lookTarget = new THREE.Vector3(
            player.x + fwdX * 20 + sideX * shoulderOffset,
            player.y + camHeight + Math.sin(player.pitch) * 20,
            player.z + fwdZ * 20 + sideZ * shoulderOffset
          );
          camera.lookAt(lookTarget);

          // Update Building Hologram Preview
          if (state.buildMode) {
            const bx = Math.round((player.x + fwdX * 3.2) / 4) * 4;
            const bz = Math.round((player.z + fwdZ * 3.2) / 4) * 4;
            const by = Math.max(0, Math.round(player.y / 3.2) * 3.2);
            buildPreview.position.set(bx, by + 1.6, bz);
            buildPreview.visible = true;
          }

          // AI Bot simple tracking & practice behavior
          if (bot.alive && state.gameMode === 'arena_1v1') {
            bot.mesh.position.set(bot.x, bot.y, bot.z);
            bot.mesh.lookAt(player.x, bot.y + 1.25, player.z);
          }

          // Minimap update every few frames
          drawMinimap();

          // Render 3D Scene
          renderer.render(scene, camera);
        }

        requestAnimationFrame(animate);

        // Window Resize Handling
        window.addEventListener('resize', () => {
          camera.aspect = window.innerWidth / window.innerHeight;
          camera.updateProjectionMatrix();
          renderer.setSize(window.innerWidth, window.innerHeight);
        });

      })();
    </script>
  </body>
</html>
`;

fs.writeFileSync(outputFile, html, 'utf-8');
console.log('Successfully wrote standalone index.html (' + html.length + ' bytes)');
