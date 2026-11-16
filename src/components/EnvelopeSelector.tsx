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
  const packets = Array.from(new Set(
    questions
      .filter(q => q.packet)
      .map(q => q.packet as string)
  ));

  const displayPackets = packets.length > 0 ? packets : ['Amplop A', 'Amplop B', 'Amplop C', 'Amplop D'];
  const activeTurnGroup = groups.find(g => g.id === activeTurnGroupId);

  return (
    <div className="flex flex-col items-center justify-center h-full w-full py-4 px-4 select-none">
      {/* Turn Indicator */}
      <motion.div
        initial={{ y: -10, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col items-center mb-8 text-center"
      >
        <p className="text-xs font-bold uppercase tracking-widest text-amber-400 mb-2">
          Sesi Soal Wajib · Pemilihan Amplop
        </p>
        <h2 className="font-display text-2xl md:text-4xl font-black text-white text-balance">
          {activeTurnGroup ? (
            <span>
              Giliran Memilih:{' '}
              <span className="text-emerald-400">{activeTurnGroup.name}</span>
            </span>
          ) : (
            <span>Silakan Kelompok Memilih Amplop Soal</span>
          )}
        </h2>
        <p className="text-slate-400 text-xs md:text-sm mt-2 max-w-md">
          Sebutkan huruf amplop yang dipilih kepada Dewan Juri untuk membuka butir pertanyaan.
        </p>
      </motion.div>

      {/* Grid of Virtual Envelopes */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-5 w-full max-w-4xl">
        {displayPackets.map((pkt, idx) => {
          const isOpened = openedEnvelope === pkt;
          const qCount = questions.filter(q => q.packet === pkt).length;

          return (
            <motion.div
              key={pkt}
              whileHover={isAdmin || onSelectEnvelope ? { scale: 1.03, y: -3 } : undefined}
              whileTap={isAdmin || onSelectEnvelope ? { scale: 0.98 } : undefined}
              onClick={() => onSelectEnvelope && onSelectEnvelope(pkt)}
              className={cn(
                'p-5 rounded-2xl border flex flex-col items-center text-center transition-all relative overflow-hidden shadow-xl',
                onSelectEnvelope ? 'cursor-pointer' : 'cursor-default',
                isOpened
                  ? 'bg-gradient-to-b from-emerald-900/70 to-slate-900/95 border-emerald-400/80 ring-2 ring-emerald-400/30'
                  : 'bg-slate-900/90 border-slate-700/80 hover:border-amber-400/60'
              )}
            >
              {/* Top Corner Status Icon */}
              <div className="w-full flex items-center justify-between text-[11px] font-mono text-slate-500 mb-3">
                <span>#{String(idx + 1).padStart(2, '0')}</span>
                {isOpened ? (
                  <CheckCircle2 size={16} className="text-emerald-400" />
                ) : (
                  <Lock size={14} className="text-slate-500" />
                )}
              </div>

              {/* Envelope Icon */}
              <div
                className={cn(
                  'w-16 h-16 rounded-2xl flex items-center justify-center mb-3.5 border',
                  isOpened
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/40'
                    : 'bg-amber-500/10 text-amber-400 border-amber-400/25'
                )}
              >
                <Mail size={30} />
              </div>

              <h3 className="font-display text-lg md:text-xl font-black text-white tracking-tight">
                {pkt}
              </h3>

              <span className="text-xs font-medium text-slate-400 mt-1 tabular-nums">
                {qCount > 0 ? `${qCount} Butir Soal` : `Paket Soal #${idx + 1}`}
              </span>

              <div className="mt-4 w-full pt-3 border-t border-slate-800/80 flex items-center justify-center">
                <span
                  className={cn(
                    'text-[11px] font-bold uppercase tracking-wider',
                    isOpened ? 'text-emerald-400' : 'text-amber-400/90'
                  )}
                >
                  {isOpened ? 'Amplop Terbuka' : 'Amplop Tersegel'}
                </span>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
