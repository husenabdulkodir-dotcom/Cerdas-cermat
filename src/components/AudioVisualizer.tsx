import React, { useState, useEffect } from 'react';
import { Play, Square, Music } from 'lucide-react';
import { playChantSample, stopChantSample } from '../lib/audio';
import { cn } from '../lib/utils';

interface AudioVisualizerProps {
  audioUrl?: string;
  autoPlay?: boolean;
}

export default function AudioVisualizer({ audioUrl }: AudioVisualizerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioObj, setAudioObj] = useState<HTMLAudioElement | null>(null);

  useEffect(() => {
    setIsPlaying(false);
    setAudioObj(prev => {
      if (prev) {
        prev.pause();
        prev.currentTime = 0;
      }
      return null;
    });
    stopChantSample();
  }, [audioUrl]);

  useEffect(() => {
    return () => {
      stopChantSample();
      if (audioObj) {
        audioObj.pause();
      }
    };
  }, [audioObj]);

  const togglePlayback = () => {
    if (isPlaying) {
      if (audioObj) {
        audioObj.pause();
        audioObj.currentTime = 0;
      } else {
        stopChantSample();
      }
      setIsPlaying(false);
    } else {
      if (audioUrl) {
        const a = new Audio(audioUrl);
        a.onended = () => setIsPlaying(false);
        a.onerror = () => {
          setAudioObj(null);
          playChantSample(() => setIsPlaying(false));
        };
        a.play().catch(() => {
          setAudioObj(null);
          playChantSample(() => setIsPlaying(false));
        });
        setAudioObj(a);
        setIsPlaying(true);
      } else {
        setIsPlaying(true);
        playChantSample(() => setIsPlaying(false));
      }
    }
  };

  return (
    <div className="w-full max-w-lg bg-slate-950/90 border border-cyan-500/35 rounded-2xl p-4 shadow-xl flex flex-col items-center my-2 relative overflow-hidden">
      <div className="flex items-center justify-between w-full mb-3">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-cyan-300">
          <Music size={15} />
          <span>Klip Audio Soal</span>
        </div>
        <span className={cn(
          "text-[11px] font-mono font-bold tracking-wider uppercase",
          isPlaying ? "text-emerald-400" : "text-slate-400"
        )}>
          {isPlaying ? 'Memutar' : 'Siap Putar'}
        </span>
      </div>

      {/* Equalizer Wave Bars */}
      <div className="flex items-end justify-center gap-1.5 h-14 w-full px-4 mb-3.5">
        {[45, 80, 60, 95, 30, 70, 85, 40, 90, 65, 100, 75, 55, 85, 45, 90].map((h, i) => (
          <div
            key={i}
            className="w-2.5 rounded-t-md bg-gradient-to-t from-cyan-600 via-sky-400 to-teal-300 transition-all duration-150"
            style={{
              height: isPlaying ? `${Math.max(18, (h * ((i % 3) + 1)) % 100)}%` : '18%',
              animation: isPlaying ? `bounce 0.8s ease-in-out infinite ${i * 0.05}s` : 'none',
              opacity: isPlaying ? 1 : 0.35
            }}
          />
        ))}
      </div>

      <button
        onClick={togglePlayback}
        className={cn(
          'px-6 py-2.5 rounded-xl font-bold text-sm flex items-center gap-2 shadow-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer',
          isPlaying
            ? 'bg-rose-600 hover:bg-rose-500 text-white'
            : 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'
        )}
      >
        {isPlaying ? (
          <>
            <Square size={15} className="fill-current" />
            <span>Hentikan Audio</span>
          </>
        ) : (
          <>
            <Play size={15} className="fill-current" />
            <span>Putar Audio Soal</span>
          </>
        )}
      </button>

      <p className="text-[11px] text-slate-400 mt-2 text-center">
        {audioUrl ? 'Memutar berkas audio dari panitia' : 'Lantunan tersintesis otomatis (siap offline)'}
      </p>
    </div>
  );
}
