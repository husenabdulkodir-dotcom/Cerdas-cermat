import React from 'react';
import { Trophy, Award, Medal, Crown } from 'lucide-react';
import { motion } from 'motion/react';
import { Group } from '../types';

interface PodiumViewProps {
  groups: Group[];
}

export default function PodiumView({ groups }: PodiumViewProps) {
  const sorted = [...groups].sort((a, b) => b.score - a.score);
  const first = sorted[0];
  const second = sorted[1];
  const third = sorted[2];
  const others = sorted.slice(3);

  return (
    <div className="flex flex-col items-center justify-between h-full w-full py-2 px-4 text-center select-none overflow-hidden">
      {/* Stage Championship Header */}
      <motion.div
        initial={{ y: -16, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col items-center shrink-0"
      >
        <p className="text-xs font-semibold tracking-widest uppercase text-amber-400/90 mb-1">
          Pengumuman Juara Musabaqah
        </p>
        <h2 className="font-display text-3xl md:text-5xl font-black text-white tracking-tight text-balance">
          Podium Kemenangan
        </h2>
        <p className="text-slate-400 text-xs md:text-sm mt-1">
          Apresiasi tertinggi bagi seluruh kafilah dan santri berprestasi
        </p>
      </motion.div>

      {/* Main 3-Column Podium */}
      <div className="flex items-end justify-center gap-4 md:gap-7 w-full max-w-4xl px-2 my-auto">
        {/* 2nd Place (Silver) */}
        {second && (
          <motion.div
            initial={{ scale: 0.9, y: 36, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            transition={{ delay: 0.2, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="flex-1 flex flex-col items-center max-w-[220px]"
          >
            <div className="w-14 h-14 rounded-2xl bg-slate-800/90 border border-slate-400/60 flex items-center justify-center text-slate-200 shadow-lg mb-2.5">
              <Medal size={28} className="text-slate-300" />
            </div>
            <span className="text-[11px] font-bold uppercase tracking-widest text-slate-400 mb-0.5">
              Juara 2
            </span>
            <h3 className="font-display font-extrabold text-white text-base md:text-xl truncate w-full">
              {second.name}
            </h3>
            <div className="text-xl md:text-2xl font-black text-slate-200 font-mono tabular-nums mb-3">
              {second.score} <span className="text-xs font-sans font-semibold text-slate-400">pt</span>
            </div>
            <div className="w-full h-32 md:h-40 bg-gradient-to-t from-slate-900 via-slate-800/95 to-slate-700/70 rounded-t-2xl border border-b-0 border-slate-500/40 shadow-2xl flex flex-col items-center justify-center p-3">
              <span className="font-display text-4xl md:text-5xl font-black text-slate-300/35 tabular-nums">2</span>
              <span className="text-[11px] font-bold text-slate-300 uppercase tracking-widest mt-1">Perak</span>
            </div>
          </motion.div>
        )}

        {/* 1st Place (Gold) */}
        {first && (
          <motion.div
            initial={{ scale: 0.9, y: 36, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            transition={{ delay: 0.08, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="flex-1 flex flex-col items-center max-w-[250px] z-10"
          >
            <Crown size={28} className="text-amber-400 mb-1" />
            <div className="w-18 h-18 rounded-2xl bg-gradient-to-br from-amber-300 via-amber-400 to-yellow-600 border border-amber-200 flex items-center justify-center text-slate-950 shadow-2xl shadow-amber-500/30 mb-2.5">
              <Trophy size={36} className="text-slate-950" />
            </div>
            <span className="text-[11px] font-extrabold uppercase tracking-widest text-amber-400 mb-0.5">
              Juara Utama
            </span>
            <h3 className="font-display font-black text-amber-200 text-lg md:text-2xl truncate w-full">
              {first.name}
            </h3>
            <div className="text-2xl md:text-4xl font-black text-white font-mono tabular-nums mb-3">
              {first.score} <span className="text-sm font-sans font-semibold text-amber-400">pt</span>
            </div>
            <div className="w-full h-44 md:h-52 bg-gradient-to-t from-amber-950/90 via-amber-900/75 to-amber-500/40 rounded-t-2xl border border-b-0 border-amber-400/50 shadow-2xl shadow-amber-500/15 flex flex-col items-center justify-center p-4">
              <span className="font-display text-5xl md:text-7xl font-black text-amber-200/45 tabular-nums">1</span>
              <span className="text-xs font-black text-amber-200 uppercase tracking-widest mt-1">Emas</span>
            </div>
          </motion.div>
        )}

        {/* 3rd Place (Bronze) */}
        {third && (
          <motion.div
            initial={{ scale: 0.9, y: 36, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            transition={{ delay: 0.32, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="flex-1 flex flex-col items-center max-w-[220px]"
          >
            <div className="w-14 h-14 rounded-2xl bg-amber-950/80 border border-amber-600/50 flex items-center justify-center text-amber-400 shadow-lg mb-2.5">
              <Award size={28} className="text-amber-500" />
            </div>
            <span className="text-[11px] font-bold uppercase tracking-widest text-amber-500/90 mb-0.5">
              Juara 3
            </span>
            <h3 className="font-display font-extrabold text-white text-base md:text-xl truncate w-full">
              {third.name}
            </h3>
            <div className="text-xl md:text-2xl font-black text-amber-300 font-mono tabular-nums mb-3">
              {third.score} <span className="text-xs font-sans font-semibold text-amber-500">pt</span>
            </div>
            <div className="w-full h-24 md:h-32 bg-gradient-to-t from-slate-900 via-stone-900/90 to-amber-950/75 rounded-t-2xl border border-b-0 border-amber-600/40 shadow-2xl flex flex-col items-center justify-center p-3">
              <span className="font-display text-4xl md:text-5xl font-black text-amber-500/35 tabular-nums">3</span>
              <span className="text-[11px] font-bold text-amber-400 uppercase tracking-widest mt-1">Perunggu</span>
            </div>
          </motion.div>
        )}
      </div>

      {/* Other Participants Honor Roll */}
      {others.length > 0 && (
        <div className="w-full max-w-3xl border-t border-slate-800/80 pt-3 flex items-center justify-center gap-x-5 gap-y-1 flex-wrap shrink-0">
          <span className="text-xs font-semibold text-slate-500">Peringkat Lainnya:</span>
          {others.map((g, idx) => (
            <div key={g.id} className="flex items-center gap-2 text-xs text-slate-300">
              <span className="text-slate-500 font-mono tabular-nums">#{idx + 4}</span>
              <span className="font-semibold text-white">{g.name}</span>
              <span className="font-mono text-emerald-400 font-bold tabular-nums">{g.score} pt</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
