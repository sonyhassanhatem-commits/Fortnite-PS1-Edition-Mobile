import { useEffect, useRef } from 'react';
import { HUDState, ISLAND_HALF_SIZE } from '../game/types';

interface MinimapCanvasProps {
  baseCanvas: HTMLCanvasElement | null;
  hud: HUDState;
}

export function MinimapCanvas({ baseCanvas, hud }: MinimapCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 112;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#25609e';
    ctx.fillRect(0, 0, size, size);

    if (baseCanvas) {
      ctx.drawImage(baseCanvas, 0, 0, size, size);
    }

    const toMini = (wx: number, wz: number) => ({
      x: ((wx / ISLAND_HALF_SIZE + 1) * 0.5) * size,
      y: ((wz / ISLAND_HALF_SIZE + 1) * 0.5) * size,
    });

    // Storm tint outside current storm circle (hidden in Sandbox mode)
    if (hud.gameMode !== 'sandbox') {
      const stormCenter = toMini(hud.stormX, hud.stormZ);
      const stormRad = (hud.stormRadius / (ISLAND_HALF_SIZE * 2)) * size;

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, size, size);
      ctx.arc(stormCenter.x, stormCenter.y, Math.max(2, stormRad), 0, Math.PI * 2, true);
      ctx.fillStyle = 'rgba(110, 45, 210, 0.42)';
      ctx.fill();
      ctx.restore();

      // Current storm border (purple)
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(stormCenter.x, stormCenter.y, Math.max(2, stormRad), 0, Math.PI * 2);
      ctx.stroke();

      // Next safe zone circle (white, matching Screenshots 1, 2, 4, 5, 6!)
      const safeCenter = toMini(hud.stormTargetX, hud.stormTargetZ);
      const safeRad = (hud.stormTargetRadius / (ISLAND_HALF_SIZE * 2)) * size;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(safeCenter.x, safeCenter.y, Math.max(2, safeRad), 0, Math.PI * 2);
      ctx.stroke();
    }

    // Supply drop markers (blue/yellow squares)
    for (const drop of hud.supplyDrops) {
      const dp = toMini(drop.x, drop.z);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(dp.x - 2, dp.y - 2, 5, 5);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1;
      ctx.strokeRect(dp.x - 2, dp.y - 2, 5, 5);
    }

    // Loot Llama markers (magenta diamonds)
    for (const llama of hud.llamas) {
      const lp = toMini(llama.x, llama.z);
      ctx.fillStyle = '#f472b6';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(lp.x, lp.y - 3);
      ctx.lineTo(lp.x + 3, lp.y);
      ctx.lineTo(lp.x, lp.y + 3);
      ctx.lineTo(lp.x - 3, lp.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Smarter dashed storm path line from player to nearest point inside next safe zone
    const pl = toMini(hud.playerX, hud.playerZ);
    if (hud.stormGuide?.active) {
      const gp = toMini(hud.stormGuide.targetX, hud.stormGuide.targetZ);
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(pl.x, pl.y);
      ctx.lineTo(gp.x, gp.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#38e4ff';
      ctx.beginPath();
      ctx.arc(gp.x, gp.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Reboot Van markers (bright cyan/blue R badge)
    if (hud.rebootVans) {
      for (const rv of hud.rebootVans) {
        const vp = toMini(rv.x, rv.z);
        ctx.fillStyle = '#0284c7';
        ctx.fillRect(vp.x - 3, vp.y - 3, 6, 6);
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1;
        ctx.strokeRect(vp.x - 3, vp.y - 3, 6, 6);
      }
    }

    // Locked Mythic Vault marker (golden vault square with keyhole dot)
    if (hud.vaultPos) {
      const vp = toMini(hud.vaultPos.x, hud.vaultPos.z);
      ctx.fillStyle = hud.vaultPos.opened ? '#64748b' : '#facc15';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2;
      ctx.fillRect(vp.x - 3.5, vp.y - 3.5, 7, 7);
      ctx.strokeRect(vp.x - 3.5, vp.y - 3.5, 7, 7);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(vp.x - 1, vp.y - 1, 2, 2);
    }

    // Mythic Boss marker (crimson-gold diamond)
    if (hud.bossInfo?.alive) {
      const bp = toMini(hud.bossInfo.x, hud.bossInfo.z);
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(bp.x, bp.y - 4);
      ctx.lineTo(bp.x + 4, bp.y);
      ctx.lineTo(bp.x, bp.y + 4);
      ctx.lineTo(bp.x - 4, bp.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Partner Reboot Card markers
    for (const card of [hud.p1RebootCard, hud.p2RebootCard]) {
      if (!card?.active) continue;
      const cp = toMini(card.x, card.z);
      ctx.fillStyle = '#22c55e';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1;
      ctx.fillRect(cp.x - 2.5, cp.y - 3, 5, 6);
      ctx.strokeRect(cp.x - 2.5, cp.y - 3, 5, 6);
    }

    // Player directional white arrow
    const angleRad = (hud.yawDeg * Math.PI) / 180;
    ctx.save();
    ctx.translate(pl.x, pl.y);
    ctx.rotate(angleRad);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(4, 4);
    ctx.lineTo(0, 2);
    ctx.lineTo(-4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [
    baseCanvas,
    hud.playerX,
    hud.playerZ,
    hud.yawDeg,
    hud.stormX,
    hud.stormZ,
    hud.stormRadius,
    hud.stormTargetX,
    hud.stormTargetZ,
    hud.stormTargetRadius,
    hud.supplyDrops,
    hud.llamas,
    hud.stormGuide,
    hud.rebootVans,
    hud.p1RebootCard,
    hud.p2RebootCard,
    hud.vaultPos,
    hud.bossInfo,
  ]);

  return (
    <div className="relative inline-block">
      <canvas
        ref={canvasRef}
        width={112}
        height={112}
        className="w-16 h-16 sm:w-20 sm:h-20 md:w-24 md:h-24 border-2 border-white/75 ps1-pixelated bg-[#25609e] shadow-md block"
        aria-label="Island Minimap"
      />
      {hud.stormGuide?.active && (
        <div
          data-testid="storm-guide-dist"
          className="absolute bottom-0.5 right-0.5 bg-black/75 border border-white/40 px-1 py-[1px] text-[8px] font-black text-[#38e4ff] tabular-nums leading-none"
        >
          {hud.stormGuide.distanceM}m
        </div>
      )}
    </div>
  );
}
