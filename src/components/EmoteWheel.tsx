import { useState } from 'react';
import { EMOTES, EmoteId } from '../game/types';

interface EmoteWheelProps {
  activeEmote: EmoteId | null;
  onSelectEmote: (id: EmoteId) => void;
  onStopEmote: () => void;
  onClose: () => void;
}

function EmoteIcon({ id }: { id: EmoteId }) {
  if (id === 'default_dance') {
    return (
      <svg viewBox="0 0 24 24" className="w-6 h-6" aria-hidden="true">
        <circle cx="12" cy="4.5" r="2.2" fill="currentColor" />
        <path d="M9 9.5l3-1.2 3 1.2 3.2-2.2 1.2 1.6-3.7 2.8L14 14l2.8 5.2-2 .9-2.8-4.7-2.6 4.7-2-.9L10.1 14l-1.8-2.3-3.6-1.8.9-1.8L9 9.5z" fill="currentColor" />
      </svg>
    );
  }
  if (id === 'floss') {
    return (
      <svg viewBox="0 0 24 24" className="w-6 h-6" aria-hidden="true">
        <circle cx="12" cy="4.5" r="2.2" fill="currentColor" />
        <path d="M6 12h12l-1 2.2H7L6 12z" fill="currentColor" />
        <path d="M10 8h4v4h-4zM9 14h2.5v6.5H9zm3.5 0H15v6.5h-2.5z" fill="currentColor" />
      </svg>
    );
  }
  if (id === 'wave') {
    return (
      <svg viewBox="0 0 24 24" className="w-6 h-6" aria-hidden="true">
        <path d="M7.5 13V6.5a1.5 1.5 0 013 0V11h1V4.5a1.5 1.5 0 013 0V11h1V6a1.5 1.5 0 013 0v8.5c0 3.3-2.4 5.5-5.5 5.5S7.5 17.8 7.5 14.5V13z" fill="currentColor" />
        <path d="M4.5 7.5c-.8 1.2-.8 2.8 0 4M19.5 6.5c.9 1.3.9 3 0 4.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" fill="none" />
      </svg>
    );
  }
  if (id === 'orange_justice') {
    return (
      <svg viewBox="0 0 24 24" className="w-6 h-6" aria-hidden="true">
        <circle cx="12" cy="4.5" r="2.2" fill="currentColor" />
        <path d="M4 9.5l5.5 2L12 8.2l2.5 3.3 5.5-2 .6 2.1-5.4 2.2-1.2 1.8 4.2 4.1-1.6 1.5L12 16.9l-4.6 4.3-1.6-1.5 4.2-4.1-1.2-1.8-5.4-2.2L4 9.5z" fill="currentColor" />
      </svg>
    );
  }
  if (id === 'dab') {
    return (
      <svg viewBox="0 0 24 24" className="w-6 h-6" aria-hidden="true">
        <path d="M4.5 6.2L14 11l-1 2.2L3.5 8.4l1-2.2z" fill="currentColor" />
        <circle cx="13.5" cy="8.5" r="2.2" fill="currentColor" />
        <path d="M10.5 12l5.5-1.5 4.5 3.5-1.6 1.6-3.3-2.6-1.5 1.8L16.5 21h-2.3l-2-4.8-2.4 4.8H7.5l2.8-6.4L10.5 12z" fill="currentColor" />
      </svg>
    );
  }
  if (id === 'robot') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
        <rect x="8.5" y="3" width="7" height="5" fill="currentColor" />
        <rect x="10" y="4.8" width="1.4" height="1.4" fill="#0b1f44" />
        <rect x="12.6" y="4.8" width="1.4" height="1.4" fill="#0b1f44" />
        <path d="M5 10h14v2H16v4h-1.8v5h-1.8v-4h-.8v4H9.8v-5H8v-4H5v-2z" fill="currentColor" />
      </svg>
    );
  }
  if (id === 'take_the_l') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
        <path d="M7 4h4v12h7v4H7V4z" fill="currentColor" />
      </svg>
    );
  }
  if (id === 'hype') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
        <path d="M13.5 2L5 13h6l-1.5 9L19 10.5h-6L13.5 2z" fill="currentColor" />
      </svg>
    );
  }
  if (id === 'best_mates') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
        <circle cx="8" cy="5.5" r="2" fill="currentColor" />
        <circle cx="16" cy="5.5" r="2" fill="currentColor" />
        <path d="M4.5 11l3.5-2 3.5 2v2H9.5v7h-3v-7H4.5v-2zm8 0l3.5-2 3.5 2v2h-2v7h-3v-7h-2v-2z" fill="currentColor" />
      </svg>
    );
  }
  if (id === 'griddy') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
        <circle cx="8.5" cy="9" r="3" fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx="15.5" cy="9" r="3" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M5 17.5l3.5-3.5 3.5 2.5 3.5-2.5 3.5 3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (id === 'billy_bounce') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
        <circle cx="12" cy="5" r="2.2" fill="currentColor" />
        <path d="M6 12c2-2.5 4-2.5 6 0s4 2.5 6 0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <path d="M9.5 14.5L7.5 20m7-5.5l2 5.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'laugh_it_up') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
        <circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" strokeWidth="1.9" />
        <path d="M8.5 9.5l1.8 1-1.8 1m7-2l-1.8 1 1.8 1" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M8.5 14.2c1 2.4 6 2.4 7 0z" fill="currentColor" />
      </svg>
    );
  }
  if (id === 'boogie_down') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
        <circle cx="12" cy="4.5" r="2.1" fill="currentColor" />
        <path d="M6 8.5l6 2 6-2-1 2.2-3.5-.7V15l3 5.5-2 .8-2.5-4.3-2.5 4.3-2-.8 3-5.5v-5L7 10.7 6 8.5z" fill="currentColor" />
        <path d="M4 4l1 2 2 1-2 1-1 2-1-2-2-1 2-1 1-2zm16 1l.8 1.5 1.5.8-1.5.8L20 9.5l-.8-1.4-1.5-.8 1.5-.8.8-1.5z" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
      <circle cx="11" cy="5" r="2.2" fill="currentColor" />
      <path d="M8.5 9.5h5.5l4-3.5 1.3 1.5-4.3 4.5V21h-2.5v-5.5h-1V21H9V9.5z" fill="currentColor" />
    </svg>
  );
}

const EMOTE_HOTKEY_LABELS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', '[', ']'];

export function EmoteWheel({ activeEmote, onSelectEmote, onStopEmote, onClose }: EmoteWheelProps) {
  const [hoveredId, setHoveredId] = useState<EmoteId | null>(activeEmote ?? EMOTES[0].id);
  const focused = EMOTES.find((e) => e.id === hoveredId) ?? EMOTES[0];

  const radius = 148;
  const cx = 220;
  const cy = 220;

  // Build radial pie slices for all registered emotes (starting straight up at -90 deg)
  const slicePath = (idx: number, outerR: number, innerR: number) => {
    const step = (Math.PI * 2) / EMOTES.length;
    const start = idx * step - Math.PI / 2 - step / 2 + 0.02;
    const end = start + step - 0.04;
    const x1 = cx + Math.cos(start) * outerR;
    const y1 = cy + Math.sin(start) * outerR;
    const x2 = cx + Math.cos(end) * outerR;
    const y2 = cy + Math.sin(end) * outerR;
    const x3 = cx + Math.cos(end) * innerR;
    const y3 = cy + Math.sin(end) * innerR;
    const x4 = cx + Math.cos(start) * innerR;
    const y4 = cy + Math.sin(start) * innerR;
    return `M ${x1} ${y1} A ${outerR} ${outerR} 0 0 1 ${x2} ${y2} L ${x3} ${y3} A ${innerR} ${innerR} 0 0 0 ${x4} ${y4} Z`;
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 pointer-events-auto select-none"
      onClick={onClose}
      role="dialog"
      aria-label="Emote Wheel"
    >
      <div
        className="relative w-[min(86vw,80dvh,320px)] h-[min(86vw,80dvh,320px)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Outer SVG Ring Slices (zero backdrop-filter for WebGL perf) */}
        <svg viewBox="0 0 440 440" className="w-full h-full pointer-events-none">
          <circle cx={cx} cy={cy} r={212} fill="rgba(5, 14, 34, 0.88)" stroke="#38e4ff" strokeWidth="3" />
          {EMOTES.map((emote, idx) => {
            const isHovered = hoveredId === emote.id;
            const isActive = activeEmote === emote.id;
            return (
              <path
                key={emote.id}
                d={slicePath(idx, 204, 78)}
                fill={
                  isHovered
                    ? emote.accentColor
                    : isActive
                      ? 'rgba(37, 99, 235, 0.9)'
                      : 'rgba(15, 38, 82, 0.92)'
                }
                fillOpacity={isHovered ? 0.92 : 1}
                stroke={isHovered || isActive ? '#ffffff' : '#3b82f6'}
                strokeWidth={isHovered || isActive ? 3 : 1.5}
              />
            );
          })}
          <circle cx={cx} cy={cy} r={73} fill="#091a3a" stroke="#facc15" strokeWidth="3" />
        </svg>

        {/* Accessible positioned buttons around the wheel */}
        {EMOTES.map((emote, idx) => {
          const angle = (idx * Math.PI * 2) / EMOTES.length - Math.PI / 2;
          const bx = cx + Math.cos(angle) * radius;
          const by = cy + Math.sin(angle) * radius;
          const isHovered = hoveredId === emote.id;
          const keyLabel = EMOTE_HOTKEY_LABELS[idx] ?? String(idx + 1);
          return (
            <button
              key={emote.id}
              type="button"
              onMouseEnter={() => setHoveredId(emote.id)}
              onFocus={() => setHoveredId(emote.id)}
              onClick={() => onSelectEmote(emote.id)}
              aria-label={`Play emote: ${emote.name}`}
              style={{
                left: `${(bx / 440) * 100}%`,
                top: `${(by / 440) * 100}%`,
              }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 w-[14%] h-[12%] flex flex-col items-center justify-center gap-0.5 cursor-pointer bg-transparent border-0 outline-none ${
                isHovered ? 'text-[#051026]' : 'text-white'
              }`}
            >
              <div className="scale-75 sm:scale-90">
                <EmoteIcon id={emote.id} />
              </div>
              <span className="ps1-ui-font text-[7px] sm:text-[8px] font-black leading-none tracking-tight whitespace-nowrap">
                {emote.shortName}
              </span>
              <span
                className={`hidden sm:inline ps1-ui-font text-[7px] font-bold leading-none ${
                  isHovered ? 'text-[#051026]/80' : 'text-[#38e4ff]'
                }`}
              >
                [{keyLabel}]
              </span>
            </button>
          );
        })}

        {/* Center Info Hub + Stop / Close Controls */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[30%] h-[30%] flex flex-col items-center justify-center text-center px-1">
          <div className="ps1-font text-[10px] font-black text-[#facc15] tracking-wider leading-none">
            EMOTES
          </div>
          <div className="ps1-ui-font text-[10px] sm:text-xs font-bold text-white leading-tight mt-1 truncate max-w-full">
            {focused.name}
          </div>
          {activeEmote ? (
            <button
              type="button"
              onClick={onStopEmote}
              className="mt-1.5 px-2 py-0.5 bg-[#b91c1c] hover:bg-[#dc2626] text-white ps1-ui-font text-[9px] font-black border border-white/70 cursor-pointer"
            >
              STOP
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="mt-1.5 px-2 py-0.5 bg-[#1e3a6e] hover:bg-[#2a4f94] text-slate-200 ps1-ui-font text-[8px] font-bold border border-white/40 cursor-pointer"
            >
              CLOSE
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
