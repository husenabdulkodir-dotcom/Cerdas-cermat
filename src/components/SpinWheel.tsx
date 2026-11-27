import React, { useEffect, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { SpinWheelState } from '../types';

interface SpinWheelProps {
  items: string[];
  spinWheelState?: SpinWheelState;
  onSpinStart: (items: string[]) => void;
}

export const WHEEL_SLICE_COLORS = [
  '#059669', // Emerald 600
  '#d97706', // Amber 600
  '#0284c7', // Sky 600
  '#e11d48', // Rose 600
  '#7c3aed', // Violet 600
  '#0d9488', // Teal 600
  '#4f46e5', // Indigo 600
  '#ea580c', // Orange 600
];

export default function SpinWheel({ items, spinWheelState, onSpinStart }: SpinWheelProps) {
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const rotationRef = useRef<number>(0);
  const lastSpinIdRef = useRef<string | null>(null);
  const rafRef = useRef<number | null>(null);

  const [isSpinning, setIsSpinning] = useState(false);
  const [liveCategory, setLiveCategory] = useState<string | null>(null);

  // Use authoritative items from active spinWheelState if available, else local category list
  const rawItems = spinWheelState?.items && spinWheelState.items.length > 0
    ? spinWheelState.items
    : items.length > 0
    ? items.length < 4
      ? [...items, ...items, ...items, ...items].slice(0, 8)
      : items
    : ['Kosong', 'Kosong', 'Kosong', 'Kosong'];

  const wheelItems = rawItems;
  const numItems = wheelItems.length;
  const anglePerItem = 360 / numItems;

  useEffect(() => {
    if (!spinWheelState) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      setIsSpinning(false);
      setLiveCategory(null);
      return;
    }

    if (spinWheelState.spinId === lastSpinIdRef.current) {
      if (!spinWheelState.isSpinning) {
        setIsSpinning(false);
        setLiveCategory(spinWheelState.targetCategory);
      }
      return;
    }

    lastSpinIdRef.current = spinWheelState.spinId;

    if (!spinWheelState.isSpinning) {
      setIsSpinning(false);
      setLiveCategory(spinWheelState.targetCategory);
      return;
    }

    if (rafRef.current) cancelAnimationFrame(rafRef.current);

    setIsSpinning(true);

    const activeItems = spinWheelState.items.length > 0 ? spinWheelState.items : wheelItems;
    const count = activeItems.length;
    const sliceAngle = 360 / count;
    const targetIdx = Math.min(Math.max(0, spinWheelState.targetIndex), count - 1);

    // Center the winning slice directly under 12 o'clock (0 deg)
    const sliceCenterAngle = targetIdx * sliceAngle + sliceAngle / 2;
    const desiredMod = (360 - sliceCenterAngle + 360) % 360;
    const startRot = rotationRef.current;
    const currentMod = ((startRot % 360) + 360) % 360;
    const deltaMod = (desiredMod - currentMod + 360) % 360;
    const extraSpins = 6;
    const targetRot = startRot + extraSpins * 360 + deltaMod;

    const duration = Math.max(1500, spinWheelState.durationMs || 5200);
    const startTime = performance.now();
    let lastSliceIdx = -1;

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // Smooth realistic wheel deceleration
      const eased = 1 - Math.pow(1 - t, 4.2);
      const currentRot = startRot + (targetRot - startRot) * eased;

      rotationRef.current = currentRot;
      if (wheelRef.current) {
        wheelRef.current.style.transform = `rotate(${currentRot}deg)`;
      }

      const pointerAngle = ((360 - (currentRot % 360)) + 360) % 360;
      const currentIdx = Math.floor(pointerAngle / sliceAngle) % count;

      if (currentIdx !== lastSliceIdx) {
        lastSliceIdx = currentIdx;
        setLiveCategory(activeItems[currentIdx]);
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(animate);
      } else {
        rotationRef.current = targetRot;
        if (wheelRef.current) {
          wheelRef.current.style.transform = `rotate(${targetRot}deg)`;
        }
        setLiveCategory(spinWheelState.targetCategory);
        setIsSpinning(false);
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(animate);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [spinWheelState]);

  const handleSpinClick = () => {
    if (isSpinning) return;
    const prepared =
      items.length > 0
        ? items.length < 4
          ? [...items, ...items, ...items, ...items].slice(0, 8)
          : items
        : ['Kosong', 'Kosong', 'Kosong', 'Kosong'];
    onSpinStart(prepared);
  };

  return (
    <div className="relative flex flex-col items-center">
      {/* Top Pointer */}
      <div className="absolute -top-3 z-20 w-0 h-0 border-l-[14px] border-r-[14px] border-t-[24px] border-l-transparent border-r-transparent border-t-amber-500 drop-shadow-md" />

      {/* Wheel Frame */}
      <div className="relative w-64 h-64 md:w-80 md:h-80 rounded-full border-8 border-slate-800 overflow-hidden shadow-xl bg-slate-900">
        <div
          ref={wheelRef}
          className="w-full h-full relative will-change-transform"
          style={{ transform: `rotate(${rotationRef.current}deg)` }}
        >
          {/* Conic slices */}
          <div
            className="absolute inset-0 rounded-full"
            style={{
              background: `conic-gradient(${wheelItems
                .map((_, i) => {
                  const c = WHEEL_SLICE_COLORS[i % WHEEL_SLICE_COLORS.length];
                  const start = i * anglePerItem;
                  const end = (i + 1) * anglePerItem;
                  return `${c} ${start}deg ${end}deg`;
                })
                .join(', ')})`,
            }}
          />

          {/* Slice divider spokes */}
          {wheelItems.map((_, index) => (
            <div
              key={`spoke-${index}`}
              className="absolute inset-0 pointer-events-none"
              style={{ transform: `rotate(${index * anglePerItem}deg)` }}
            >
              <div className="mx-auto w-[1.5px] h-1/2 bg-slate-950/50" />
            </div>
          ))}

          {/* Labels */}
          {wheelItems.map((item, index) => {
            const rotationAngle = index * anglePerItem + anglePerItem / 2;
            return (
              <div
                key={`label-${index}`}
                className="absolute inset-0 flex items-start justify-center text-white font-bold text-[11px] md:text-xs pt-4 drop-shadow origin-center pointer-events-none"
                style={{ transform: `rotate(${rotationAngle}deg)` }}
              >
                <span className="w-24 text-center leading-tight line-clamp-2 px-1">
                  {item}
                </span>
              </div>
            );
          })}
        </div>

        {/* Center hub */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-12 bg-white rounded-full border-4 border-slate-800 z-10 shadow-inner flex items-center justify-center font-black text-xs text-slate-800">
          CC
        </div>
      </div>

      {/* Live pointer ticker preview for Admin */}
      <div className="mt-4 h-6 flex items-center justify-center">
        {isSpinning && liveCategory ? (
          <span className="text-xs font-bold text-amber-600 tracking-wide">
            Berjalan: {liveCategory}
          </span>
        ) : null}
      </div>

      <button
        onClick={handleSpinClick}
        disabled={isSpinning}
        className="mt-2 px-8 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold rounded-full shadow-lg shadow-blue-500/30 transition-all active:scale-95 flex items-center space-x-2 uppercase tracking-widest text-sm cursor-pointer"
      >
        <Play size={18} />
        <span>{isSpinning ? 'Sedang Memutar...' : 'Putar Spin Wheel'}</span>
      </button>
    </div>
  );
}
