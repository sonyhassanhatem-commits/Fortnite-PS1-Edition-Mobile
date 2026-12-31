import { getCrosshairShape } from '../game/rules';
import { WeaponId } from '../game/types';

interface CrosshairProps {
  weaponId: WeaponId | null;
  buildMode: boolean;
  hasConsumable: boolean;
  isAiming: boolean;
  hitmarkerTimer: number;
  hitmarkerHeadshot: boolean;
  hitmarkerShieldBreak?: boolean;
  hitmarkerElim?: boolean;
  tint?: string;
  testId?: string;
}

export function Crosshair({
  weaponId,
  buildMode,
  hasConsumable,
  isAiming,
  hitmarkerTimer,
  hitmarkerHeadshot,
  hitmarkerShieldBreak,
  hitmarkerElim,
  tint = '#ffffff',
  testId,
}: CrosshairProps) {
  const shape = getCrosshairShape(weaponId, buildMode, hasConsumable);
  const scaleClass = isAiming ? 'scale-90' : 'scale-100';

  const renderReticle = () => {
    switch (shape) {
      case 'pickaxe_diamond':
        return (
          <svg viewBox="0 0 36 36" className="w-9 h-9 overflow-visible drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            <polygon points="18,11 25,18 18,25 11,18" fill="none" stroke={tint} strokeWidth="1.8" />
            <circle cx="18" cy="18" r="1.5" fill={tint} />
          </svg>
        );
      case 'ar_classic':
        return (
          <svg viewBox="0 0 36 36" className="w-9 h-9 overflow-visible drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            <circle cx="18" cy="18" r="1.6" fill={tint} />
            <line x1="18" y1="6" x2="18" y2="12" stroke={tint} strokeWidth="2" strokeLinecap="square" />
            <line x1="18" y1="24" x2="18" y2="30" stroke={tint} strokeWidth="2" strokeLinecap="square" />
            <line x1="6" y1="18" x2="12" y2="18" stroke={tint} strokeWidth="2" strokeLinecap="square" />
            <line x1="24" y1="18" x2="30" y2="18" stroke={tint} strokeWidth="2" strokeLinecap="square" />
          </svg>
        );
      case 'burst_chevron':
        return (
          <svg viewBox="0 0 36 36" className="w-9 h-9 overflow-visible drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            <circle cx="18" cy="18" r="1.5" fill={tint} />
            <polyline points="12,13 18,8 24,13" fill="none" stroke={tint} strokeWidth="1.9" />
            <polyline points="12,23 18,28 24,23" fill="none" stroke={tint} strokeWidth="1.9" />
            <line x1="7" y1="18" x2="11" y2="18" stroke={tint} strokeWidth="1.8" />
            <line x1="25" y1="18" x2="29" y2="18" stroke={tint} strokeWidth="1.8" />
          </svg>
        );
      case 'thermal_optic':
        return (
          <svg viewBox="0 0 36 36" className="w-9 h-9 overflow-visible drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            <polygon points="18,9 26,18 18,27 10,18" fill="none" stroke="#38e4ff" strokeWidth="1.6" />
            <circle cx="18" cy="18" r="1.7" fill="#fb923c" />
            <line x1="5" y1="18" x2="11" y2="18" stroke={tint} strokeWidth="1.8" />
            <line x1="25" y1="18" x2="31" y2="18" stroke={tint} strokeWidth="1.8" />
            <line x1="18" y1="4" x2="18" y2="9" stroke={tint} strokeWidth="1.8" />
            <line x1="18" y1="27" x2="18" y2="32" stroke={tint} strokeWidth="1.8" />
          </svg>
        );
      case 'shotgun_square_pump':
        return (
          <svg viewBox="0 0 36 36" className="w-9 h-9 overflow-visible drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            <rect x="10" y="10" width="16" height="16" fill="none" stroke={tint} strokeWidth="2" />
            <line x1="18" y1="6" x2="18" y2="10" stroke={tint} strokeWidth="2" />
            <line x1="18" y1="26" x2="18" y2="30" stroke={tint} strokeWidth="2" />
            <line x1="6" y1="18" x2="10" y2="18" stroke={tint} strokeWidth="2" />
            <line x1="26" y1="18" x2="30" y2="18" stroke={tint} strokeWidth="2" />
            <circle cx="18" cy="18" r="1.5" fill={tint} />
          </svg>
        );
      case 'shotgun_square_tac':
        return (
          <svg viewBox="0 0 36 36" className="w-9 h-9 overflow-visible drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            <path d="M9 14 V9 H14 M22 9 H27 V14 M27 22 V27 H22 M14 27 H9 V22" fill="none" stroke={tint} strokeWidth="2.1" />
            <rect x="14.5" y="14.5" width="7" height="7" fill="none" stroke={tint} strokeWidth="1.3" opacity="0.85" />
            <circle cx="18" cy="18" r="1.4" fill={tint} />
          </svg>
        );
      case 'shotgun_square_heavy':
        return (
          <svg viewBox="0 0 36 36" className="w-9 h-9 overflow-visible drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            <rect x="11.5" y="11.5" width="13" height="13" fill="none" stroke={tint} strokeWidth="2.1" />
            <rect x="15.5" y="15.5" width="5" height="5" fill="none" stroke="#facc15" strokeWidth="1.3" />
            <circle cx="18" cy="18" r="1.5" fill={tint} />
          </svg>
        );
      case 'shotgun_square_double':
        return (
          <svg viewBox="0 0 36 36" className="w-9 h-9 overflow-visible drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            <rect x="6.5" y="6.5" width="23" height="23" fill="none" stroke={tint} strokeWidth="2" />
            <circle cx="14.5" cy="18" r="1.6" fill={tint} />
            <circle cx="21.5" cy="18" r="1.6" fill={tint} />
          </svg>
        );
      case 'smg_compact':
        return (
          <svg viewBox="0 0 36 36" className="w-9 h-9 overflow-visible drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            <circle cx="18" cy="18" r="7" fill="none" stroke={tint} strokeWidth="1.4" strokeDasharray="3.5 3.5" />
            <circle cx="18" cy="18" r="1.4" fill={tint} />
            <line x1="18" y1="7" x2="18" y2="10.5" stroke={tint} strokeWidth="1.8" />
            <line x1="18" y1="25.5" x2="18" y2="29" stroke={tint} strokeWidth="1.8" />
            <line x1="7" y1="18" x2="10.5" y2="18" stroke={tint} strokeWidth="1.8" />
            <line x1="25.5" y1="18" x2="29" y2="18" stroke={tint} strokeWidth="1.8" />
          </svg>
        );
      case 'smg_stealth':
        return (
          <svg viewBox="0 0 36 36" className="w-9 h-9 overflow-visible drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            <circle cx="18" cy="18" r="5" fill="none" stroke="#93c5fd" strokeWidth="1.4" />
            <circle cx="18" cy="18" r="1.4" fill={tint} />
            <line x1="8" y1="18" x2="12" y2="18" stroke={tint} strokeWidth="1.6" />
            <line x1="24" y1="18" x2="28" y2="18" stroke={tint} strokeWidth="1.6" />
          </svg>
        );
      case 'minigun_gatling':
        return (
          <svg viewBox="0 0 36 36" className="w-9 h-9 overflow-visible drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            <circle cx="18" cy="18" r="11" fill="none" stroke={tint} strokeWidth="1.5" strokeDasharray="5 4" />
            <circle cx="18" cy="10" r="1.4" fill="#facc15" />
            <circle cx="25" cy="14" r="1.4" fill={tint} />
            <circle cx="25" cy="22" r="1.4" fill={tint} />
            <circle cx="18" cy="26" r="1.4" fill={tint} />
            <circle cx="11" cy="22" r="1.4" fill={tint} />
            <circle cx="11" cy="14" r="1.4" fill={tint} />
            <circle cx="18" cy="18" r="1.6" fill={tint} />
          </svg>
        );
      case 'drum_gun_brackets':
        return (
          <svg viewBox="0 0 36 36" className="w-9 h-9 overflow-visible drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            <path d="M12 10 A10 10 0 0 0 12 26" fill="none" stroke={tint} strokeWidth="2.1" />
            <path d="M24 10 A10 10 0 0 1 24 26" fill="none" stroke={tint} strokeWidth="2.1" />
            <circle cx="18" cy="18" r="1.6" fill={tint} />
            <line x1="18" y1="6" x2="18" y2="11" stroke={tint} strokeWidth="1.7" />
            <line x1="18" y1="25" x2="18" y2="30" stroke={tint} strokeWidth="1.7" />
          </svg>
        );
      case 'pistol_open_top':
        return (
          <svg viewBox="0 0 36 36" className="w-9 h-9 overflow-visible drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            <circle cx="18" cy="18" r="1.5" fill={tint} />
            <line x1="8" y1="18" x2="13" y2="18" stroke={tint} strokeWidth="1.9" />
            <line x1="23" y1="18" x2="28" y2="18" stroke={tint} strokeWidth="1.9" />
            <line x1="18" y1="23" x2="18" y2="28" stroke={tint} strokeWidth="1.9" />
          </svg>
        );
      case 'revolver_wheel':
        return (
          <svg viewBox="0 0 36 36" className="w-9 h-9 overflow-visible drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            <circle cx="18" cy="18" r="8.5" fill="none" stroke={tint} strokeWidth="1.5" />
            <circle cx="18" cy="18" r="1.7" fill={tint} />
            <line x1="18" y1="6" x2="18" y2="11.5" stroke={tint} strokeWidth="2" />
            <line x1="18" y1="24.5" x2="18" y2="30" stroke={tint} strokeWidth="2" />
            <line x1="6" y1="18" x2="11.5" y2="18" stroke={tint} strokeWidth="2" />
            <line x1="24.5" y1="18" x2="30" y2="18" stroke={tint} strokeWidth="2" />
          </svg>
        );
      case 'flint_knock_compass':
        return (
          <svg viewBox="0 0 36 36" className="w-9 h-9 overflow-visible drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            <circle cx="18" cy="18" r="1.6" fill="#fde047" />
            <line x1="9" y1="9" x2="13.5" y2="13.5" stroke={tint} strokeWidth="2" />
            <line x1="27" y1="9" x2="22.5" y2="13.5" stroke={tint} strokeWidth="2" />
            <line x1="9" y1="27" x2="13.5" y2="22.5" stroke={tint} strokeWidth="2" />
            <line x1="27" y1="27" x2="22.5" y2="22.5" stroke={tint} strokeWidth="2" />
            <line x1="18" y1="23" x2="18" y2="30" stroke="#fde047" strokeWidth="1.8" />
          </svg>
        );
      case 'hunting_iron':
        return (
          <svg viewBox="0 0 36 36" className="w-9 h-9 overflow-visible drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            <line x1="7" y1="18" x2="14" y2="18" stroke={tint} strokeWidth="2" />
            <line x1="22" y1="18" x2="29" y2="18" stroke={tint} strokeWidth="2" />
            <line x1="18" y1="18" x2="18" y2="27" stroke={tint} strokeWidth="2" />
            <polyline points="14,14 18,10 22,14" fill="none" stroke="#facc15" strokeWidth="1.8" />
            <circle cx="18" cy="18" r="1.4" fill="#ef4444" />
          </svg>
        );
      case 'bolt_sniper_mil':
        return (
          <svg viewBox="0 0 36 36" className="w-9 h-9 overflow-visible drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            <line x1="4" y1="18" x2="13" y2="18" stroke={tint} strokeWidth="1.6" />
            <line x1="23" y1="18" x2="32" y2="18" stroke={tint} strokeWidth="1.6" />
            <line x1="18" y1="4" x2="18" y2="13" stroke={tint} strokeWidth="1.6" />
            <line x1="18" y1="23" x2="18" y2="32" stroke={tint} strokeWidth="1.6" />
            <circle cx="18" cy="25.5" r="1" fill={tint} />
            <circle cx="18" cy="29.5" r="1" fill={tint} />
            <circle cx="18" cy="18" r="1.5" fill="#ef4444" />
          </svg>
        );
      case 'heavy_sniper_heavy_mil':
        return (
          <svg viewBox="0 0 36 36" className="w-9 h-9 overflow-visible drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            <line x1="3" y1="18" x2="12" y2="18" stroke={tint} strokeWidth="2.4" />
            <line x1="24" y1="18" x2="33" y2="18" stroke={tint} strokeWidth="2.4" />
            <line x1="18" y1="3" x2="18" y2="12" stroke={tint} strokeWidth="2.4" />
            <line x1="18" y1="24" x2="18" y2="33" stroke={tint} strokeWidth="2.4" />
            <line x1="15" y1="26" x2="21" y2="26" stroke="#facc15" strokeWidth="1.5" />
            <line x1="16" y1="30" x2="20" y2="30" stroke="#facc15" strokeWidth="1.5" />
            <circle cx="18" cy="18" r="1.7" fill="#ef4444" />
          </svg>
        );
      case 'rpg_blast_ladder':
        return (
          <svg viewBox="0 0 36 36" className="w-9 h-9 overflow-visible drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            <circle cx="18" cy="18" r="10.5" fill="none" stroke="#fb923c" strokeWidth="1.7" strokeDasharray="4 3" />
            <line x1="12" y1="18" x2="24" y2="18" stroke={tint} strokeWidth="1.6" />
            <line x1="18" y1="12" x2="18" y2="29" stroke={tint} strokeWidth="1.6" />
            <line x1="14" y1="24" x2="22" y2="24" stroke="#fb923c" strokeWidth="1.5" />
            <line x1="15.5" y1="28" x2="20.5" y2="28" stroke="#fb923c" strokeWidth="1.5" />
            <circle cx="18" cy="18" r="1.8" fill="#fb923c" />
          </svg>
        );
      case 'grenade_arc_ladder':
        return (
          <svg viewBox="0 0 36 36" className="w-9 h-9 overflow-visible drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            <path d="M9 14 A11 11 0 0 1 27 14" fill="none" stroke={tint} strokeWidth="1.9" />
            <line x1="13" y1="22" x2="23" y2="22" stroke="#4ade80" strokeWidth="1.8" />
            <line x1="15" y1="26" x2="21" y2="26" stroke="#4ade80" strokeWidth="1.8" />
            <line x1="16.5" y1="30" x2="19.5" y2="30" stroke="#4ade80" strokeWidth="1.8" />
            <circle cx="18" cy="18" r="1.6" fill={tint} />
          </svg>
        );
      case 'boogie_disco':
        return (
          <svg viewBox="0 0 36 36" className="w-9 h-9 overflow-visible drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            <circle cx="18" cy="18" r="9.5" fill="none" stroke="#c084fc" strokeWidth="1.7" />
            <line x1="18" y1="5" x2="18" y2="10" stroke="#38e4ff" strokeWidth="2" />
            <line x1="18" y1="26" x2="18" y2="31" stroke="#38e4ff" strokeWidth="2" />
            <line x1="5" y1="18" x2="10" y2="18" stroke="#facc15" strokeWidth="2" />
            <line x1="26" y1="18" x2="31" y2="18" stroke="#facc15" strokeWidth="2" />
            <polygon points="18,14 22,18 18,22 14,18" fill="#f472b6" />
          </svg>
        );
      case 'shockwave_ring':
        return (
          <svg viewBox="0 0 36 36" className="w-9 h-9 overflow-visible drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            <circle cx="18" cy="18" r="10.5" fill="none" stroke="#38e4ff" strokeWidth="1.8" strokeDasharray="5 3" />
            <circle cx="18" cy="18" r="6" fill="none" stroke="#e0f2fe" strokeWidth="1.5" />
            <circle cx="18" cy="18" r="1.8" fill="#38e4ff" />
            <line x1="18" y1="3" x2="18" y2="7" stroke="#e0f2fe" strokeWidth="1.8" />
            <line x1="18" y1="29" x2="18" y2="33" stroke="#e0f2fe" strokeWidth="1.8" />
            <line x1="3" y1="18" x2="7" y2="18" stroke="#e0f2fe" strokeWidth="1.8" />
            <line x1="29" y1="18" x2="33" y2="18" stroke="#e0f2fe" strokeWidth="1.8" />
          </svg>
        );
      case 'grappler_circle_x':
        return (
          <svg viewBox="0 0 36 36" className="w-9 h-9 overflow-visible drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            <circle cx="18" cy="18" r="10.5" fill="none" stroke={tint} strokeWidth="2.1" />
            <line x1="11.5" y1="11.5" x2="24.5" y2="24.5" stroke="#38e4ff" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="24.5" y1="11.5" x2="11.5" y2="24.5" stroke="#38e4ff" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="18" cy="18" r="2" fill={tint} />
          </svg>
        );
      case 'hammer_crest':
        return (
          <svg viewBox="0 0 36 36" className="w-9 h-9 overflow-visible drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
            <circle cx="18" cy="18" r="11.5" fill="none" stroke="#c084fc" strokeWidth="2" strokeDasharray="6 3" />
            <rect x="11" y="10" width="14" height="6" rx="1" fill="none" stroke="#00e5ff" strokeWidth="2" />
            <line x1="18" y1="16" x2="18" y2="27" stroke="#fde047" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="18" cy="18" r="2" fill="#fde047" />
          </svg>
        );
      case 'blade_diamond':
        return (
          <svg viewBox="0 0 36 36" className="w-9 h-9 overflow-visible drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
            <polygon points="18,4 28,18 18,32 8,18" fill="none" stroke="#7dd3fc" strokeWidth="2.1" />
            <line x1="18" y1="8" x2="18" y2="28" stroke="#fde047" strokeWidth="1.6" />
            <circle cx="18" cy="18" r="2.2" fill="#e0f2fe" />
          </svg>
        );
      case 'exotic_sniper':
        return (
          <svg viewBox="0 0 36 36" className="w-9 h-9 overflow-visible drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
            <circle cx="18" cy="18" r="11" fill="none" stroke="#00e5ff" strokeWidth="1.8" />
            <line x1="4" y1="18" x2="13" y2="18" stroke="#00e5ff" strokeWidth="1.8" />
            <line x1="23" y1="18" x2="32" y2="18" stroke="#00e5ff" strokeWidth="1.8" />
            <line x1="18" y1="4" x2="18" y2="13" stroke="#00e5ff" strokeWidth="1.8" />
            <line x1="18" y1="23" x2="18" y2="32" stroke="#00e5ff" strokeWidth="1.8" />
            <circle cx="18" cy="18" r="2.5" fill="#f97316" />
          </svg>
        );
      case 'chug_cross':
        return (
          <svg viewBox="0 0 36 36" className="w-9 h-9 overflow-visible drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
            <circle cx="18" cy="18" r="10" fill="none" stroke="#00e5ff" strokeWidth="2" />
            <line x1="18" y1="12" x2="18" y2="24" stroke="#4ade80" strokeWidth="3.2" strokeLinecap="round" />
            <line x1="12" y1="18" x2="24" y2="18" stroke="#4ade80" strokeWidth="3.2" strokeLinecap="round" />
          </svg>
        );
      case 'icy_grapple_x':
        return (
          <svg viewBox="0 0 36 36" className="w-9 h-9 overflow-visible drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
            <circle cx="18" cy="18" r="11" fill="none" stroke="#bae6fd" strokeWidth="2.1" />
            <line x1="11" y1="11" x2="25" y2="25" stroke="#00e5ff" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="25" y1="11" x2="11" y2="25" stroke="#00e5ff" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="18" cy="18" r="2.2" fill="#e0f2fe" />
          </svg>
        );
      case 'build_blueprint':
        return (
          <svg viewBox="0 0 36 36" className="w-9 h-9 overflow-visible drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            <rect x="8" y="8" width="20" height="20" fill="none" stroke="#38bdf8" strokeWidth="1.7" strokeDasharray="4 2" />
            <line x1="14" y1="18" x2="22" y2="18" stroke="#e0f2fe" strokeWidth="1.8" />
            <line x1="18" y1="14" x2="18" y2="22" stroke="#e0f2fe" strokeWidth="1.8" />
          </svg>
        );
      case 'consumable_ring':
        return (
          <svg viewBox="0 0 36 36" className="w-9 h-9 overflow-visible drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            <circle cx="18" cy="18" r="7.5" fill="none" stroke="#4ade80" strokeWidth="1.8" />
            <line x1="15" y1="18" x2="21" y2="18" stroke={tint} strokeWidth="1.8" />
            <line x1="18" y1="15" x2="18" y2="21" stroke={tint} strokeWidth="1.8" />
          </svg>
        );
    }
  };

  return (
    <div
      data-testid={testId}
      data-weapon={weaponId ?? 'none'}
      data-crosshair-shape={shape}
      className={`relative w-9 h-9 flex items-center justify-center transition-transform duration-100 ${scaleClass}`}
    >
      {renderReticle()}

      {hitmarkerTimer > 0 && (
        <svg
          viewBox="0 0 24 24"
          className={`fn-hitmarker-pop absolute top-1/2 left-1/2 ${
            hitmarkerElim ? 'w-11 h-11' : 'w-8 h-8'
          }`}
        >
          <line
            x1="4"
            y1="4"
            x2={hitmarkerElim ? '10' : '9'}
            y2={hitmarkerElim ? '10' : '9'}
            stroke={hitmarkerElim ? '#dc2626' : hitmarkerHeadshot ? '#facc15' : hitmarkerShieldBreak ? '#38e4ff' : '#ef4444'}
            strokeWidth={hitmarkerElim ? '3.4' : '2.6'}
          />
          <line
            x1="20"
            y1="4"
            x2={hitmarkerElim ? '14' : '15'}
            y2={hitmarkerElim ? '10' : '9'}
            stroke={hitmarkerElim ? '#dc2626' : hitmarkerHeadshot ? '#facc15' : hitmarkerShieldBreak ? '#38e4ff' : '#ef4444'}
            strokeWidth={hitmarkerElim ? '3.4' : '2.6'}
          />
          <line
            x1="4"
            y1="20"
            x2={hitmarkerElim ? '10' : '9'}
            y2={hitmarkerElim ? '14' : '15'}
            stroke={hitmarkerElim ? '#dc2626' : hitmarkerHeadshot ? '#facc15' : hitmarkerShieldBreak ? '#38e4ff' : '#ef4444'}
            strokeWidth={hitmarkerElim ? '3.4' : '2.6'}
          />
          <line
            x1="20"
            y1="20"
            x2={hitmarkerElim ? '14' : '15'}
            y2={hitmarkerElim ? '14' : '15'}
            stroke={hitmarkerElim ? '#dc2626' : hitmarkerHeadshot ? '#facc15' : hitmarkerShieldBreak ? '#38e4ff' : '#ef4444'}
            strokeWidth={hitmarkerElim ? '3.4' : '2.6'}
          />
        </svg>
      )}
    </div>
  );
}
