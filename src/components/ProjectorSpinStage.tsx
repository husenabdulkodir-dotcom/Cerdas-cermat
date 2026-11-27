import React from 'react';
import { motion } from 'motion/react';
import { Compass, CheckCircle2, Sparkles } from 'lucide-react';
import { cn } from '../lib/utils';
import { WHEEL_SLICE_COLORS } from './SpinWheel';

interface ProjectorSpinStageProps {
  items: string[];
  isSpinning: boolean;
  liveCategory: string;
  prevCategory: string;
  nextCategory: string;
  targetCategory: string;
  spinProgress: number;
  pointerKick: boolean;
  wheelRef: React.RefObject<HTMLDivElement | null>;
  initialRotation: number;
}

export default function ProjectorSpinStage({
  items,
  isSpinning,
  liveCategory,
  prevCategory,
  nextCategory,
  targetCategory,
  spinProgress,
  pointerKick,
  wheelRef,
  initialRotation,
}: ProjectorSpinStageProps) {
  const wheelItems = items.length > 0 ? items : ['Aqidah & Tauhid', 'Fiqih & Ibadah', "Al-Qur'an & Hadits", 'Tarikh Islam'];
  const numItems = wheelItems.length;
  const anglePerItem = 360 / numItems;
  const displayWinner = isSpinning ? liveCategory : targetCategory || liveCategory;

  return (
    <div className="flex flex-col h-full justify-between min-h-0 relative z-10">
      {/* Top Stage Header */}
      <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-800/90 shrink-0">
        <div className="flex items-center gap-2.5 text-xs md:text-sm font-bold">
          <span className="text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
            <Compass size={15} className={isSpinning ? 'animate-spin' : ''} />
            <span>Acak Kategori Soal</span>
          </span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span className="text-slate-300 font-semibold tabular-nums">{numItems} Topik</span>
        </div>

        <span
          className={cn(
            'text-xs font-bold uppercase tracking-wider',
            isSpinning ? 'text-amber-300' : 'text-emerald-400'
          )}
        >
          {isSpinning ? 'Roda Sedang Berputar' : 'Kategori Terpilih'}
        </span>
      </div>

      {/* Main Broadcast Showcase */}
      <div className="my-auto py-3 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        {/* Left: Spinning Wheel */}
        <div className="md:col-span-6 flex items-center justify-center relative py-2">
          <div className="relative flex flex-col items-center">
            {/* Articulated Top Pointer Needle */}
            <div
              className={cn(
                'absolute -top-4 z-30 transition-transform duration-75 origin-top',
                pointerKick ? '-rotate-12 scale-105' : 'rotate-0'
              )}
            >
              <div className="w-0 h-0 border-l-[15px] border-r-[15px] border-t-[26px] border-l-transparent border-r-transparent border-t-amber-400 drop-shadow-[0_4px_10px_rgba(251,191,36,0.5)]" />
            </div>

            {/* Outer Metallic Bezel Ring */}
            <div
              className={cn(
                'relative w-56 h-56 md:w-64 md:h-64 xl:w-72 xl:h-72 rounded-full p-2 transition-colors duration-300 shadow-2xl',
                isSpinning
                  ? 'bg-gradient-to-b from-amber-400/50 via-slate-700 to-slate-800'
                  : 'bg-gradient-to-b from-emerald-400/70 via-emerald-700/50 to-slate-800'
              )}
            >
              <div className="w-full h-full rounded-full border-4 border-slate-950 overflow-hidden relative bg-slate-900">
                <div
                  ref={wheelRef}
                  className="w-full h-full relative will-change-transform"
                  style={{ transform: `rotate(${initialRotation}deg)` }}
                >
                  {/* Conic Slices */}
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

                  {/* Crisp Spoke Dividers & Perimeter Peg Dots */}
                  {wheelItems.map((_, index) => (
                    <div
                      key={`proj-spoke-${index}`}
                      className="absolute inset-0 pointer-events-none"
                      style={{ transform: `rotate(${index * anglePerItem}deg)` }}
                    >
                      <div className="mx-auto w-[1.5px] h-1/2 bg-slate-950/60" />
                      <div className="mx-auto -mt-[50%] w-2 h-2 rounded-full bg-amber-200/90 border border-slate-950 shadow -translate-y-0.5" />
                    </div>
                  ))}

                  {/* Slice Category Labels */}
                  {wheelItems.map((item, index) => {
                    const rotationAngle = index * anglePerItem + anglePerItem / 2;
                    return (
                      <div
                        key={`proj-label-${index}`}
                        className="absolute inset-0 flex items-start justify-center text-white font-bold text-[10px] md:text-[11px] pt-3.5 origin-center pointer-events-none drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]"
                        style={{ transform: `rotate(${rotationAngle}deg)` }}
                      >
                        <span className="w-20 md:w-24 text-center leading-tight line-clamp-2 px-1">
                          {item}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Center Hub Medallion */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-12 md:w-14 md:h-14 rounded-full bg-slate-950 border-[3px] border-amber-400/80 z-20 shadow-xl flex items-center justify-center">
                  <span className="font-display font-black text-xs md:text-sm text-emerald-400 tracking-tight">
                    CC
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Synchronized Real-Time Category Slot Ticker */}
        <div className="md:col-span-6 flex flex-col justify-center gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-1">
              {isSpinning ? 'Menentukan Topik Secara Acak' : 'Tema Soal Berikutnya'}
            </p>
            <h2 className="font-display text-xl md:text-2xl font-extrabold text-white tracking-tight">
              {isSpinning ? 'Kategori Sedang Berjalan…' : 'Kategori Telah Ditetapkan'}
            </h2>
          </div>

          {/* 3-Row Vertical Category Reel */}
          <div className="bg-slate-950/85 border border-slate-800 rounded-2xl p-3.5 flex flex-col gap-2 shadow-inner relative overflow-hidden">
            {/* Top Neighbor Category (Dimmed) */}
            <div className="px-3 py-1.5 text-center text-xs md:text-sm font-semibold text-slate-500 truncate select-none opacity-60">
              {prevCategory || '—'}
            </div>

            {/* Active Center Focal Band */}
            <motion.div
              animate={!isSpinning ? { scale: [0.97, 1.02, 1] } : { scale: 1 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className={cn(
                'px-4 py-4 rounded-xl border text-center transition-colors duration-200 relative',
                isSpinning
                  ? 'bg-amber-500/12 border-amber-400/60 shadow-lg shadow-amber-500/10'
                  : 'bg-emerald-500/15 border-emerald-400 shadow-xl shadow-emerald-500/15'
              )}
            >
              <div className="flex items-center justify-center gap-2 mb-1">
                {isSpinning ? (
                  <span className="text-[11px] font-bold uppercase tracking-widest text-amber-300">
                    Sedang Terbaca
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-emerald-300">
                    <CheckCircle2 size={13} />
                    <span>Hasil Terpilih</span>
                  </span>
                )}
              </div>

              <div className="font-display text-2xl md:text-3xl font-black text-white leading-tight text-balance min-h-[2.2em] flex items-center justify-center">
                {displayWinner || 'Menyiapkan…'}
              </div>
            </motion.div>

            {/* Bottom Neighbor Category (Dimmed) */}
            <div className="px-3 py-1.5 text-center text-xs md:text-sm font-semibold text-slate-500 truncate select-none opacity-60">
              {nextCategory || '—'}
            </div>
          </div>

          {/* Deceleration Progress Track */}
          <div className="space-y-1.5">
            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className={cn(
                  'h-full rounded-full transition-colors duration-200',
                  isSpinning ? 'bg-amber-400' : 'bg-emerald-400'
                )}
                style={{ width: `${Math.min(100, Math.round((isSpinning ? spinProgress : 1) * 100))}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>
                {isSpinning
                  ? 'Kecepatan melambat otomatis…'
                  : 'Dewan Juri menyiapkan soal sesuai kategori'}
              </span>
              <span className="font-mono tabular-nums text-slate-300">
                {Math.min(100, Math.round((isSpinning ? spinProgress : 1) * 100))}%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Footer Strip */}
      <div className="flex items-center justify-between text-xs text-slate-500 pt-3 border-t border-slate-800/90 shrink-0">
        <span>Musabaqah Cerdas Cermat Santri</span>
        <span className="flex items-center gap-1.5 text-slate-400">
          <Sparkles size={12} className="text-amber-400" />
          <span>Sinkronisasi Live Panel Operator</span>
        </span>
      </div>
    </div>
  );
}
