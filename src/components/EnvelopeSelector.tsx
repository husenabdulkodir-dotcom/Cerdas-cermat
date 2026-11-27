import React from 'react';
import { Mail, CheckCircle2, Lock } from 'lucide-react';
import { motion } from 'motion/react';
import { Question, Group } from '../types';
import { cn } from '../lib/utils';

interface EnvelopeSelectorProps {
  questions: Question[];
  groups: Group[];
  activeTurnGroupId?: string | null;
  openedEnvelope?: string | null;
  onSelectEnvelope?: (packet: string) => void;
  isAdmin?: boolean;
}

export default function EnvelopeSelector({
  questions,
  groups,
  activeTurnGroupId,
  openedEnvelope,
  onSelectEnvelope,
  isAdmin = false
}: EnvelopeSelectorProps) {
  const packets = Array.from(
    new Set(
      questions
        .filter(q => q.packet)
        .map(q => q.packet as string)
    )
  ).sort((a, b) => a.localeCompare(b));

  const displayPackets = packets.length > 0 ? packets : ['Amplop A', 'Amplop B', 'Amplop C', 'Amplop D'];
  const activeTurnGroup = groups.find(g => g.id === activeTurnGroupId);
  const isCompact = displayPackets.length > 4;

  return (
    <div className="flex flex-col items-center justify-center h-full w-full py-2 px-3 select-none overflow-hidden">
      {/* Turn Indicator */}
      <motion.div
        initial={{ y: -10, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className={cn('flex flex-col items-center text-center shrink-0', isCompact ? 'mb-4' : 'mb-7')}
      >
        <p className="text-xs font-bold uppercase tracking-widest text-amber-400 mb-1">
          Sesi Soal Wajib · {displayPackets.length} Amplop Tersedia
        </p>
        <h2 className="font-display text-2xl md:text-3xl font-black text-white text-balance">
          {activeTurnGroup ? (
            <span>
              Giliran Memilih:{' '}
              <span className="text-emerald-400">{activeTurnGroup.name}</span>
            </span>
          ) : (
            <span>Silakan Kelompok Memilih Amplop Soal</span>
          )}
        </h2>
        <p className="text-slate-400 text-xs mt-1 max-w-md">
          Sebutkan huruf amplop yang dipilih kepada Dewan Juri untuk membuka butir pertanyaan.
        </p>
      </motion.div>

      {/* Grid of Virtual Envelopes (Adapts smoothly for 4 to 12+ envelopes) */}
      <div
        className={cn(
          'grid w-full max-w-4xl overflow-y-auto pr-0.5',
          isCompact
            ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3'
            : 'grid-cols-2 md:grid-cols-4 gap-4 md:gap-5'
        )}
      >
        {displayPackets.map((pkt, idx) => {
          const isOpened = openedEnvelope === pkt;
          const qCount = questions.filter(q => q.packet === pkt).length;

          return (
            <motion.div
              key={pkt}
              whileHover={isAdmin || onSelectEnvelope ? { scale: 1.03, y: -2 } : undefined}
              whileTap={isAdmin || onSelectEnvelope ? { scale: 0.98 } : undefined}
              onClick={() => onSelectEnvelope && onSelectEnvelope(pkt)}
              className={cn(
                'rounded-2xl border flex flex-col items-center text-center transition-all relative overflow-hidden shadow-lg',
                isCompact ? 'p-3' : 'p-5',
                onSelectEnvelope ? 'cursor-pointer' : 'cursor-default',
                isOpened
                  ? 'bg-gradient-to-b from-emerald-900/75 to-slate-900/95 border-emerald-400/80 ring-2 ring-emerald-400/30'
                  : 'bg-slate-900/90 border-slate-700/80 hover:border-amber-400/60'
              )}
            >
              <div className={cn('w-full flex items-center justify-between text-[11px] font-mono text-slate-500', isCompact ? 'mb-1.5' : 'mb-3')}>
                <span>#{String(idx + 1).padStart(2, '0')}</span>
                {isOpened ? (
                  <CheckCircle2 size={15} className="text-emerald-400" />
                ) : (
                  <Lock size={13} className="text-slate-500" />
                )}
              </div>

              <div
                className={cn(
                  'rounded-xl flex items-center justify-center border',
                  isCompact ? 'w-10 h-10 mb-2' : 'w-16 h-16 mb-3.5',
                  isOpened
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/40'
                    : 'bg-amber-500/10 text-amber-400 border-amber-400/25'
                )}
              >
                <Mail size={isCompact ? 20 : 30} />
              </div>

              <h3 className={cn('font-display font-black text-white tracking-tight', isCompact ? 'text-base' : 'text-lg md:text-xl')}>
                {pkt}
              </h3>

              <span className="text-[11px] font-medium text-slate-400 mt-0.5 tabular-nums">
                {qCount > 0 ? `${qCount} Butir Soal` : `Paket #${idx + 1}`}
              </span>

              <div className={cn('w-full border-t border-slate-800/80 flex items-center justify-center', isCompact ? 'mt-2 pt-1.5' : 'mt-4 pt-3')}>
                <span
                  className={cn(
                    'text-[10px] font-bold uppercase tracking-wider',
                    isOpened ? 'text-emerald-400' : 'text-amber-400/90'
                  )}
                >
                  {isOpened ? 'Terbuka' : 'Tersegel'}
                </span>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
