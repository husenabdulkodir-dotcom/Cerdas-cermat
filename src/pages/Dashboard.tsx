import React, { useEffect, useState, useRef, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { socket } from '../lib/socket';
import { GameState } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import {
  playBuzzerSound,
  playTickSound,
  playTimesUpSound,
  playRevealSound,
  playCorrectSound,
  playWrongSound,
  playEnvelopeSound,
  playClueSound,
  playFanfareLongSound,
  playChantSample,
  playApplauseSound,
  playDrumrollSound,
  playWheelTickSound
} from '../lib/audio';
import CelebrationEffects from '../components/CelebrationEffects';
import AudioVisualizer from '../components/AudioVisualizer';
import PodiumView from '../components/PodiumView';
import EnvelopeSelector from '../components/EnvelopeSelector';
import ConnectionWarning from '../components/ConnectionWarning';
import ProjectorSpinStage from '../components/ProjectorSpinStage';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  ResponsiveContainer,
  Cell,
  LabelList,
  CartesianGrid
} from 'recharts';
import {
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Trophy,
  Clock,
  Zap,
  Flame,
  BarChart3,
  Award,
  CheckCircle2,
  Lock,
  Send,
  ImageOff,
  Compass,
  Pause,
  Play,
  AlertTriangle,
  Wifi,
  WifiOff,
  BookOpen
} from 'lucide-react';

const GROUP_COLORS = [
  { main: '#10b981', light: '#34d399', dark: '#047857', name: 'Emerald' },
  { main: '#f59e0b', light: '#fbbf24', dark: '#b45309', name: 'Amber' },
  { main: '#38bdf8', light: '#7dd3fc', dark: '#0369a1', name: 'Sky' },
  { main: '#f472b6', light: '#f9a8d4', dark: '#be185d', name: 'Rose' },
  { main: '#a78bfa', light: '#c4b5fd', dark: '#6d28d9', name: 'Violet' },
  { main: '#2dd4bf', light: '#5eead4', dark: '#0f766e', name: 'Teal' },
];

function StageImage({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (hasError) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 px-6 py-5 rounded-xl border border-slate-700/80 bg-slate-900/80 text-slate-400 my-2">
        <ImageOff size={28} className="text-slate-500" />
        <span className="text-xs font-medium text-slate-400">
          Gambar tidak tersedia saat mode offline
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}

export default function Dashboard() {
  const { roomId } = useParams<{ roomId: string }>();
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [isConnected, setIsConnected] = useState<boolean>(socket.connected);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const audioEnabledRef = useRef(audioEnabled);
  useEffect(() => {
    audioEnabledRef.current = audioEnabled;
  }, [audioEnabled]);

  const [showConfetti, setShowConfetti] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<{ id: string; emoji: string; groupName: string }[]>([]);
  const [maxTimer, setMaxTimer] = useState<number>(30);
  const prevRevealRef = useRef<boolean | undefined>(false);
  const prevTimerRef = useRef<number>(30);
  const prevBuzzedRef = useRef<string | null>(null);
  const prevQuestionIdRef = useRef<string | null>(null);
  const prevScoresRef = useRef<Record<string, number>>({});

  // Synchronized Real-Time Spin Wheel State for Projector Stage & Tema Card
  const spinWheelRef = useRef<HTMLDivElement | null>(null);
  const spinRotationRef = useRef<number>(0);
  const lastHandledSpinIdRef = useRef<string | null>(null);
  const spinRafRef = useRef<number | null>(null);
  const spinDismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pointerKickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [isSpinningLive, setIsSpinningLive] = useState(false);
  const [showSpinStage, setShowSpinStage] = useState(false);
  const [liveSpinCategory, setLiveSpinCategory] = useState<string>('');
  const [prevSpinCategory, setPrevSpinCategory] = useState<string>('');
  const [nextSpinCategory, setNextSpinCategory] = useState<string>('');
  const [spinProgress, setSpinProgress] = useState<number>(0);
  const [pointerKick, setPointerKick] = useState<boolean>(false);

  useEffect(() => {
    if (roomId) {
      socket.emit('joinRoom', roomId);
    }

    const onConnect = () => {
      setIsConnected(true);
      if (roomId) socket.emit('joinRoom', roomId);
    };

    const onDisconnect = () => {
      setIsConnected(false);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);

    socket.on('gameState', (state: GameState) => {
      setGameState(state);

      // Track timer baseline when question changes or timer resets higher
      const qId = state.activeQuestion?.id || null;
      if (qId !== prevQuestionIdRef.current) {
        prevQuestionIdRef.current = qId;
        setMaxTimer(Math.max(state.timer || 30, 1));
      } else {
        setMaxTimer(prev => Math.max(prev, state.timer || 0, 1));
      }

      // Trigger reveal fanfare
      if (state.revealAnswer && !prevRevealRef.current) {
        if (audioEnabledRef.current) playRevealSound();
        setShowConfetti(true);
        setTimeout(() => setShowConfetti(false), 2500);
      }
      prevRevealRef.current = state.revealAnswer;

      // Trigger confetti on score increase
      let scoreIncreased = false;
      state.groups.forEach(g => {
        if (prevScoresRef.current[g.id] !== undefined && g.score > prevScoresRef.current[g.id]) {
          scoreIncreased = true;
        }
        prevScoresRef.current[g.id] = g.score;
      });

      if (scoreIncreased) {
        setShowConfetti(true);
        setTimeout(() => setShowConfetti(false), 2500);
      }

      // Trigger buzzer sound if new group buzzed
      if (state.buzzedGroupId && state.buzzedGroupId !== prevBuzzedRef.current) {
        if (audioEnabledRef.current) playBuzzerSound();
      }
      prevBuzzedRef.current = state.buzzedGroupId;
    });

    socket.on('timerUpdate', (time: number) => {
      setGameState(prev => (prev ? { ...prev, timer: time } : prev));

      if (time > 0 && time <= 5 && time !== prevTimerRef.current) {
        if (audioEnabledRef.current) playTickSound();
      } else if (time === 0 && prevTimerRef.current > 0) {
        if (audioEnabledRef.current) playTimesUpSound();
      }
      prevTimerRef.current = time;
    });

    socket.on('buzzed', () => {
      if (audioEnabledRef.current) playBuzzerSound();
    });

    socket.on('participantReaction', (data: { groupId: string; groupName: string; emoji: string }) => {
      const reactionId = `react_${Date.now()}_${Math.random()}`;
      setFloatingReactions(prev => [...prev.slice(-6), { id: reactionId, emoji: data.emoji, groupName: data.groupName }]);
      setTimeout(() => {
        setFloatingReactions(prev => prev.filter(r => r.id !== reactionId));
      }, 3000);
    });

    socket.on('sound', (soundName: string) => {
      if (!audioEnabledRef.current) return;
      if (soundName === 'correct') {
        playCorrectSound();
        setShowConfetti(true);
        setTimeout(() => setShowConfetti(false), 2500);
      } else if (soundName === 'wrong') {
        playWrongSound();
      } else if (soundName === 'envelope') {
        playEnvelopeSound();
        setShowConfetti(true);
        setTimeout(() => setShowConfetti(false), 2000);
      } else if (soundName === 'clue') {
        playClueSound();
      } else if (soundName === 'buzzer') {
        playBuzzerSound();
      } else if (soundName === 'fanfare') {
        playFanfareLongSound();
        setShowConfetti(true);
        setTimeout(() => setShowConfetti(false), 4000);
      } else if (soundName === 'chant') {
        playChantSample();
      } else if (soundName === 'applause') {
        playApplauseSound();
        setShowConfetti(true);
        setTimeout(() => setShowConfetti(false), 3000);
      } else if (soundName === 'drumroll') {
        playDrumrollSound();
      }
    });

    socket.emit('requestGameState', roomId);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('gameState');
      socket.off('timerUpdate');
      socket.off('buzzed');
      socket.off('sound');
      socket.off('participantReaction');
    };
  }, [roomId]);

  // Real-time synchronized spin wheel animation loop driven by server spinWheelState
  useEffect(() => {
    const sw = gameState?.spinWheelState;

    if (!sw) {
      if (spinRafRef.current) cancelAnimationFrame(spinRafRef.current);
      if (spinDismissTimerRef.current) clearTimeout(spinDismissTimerRef.current);
      if (pointerKickTimerRef.current) clearTimeout(pointerKickTimerRef.current);
      lastHandledSpinIdRef.current = null;
      setIsSpinningLive(false);
      setShowSpinStage(false);
      setSpinProgress(0);
      setPointerKick(false);
      return;
    }

    if (sw.spinId === lastHandledSpinIdRef.current) {
      return;
    }

    lastHandledSpinIdRef.current = sw.spinId;

    if (spinRafRef.current) cancelAnimationFrame(spinRafRef.current);
    if (spinDismissTimerRef.current) clearTimeout(spinDismissTimerRef.current);

    const items = sw.items && sw.items.length > 0
      ? sw.items
      : ['Aqidah & Tauhid', 'Fiqih & Ibadah', "Al-Qur'an & Hadits", 'Tarikh Islam'];
    const count = items.length;
    const sliceAngle = 360 / count;
    const targetIdx = Math.min(Math.max(0, sw.targetIndex), count - 1);

    if (!sw.isSpinning) {
      setIsSpinningLive(false);
      setLiveSpinCategory(sw.targetCategory);
      setPrevSpinCategory(items[(targetIdx - 1 + count) % count]);
      setNextSpinCategory(items[(targetIdx + 1) % count]);
      setSpinProgress(1);
      return;
    }

    setIsSpinningLive(true);
    setShowSpinStage(true);
    setSpinProgress(0);

    const sliceCenterAngle = targetIdx * sliceAngle + sliceAngle / 2;
    const desiredMod = (360 - sliceCenterAngle + 360) % 360;
    const startRot = spinRotationRef.current;
    const currentMod = ((startRot % 360) + 360) % 360;
    const deltaMod = (desiredMod - currentMod + 360) % 360;
    const extraSpins = 6;
    const targetRot = startRot + extraSpins * 360 + deltaMod;

    const duration = Math.max(1500, sw.durationMs || 5200);
    const startTime = performance.now();
    let lastSliceIdx = -1;
    let lastPercent = -1;

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 4.2);
      const currentRot = startRot + (targetRot - startRot) * eased;

      spinRotationRef.current = currentRot;
      if (spinWheelRef.current) {
        spinWheelRef.current.style.transform = `rotate(${currentRot}deg)`;
      }

      const pointerAngle = ((360 - (currentRot % 360)) + 360) % 360;
      const currentIdx = Math.floor(pointerAngle / sliceAngle) % count;

      if (currentIdx !== lastSliceIdx) {
        lastSliceIdx = currentIdx;
        setLiveSpinCategory(items[currentIdx]);
        setPrevSpinCategory(items[(currentIdx - 1 + count) % count]);
        setNextSpinCategory(items[(currentIdx + 1) % count]);

        setPointerKick(true);
        if (pointerKickTimerRef.current) clearTimeout(pointerKickTimerRef.current);
        pointerKickTimerRef.current = setTimeout(() => setPointerKick(false), 75);

        if (audioEnabledRef.current) {
          playWheelTickSound();
        }
      }

      const pct = Math.round(t * 100);
      if (pct !== lastPercent) {
        lastPercent = pct;
        setSpinProgress(t);
      }

      if (t < 1) {
        spinRafRef.current = requestAnimationFrame(animate);
      } else {
        spinRotationRef.current = targetRot;
        if (spinWheelRef.current) {
          spinWheelRef.current.style.transform = `rotate(${targetRot}deg)`;
        }
        setLiveSpinCategory(sw.targetCategory);
        setPrevSpinCategory(items[(targetIdx - 1 + count) % count]);
        setNextSpinCategory(items[(targetIdx + 1) % count]);
        setSpinProgress(1);
        setIsSpinningLive(false);
        spinRafRef.current = null;

        if (audioEnabledRef.current) {
          playRevealSound();
        }

        spinDismissTimerRef.current = setTimeout(() => {
          setShowSpinStage(false);
        }, 3200);
      }
    };

    spinRafRef.current = requestAnimationFrame(animate);

    return () => {
      if (spinRafRef.current) cancelAnimationFrame(spinRafRef.current);
    };
  }, [gameState?.spinWheelState]);

  // Dismiss spin stage immediately if a new active question or Pengumuman phase takes precedence
  useEffect(() => {
    if (gameState?.activeQuestion || gameState?.gamePhase === 'Pengumuman') {
      if (!gameState?.spinWheelState?.isSpinning) {
        setShowSpinStage(false);
      }
    }
  }, [gameState?.activeQuestion?.id, gameState?.gamePhase, gameState?.spinWheelState?.isSpinning]);

  const enableAudio = () => {
    setAudioEnabled(true);
    playTickSound();
  };

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
    };
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const chartData = useMemo(() => {
    if (!gameState?.groups) return [];
    const total = gameState.groups.length;
    const maxLen = total > 8 ? 8 : 13;
    return gameState.groups.map((g, idx) => ({
      id: g.id,
      name: g.name,
      shortName: g.name.length > maxLen ? `${g.name.slice(0, maxLen - 1)}…` : g.name,
      score: g.score,
      color: GROUP_COLORS[idx % GROUP_COLORS.length].main,
      lightColor: GROUP_COLORS[idx % GROUP_COLORS.length].light,
      darkColor: GROUP_COLORS[idx % GROUP_COLORS.length].dark,
      isBuzzed: gameState.buzzedGroupId === g.id,
    }));
  }, [gameState?.groups, gameState?.buzzedGroupId]);

  if (!gameState) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-[#070B12] text-white p-4">
        <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mb-4" />
        <p className="font-display text-lg font-bold tracking-wider text-emerald-400">
          Menghubungkan ke Layar Panggung…
        </p>
        <ConnectionWarning dark />
      </div>
    );
  }

  const { groups, activeQuestion, timer, buzzedGroupId, spinWheelResult, isTimerRunning, revealAnswer } = gameState;
  const activeBuzzedGroup = groups.find(g => g.id === buzzedGroupId);
  const sortedGroups = [...groups].sort((a, b) => b.score - a.score);
  const highestScore = sortedGroups[0]?.score || 0;
  const leaderGroup = highestScore > 0 ? sortedGroups[0] : null;
  const isCriticalTime = timer > 0 && timer <= 5;
  const isTimeUp = timer === 0 && activeQuestion !== null;
  const timerPercent = Math.min(100, Math.max(0, (timer / Math.max(maxTimer, 1)) * 100));

  const formatQuestionType = (type: string) => {
    if (type === 'pilihan_ganda') return 'Pilihan Ganda';
    if (type === 'clue') return 'Tebak Clue';
    if (type === 'audio') return 'Tebak Audio';
    if (type === 'gambar') return 'Observasi Gambar';
    if (type === 'rebutan') return 'Soal Rebutan';
    if (type === 'lempar') return 'Soal Lempar';
    return 'Soal Wajib';
  };

  const getTypeAccentClass = (type: string) => {
    if (type === 'rebutan') return 'text-rose-400';
    if (type === 'lempar') return 'text-sky-400';
    if (type === 'clue') return 'text-violet-400';
    if (type === 'audio') return 'text-cyan-400';
    if (type === 'pilihan_ganda') return 'text-emerald-400';
    return 'text-amber-400';
  };

  return (
    <div className="h-screen w-screen bg-[#070B12] text-slate-100 flex flex-col font-sans select-none overflow-hidden relative">
      <CelebrationEffects trigger={showConfetti} />

      {/* Subtle Architectural Stage Lighting */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[900px] h-[420px] bg-emerald-500/[0.07] rounded-full blur-[140px]" />
        <div className="absolute bottom-0 right-1/4 w-[600px] h-[360px] bg-amber-500/[0.04] rounded-full blur-[140px]" />
      </div>

      {/* Top Broadcast Header (Single-Row, Clean 3-Zone Hierarchy) */}
      <header className="h-14 bg-[#0B111C]/90 backdrop-blur-md border-b border-slate-800/80 px-5 md:px-6 flex items-center justify-between gap-6 shrink-0 z-30">
        {/* Zone 1: Brand & Session Metadata */}
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center font-display font-black text-slate-950 text-xs shrink-0 shadow-md shadow-emerald-500/20">
            CC
          </div>
          <div className="flex items-baseline gap-3 min-w-0">
            <h1 className="font-display text-base md:text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0">
              Cerdas Cermat Santri
            </h1>
            <div className="hidden md:flex items-center gap-2 text-xs text-slate-400 whitespace-nowrap shrink-0">
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span>Babak: <strong className="text-slate-200 font-semibold">{gameState.gamePhase || 'Persiapan'}</strong></span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span>Ruang: <strong className="font-mono text-emerald-400 uppercase">{roomId}</strong></span>
            </div>
          </div>
        </div>

        {/* Zone 2: Dynamic Stage Event Alert (Only visible during Buzz or Judgment) */}
        <div className="flex items-center justify-center min-w-0">
          <AnimatePresence mode="wait">
            {activeBuzzedGroup ? (
              <motion.div
                key={`buzz-${activeBuzzedGroup.id}`}
                initial={{ opacity: 0, y: -8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.96 }}
                transition={{ duration: 0.18 }}
                className="flex items-center gap-2 bg-amber-400 text-slate-950 px-4 py-1.5 rounded-lg font-display font-black text-xs md:text-sm tracking-wide shadow-lg shadow-amber-500/25 whitespace-nowrap"
              >
                <Zap size={15} className="fill-current shrink-0" />
                <span>BEL: {activeBuzzedGroup.name} Menjawab</span>
              </motion.div>
            ) : gameState.lastJudgment && Date.now() - gameState.lastJudgment.timestamp < 3500 ? (
              <motion.div
                key={gameState.lastJudgment.timestamp}
                initial={{ opacity: 0, y: -8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.96 }}
                transition={{ duration: 0.18 }}
                className={cn(
                  'flex items-center gap-2 px-4 py-1.5 rounded-lg font-display font-black text-xs md:text-sm tracking-wide shadow-lg whitespace-nowrap',
                  gameState.lastJudgment.isCorrect
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-rose-600 text-white'
                )}
              >
                {gameState.lastJudgment.isCorrect ? (
                  <CheckCircle2 size={15} className="shrink-0" />
                ) : (
                  <AlertTriangle size={15} className="shrink-0" />
                )}
                <span className="tabular-nums">
                  {groups.find(g => g.id === gameState.lastJudgment?.groupId)?.name}:{' '}
                  {gameState.lastJudgment.isCorrect
                    ? `Benar (+${gameState.lastJudgment.points} pt)`
                    : `Salah (${gameState.lastJudgment.points} pt)`}
                </span>
                {gameState.lastJudgment.streak && gameState.lastJudgment.streak >= 2 && (
                  <span className="text-[11px] font-mono bg-black/20 px-1.5 py-0.5 rounded">
                    {gameState.lastJudgment.streak}x Streak
                  </span>
                )}
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        {/* Zone 3: Stage Utility Controls & Live Telemetry */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={() => {
              if (!audioEnabled) enableAudio();
              else setAudioEnabled(false);
            }}
            className={cn(
              'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer',
              audioEnabled
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25'
                : 'bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/25'
            )}
          >
            {audioEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
            <span className="hidden sm:inline">{audioEnabled ? 'Audio Aktif' : 'Nyalakan Audio'}</span>
          </button>

          <button
            onClick={toggleFullscreen}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 text-slate-200 border border-slate-700/80 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title={isFullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh'}
          >
            {isFullscreen ? <Minimize size={14} /> : <Maximize size={14} />}
            <span className="hidden xl:inline">{isFullscreen ? 'Keluar' : 'Layar Penuh'}</span>
          </button>

          <div
            className={cn(
              'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap shrink-0',
              isConnected
                ? 'bg-slate-900 border-slate-700/80 text-emerald-400'
                : 'bg-rose-950/60 border-rose-500/40 text-rose-300'
            )}
          >
            {isConnected ? (
              <>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <Wifi size={13} />
                <span className="hidden md:inline">Live</span>
              </>
            ) : (
              <>
                <WifiOff size={13} />
                <span className="hidden md:inline">Terputus</span>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Floating Live Reactions */}
      <div className="fixed bottom-6 right-6 pointer-events-none z-50 flex flex-col gap-2 items-end">
        <AnimatePresence>
          {floatingReactions.map(r => (
            <motion.div
              key={r.id}
              initial={{ opacity: 0, y: 24, scale: 0.8 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -32, scale: 0.85 }}
              transition={{ duration: 0.28 }}
              className="bg-slate-900/95 border border-amber-400/40 backdrop-blur-md px-3.5 py-2 rounded-xl shadow-2xl flex items-center gap-2.5 text-white"
            >
              <span className="text-2xl">{r.emoji}</span>
              <span className="text-xs font-bold text-amber-300">{r.groupName}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Main Single-Frame Projector Grid */}
      <main className="flex-1 p-3 md:p-5 grid grid-cols-12 gap-4 z-10 min-h-0 overflow-hidden">

        {/* Left Column (7/12): The Grand Stage */}
        <section className="col-span-12 lg:col-span-7 flex flex-col min-h-0 h-full">
          <div
            className={cn(
              'flex-1 rounded-2xl border p-5 md:p-7 flex flex-col justify-between relative overflow-hidden shadow-2xl min-h-0 transition-colors duration-200',
              activeBuzzedGroup
                ? 'bg-[#11192B] border-amber-400/70 ring-1 ring-amber-400/30'
                : 'bg-[#0D1422]/95 border-slate-800/90'
            )}
          >
            {/* Subtle Stage Spotlight Wash */}
            <div className="absolute top-0 inset-x-0 h-32 bg-gradient-to-b from-emerald-500/[0.06] to-transparent pointer-events-none" />

            <AnimatePresence mode="wait">
              {gameState.gamePhase === 'Pengumuman' ? (
                <motion.div
                  key="podium"
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  transition={{ duration: 0.25 }}
                  className="h-full w-full relative z-10"
                >
                  <PodiumView groups={groups} />
                </motion.div>
              ) : showSpinStage && gameState.spinWheelState ? (
                <motion.div
                  key={`spin-stage-${gameState.spinWheelState.spinId}`}
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                  className="h-full w-full relative z-10"
                >
                  <ProjectorSpinStage
                    items={gameState.spinWheelState.items}
                    isSpinning={isSpinningLive}
                    liveCategory={liveSpinCategory}
                    prevCategory={prevSpinCategory}
                    nextCategory={nextSpinCategory}
                    targetCategory={gameState.spinWheelState.targetCategory}
                    spinProgress={spinProgress}
                    pointerKick={pointerKick}
                    wheelRef={spinWheelRef}
                    initialRotation={spinRotationRef.current}
                  />
                </motion.div>
              ) : gameState.gamePhase === 'Soal Wajib' && !activeQuestion ? (
                <motion.div
                  key="envelope-selector"
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  transition={{ duration: 0.25 }}
                  className="h-full w-full relative z-10"
                >
                  <EnvelopeSelector
                    questions={gameState.questions}
                    groups={groups}
                    activeTurnGroupId={gameState.activeTurnGroupId}
                    openedEnvelope={gameState.openedEnvelope}
                  />
                </motion.div>
              ) : activeQuestion ? (
                <motion.div
                  key={activeQuestion.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className="flex flex-col h-full justify-between min-h-0 relative z-10"
                >
                  {/* Top Metadata Strip (Clean Unboxed Typography + Points) */}
                  <div className="flex items-start justify-between gap-4 pb-3.5 border-b border-slate-800/90 shrink-0">
                    <div className="flex flex-col gap-1.5 min-w-0">
                      <div className="flex items-center gap-2.5 flex-wrap text-xs md:text-sm font-bold">
                        <span className={cn('uppercase tracking-wider', getTypeAccentClass(activeQuestion.type))}>
                          {formatQuestionType(activeQuestion.type)}
                        </span>
                        {activeQuestion.packet && (
                          <>
                            <span className="text-slate-600" aria-hidden="true">·</span>
                            <span className="text-amber-300">{activeQuestion.packet}</span>
                          </>
                        )}
                        <span className="text-slate-600" aria-hidden="true">·</span>
                        <span className="text-slate-300 font-semibold">
                          {activeQuestion.category || 'Umum'}
                        </span>
                      </div>

                      {/* Turn / Passed / Buzzer Inline Status */}
                      {(activeBuzzedGroup || gameState.activeTurnGroupId || (gameState.passedGroupIds && gameState.passedGroupIds.length > 0)) && (
                        <div className="flex items-center gap-4 flex-wrap text-xs">
                          {activeBuzzedGroup && (
                            <span className="inline-flex items-center gap-1.5 text-amber-300 font-bold">
                              <Zap size={13} className="fill-current" />
                              <span>Penjawab: {activeBuzzedGroup.name}</span>
                            </span>
                          )}
                          {gameState.activeTurnGroupId && (
                            <span className="inline-flex items-center gap-1.5 text-sky-300 font-semibold">
                              <Send size={12} />
                              <span>Giliran: {groups.find(g => g.id === gameState.activeTurnGroupId)?.name}</span>
                            </span>
                          )}
                          {gameState.passedGroupIds && gameState.passedGroupIds.length > 0 && (
                            <span className="inline-flex items-center gap-1.5 text-rose-300 font-semibold">
                              <AlertTriangle size={12} />
                              <span>
                                Dilempar ({gameState.passedGroupIds.map(id => groups.find(g => g.id === id)?.name).filter(Boolean).join(', ')})
                              </span>
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Points Display */}
                    <div className="flex items-baseline gap-1.5 shrink-0 bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-1.5 rounded-xl">
                      <Trophy size={15} className="text-amber-400 self-center mr-0.5" />
                      <span className="font-mono text-xl md:text-2xl font-black text-emerald-400 tabular-nums">
                        +{activeQuestion.type === 'clue'
                          ? Math.max(25, activeQuestion.points - ((gameState.activeClueIndex || 0) * 25))
                          : activeQuestion.points}
                      </span>
                      <span className="text-xs font-bold text-emerald-300/80 uppercase">pt</span>
                    </div>
                  </div>

                  {/* Question Body Center */}
                  <div className="my-auto py-3 text-center flex flex-col items-center justify-center min-h-0 overflow-y-auto px-2">
                    {activeQuestion.type === 'audio' && (
                      <AudioVisualizer audioUrl={activeQuestion.audioUrl} />
                    )}

                    {activeQuestion.questionImage && !revealAnswer && (
                      <StageImage
                        src={activeQuestion.questionImage}
                        alt={`Ilustrasi soal ${activeQuestion.category}`}
                        className="max-h-40 md:max-h-48 w-auto object-contain rounded-xl border border-slate-700/80 shadow-2xl mb-4 bg-slate-900 mx-auto block"
                      />
                    )}

                    <p className="font-display text-2xl md:text-4xl lg:text-[2.65rem] font-extrabold leading-[1.22] text-white tracking-tight text-balance max-w-3xl mb-4">
                      {activeQuestion.text}
                    </p>

                    {/* Multiple Choice Grid */}
                    {activeQuestion.type === 'pilihan_ganda' && activeQuestion.options && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 w-full max-w-2xl mt-1">
                        {activeQuestion.options.map((opt, oIdx) => {
                          const optLetter = opt.trim().charAt(0).toUpperCase();
                          const isCorrect = revealAnswer && (
                            activeQuestion.correctOption === optLetter ||
                            opt.toLowerCase().includes(activeQuestion.answer.toLowerCase())
                          );

                          return (
                            <div
                              key={oIdx}
                              className={cn(
                                'px-4 py-3 rounded-xl border text-left font-bold text-sm md:text-base flex items-center justify-between transition-all',
                                isCorrect
                                  ? 'bg-emerald-950/90 border-emerald-400 text-white shadow-lg ring-1 ring-emerald-400/50'
                                  : revealAnswer
                                  ? 'bg-slate-900/40 border-slate-800/80 text-slate-500 opacity-55'
                                  : 'bg-slate-800/75 border-slate-700/80 text-slate-100'
                              )}
                            >
                              <span className="leading-snug">{opt}</span>
                              {isCorrect && (
                                <CheckCircle2 size={20} className="text-emerald-400 shrink-0 ml-2" />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Stepped Clues */}
                    {activeQuestion.type === 'clue' && activeQuestion.clues && (
                      <div className="flex flex-col gap-2 w-full max-w-2xl mt-1 text-left">
                        {activeQuestion.clues.map((clueItem, cIdx) => {
                          const isUnlocked = cIdx <= (gameState.activeClueIndex || 0);
                          return (
                            <div
                              key={cIdx}
                              className={cn(
                                'px-4 py-2.5 rounded-xl border flex items-center justify-between text-sm transition-all',
                                isUnlocked
                                  ? 'bg-violet-950/50 border-violet-500/45 text-violet-100 font-semibold'
                                  : 'bg-slate-950/50 border-slate-800/80 text-slate-500'
                              )}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                {isUnlocked ? (
                                  <span className="font-mono text-xs font-bold text-violet-300 shrink-0">
                                    #{cIdx + 1}
                                  </span>
                                ) : (
                                  <Lock size={14} className="text-slate-600 shrink-0" />
                                )}
                                <span className="leading-snug">
                                  {isUnlocked ? clueItem : `Petunjuk #${cIdx + 1} masih terkunci`}
                                </span>
                              </div>
                              <span className="text-xs font-mono font-bold text-violet-300 shrink-0 ml-3 tabular-nums">
                                {Math.max(25, 100 - cIdx * 25)} pt
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Answer Reveal Box */}
                    <AnimatePresence>
                      {revealAnswer && (
                        <motion.div
                          initial={{ opacity: 0, y: 14, scale: 0.96 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 10, scale: 0.96 }}
                          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                          className="mt-4 w-full max-w-2xl bg-emerald-950/90 border border-emerald-400/70 text-emerald-50 px-5 py-4 rounded-2xl shadow-2xl"
                        >
                          <div className="text-[11px] font-bold text-emerald-400 uppercase tracking-widest mb-1">
                            Kunci Jawaban Benar
                          </div>
                          <p className="font-display text-xl md:text-3xl font-black text-white text-balance">
                            {activeQuestion.answer}
                          </p>
                          {activeQuestion.answerImage && (
                            <StageImage
                              src={activeQuestion.answerImage}
                              alt="Ilustrasi kunci jawaban"
                              className="max-h-44 md:max-h-52 w-auto object-contain rounded-xl border border-emerald-500/40 shadow-xl mt-3 mx-auto block bg-emerald-950/50"
                            />
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Stage Footer */}
                  <div className="flex items-center justify-between text-xs text-slate-500 pt-3 border-t border-slate-800/90 shrink-0">
                    <span>Musabaqah Cerdas Cermat Santri</span>
                    <span className="font-mono text-slate-400 tabular-nums">Soal #{activeQuestion.id}</span>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="idle"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex flex-col items-center justify-center h-full my-auto text-center px-6 relative z-10"
                >
                  <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center mb-5 text-emerald-400">
                    <BookOpen size={32} />
                  </div>
                  <p className="text-xs font-bold uppercase tracking-widest text-emerald-400 mb-2">
                    Babak {gameState.gamePhase || 'Persiapan'} · {groups.length} Kafilah Bertanding
                  </p>
                  <h2 className="font-display text-3xl md:text-4xl font-black text-white tracking-tight text-balance mb-3">
                    Layar Panggung Siap Digunakan
                  </h2>
                  <p className="text-slate-400 text-sm md:text-base max-w-md leading-relaxed">
                    Menunggu Dewan Juri atau Operator memilih butir soal berikutnya untuk ditampilkan kepada peserta dan hadirin.
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>

        {/* Right Column (5/12): Timer, Category & Live Scoreboard */}
        <aside className="col-span-12 lg:col-span-5 flex flex-col gap-4 min-h-0 h-full">

          {/* Top Widgets Row: Countdown Timer & Spin Wheel Category */}
          <div className="grid grid-cols-2 gap-4 shrink-0 h-36">
            {/* Countdown Timer Card */}
            <div
              className={cn(
                'rounded-2xl p-4 flex flex-col justify-between relative overflow-hidden transition-colors duration-200 border shadow-xl',
                isTimeUp
                  ? 'bg-rose-950/90 border-rose-500/80'
                  : isCriticalTime
                  ? 'bg-rose-950/75 border-rose-500/70'
                  : 'bg-[#0D1422]/95 border-slate-800/90'
              )}
            >
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider">
                <span className="flex items-center gap-1.5 text-slate-400">
                  <Clock size={13} />
                  <span>Waktu</span>
                </span>
                <span
                  className={cn(
                    'inline-flex items-center gap-1 text-[11px] font-bold',
                    isTimeUp
                      ? 'text-rose-300'
                      : isTimerRunning
                      ? 'text-emerald-400'
                      : 'text-slate-400'
                  )}
                >
                  {isTimeUp ? (
                    <>
                      <AlertTriangle size={12} />
                      <span>Habis</span>
                    </>
                  ) : isTimerRunning ? (
                    <>
                      <Play size={11} className="fill-current" />
                      <span>Berjalan</span>
                    </>
                  ) : (
                    <>
                      <Pause size={11} className="fill-current" />
                      <span>Jeda</span>
                    </>
                  )}
                </span>
              </div>

              <div className="flex items-baseline justify-center gap-1.5 my-auto">
                <span
                  className={cn(
                    'font-mono text-5xl md:text-6xl font-extrabold tracking-tight tabular-nums leading-none',
                    isTimeUp || isCriticalTime
                      ? 'text-rose-400'
                      : timer <= 10
                      ? 'text-amber-300'
                      : 'text-white'
                  )}
                >
                  {timer.toString().padStart(2, '0')}
                </span>
                <span className="text-sm font-bold text-slate-400">detik</span>
              </div>

              {/* Timer Progress Track */}
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={cn(
                    'h-full rounded-full transition-all duration-300',
                    isTimeUp || isCriticalTime
                      ? 'bg-rose-500'
                      : timer <= 10
                      ? 'bg-amber-400'
                      : 'bg-emerald-400'
                  )}
                  style={{ width: `${timerPercent}%` }}
                />
              </div>
            </div>

            {/* Spin Wheel Category Card */}
            <div
              className={cn(
                'rounded-2xl border p-4 flex flex-col justify-between relative overflow-hidden shadow-xl transition-colors duration-200',
                isSpinningLive
                  ? 'bg-amber-950/35 border-amber-400/70'
                  : 'bg-[#0D1422]/95 border-slate-800/90'
              )}
            >
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
                <span className="flex items-center gap-1.5 text-amber-400">
                  <Compass size={13} className={isSpinningLive ? 'animate-spin' : ''} />
                  <span>Tema Pilihan</span>
                </span>
                <span
                  className={cn(
                    'text-[11px] font-bold',
                    isSpinningLive
                      ? 'text-amber-300'
                      : spinWheelResult
                      ? 'text-emerald-400'
                      : 'text-slate-500'
                  )}
                >
                  {isSpinningLive ? 'Mengacak' : spinWheelResult ? 'Terpilih' : 'Spin'}
                </span>
              </div>

              <div className="my-auto text-center flex flex-col items-center justify-center px-1">
                {isSpinningLive ? (
                  <div className="flex flex-col items-center w-full">
                    <h4 className="font-display text-base md:text-lg font-black text-amber-300 leading-snug line-clamp-2 text-balance">
                      {liveSpinCategory || 'Memutar…'}
                    </h4>
                  </div>
                ) : (
                  <AnimatePresence mode="wait">
                    {spinWheelResult ? (
                      <motion.div
                        key={spinWheelResult}
                        initial={{ scale: 0.9, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.9, opacity: 0 }}
                        transition={{ duration: 0.22 }}
                        className="flex flex-col items-center"
                      >
                        <h4 className="font-display text-base md:text-lg font-black text-white leading-snug line-clamp-2 text-balance">
                          {spinWheelResult}
                        </h4>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="spin-empty"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="flex flex-col items-center text-slate-500"
                      >
                        <span className="text-xs font-medium">Menunggu putaran roda tema</span>
                      </motion.div>
                    )}
                  </AnimatePresence>
                )}
              </div>

              <div className="text-[11px] text-slate-500 text-center">
                {isSpinningLive ? 'Sinkron real-time dengan operator' : 'Kategori aktif soal'}
              </div>
            </div>
          </div>

          {/* Live Scoreboard & Bar Chart Hub */}
          <div className="flex-1 bg-[#0D1422]/95 rounded-2xl border border-slate-800/90 p-4 md:p-5 flex flex-col shadow-2xl min-h-0 relative overflow-hidden">

            {/* Chart Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-800/90 shrink-0">
              <div className="flex items-center gap-2">
                <BarChart3 size={16} className="text-emerald-400" />
                <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-white">
                  Klasemen & Grafik Skor
                </h3>
              </div>
              <div className="text-xs text-slate-400 truncate max-w-[180px]">
                {leaderGroup ? (
                  <span>
                    Unggul: <strong className="text-amber-300">{leaderGroup.name}</strong>
                  </span>
                ) : (
                  <span>Skor Real-Time</span>
                )}
              </div>
            </div>

            {/* Recharts Container */}
            <div className="flex-1 w-full min-h-0 pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  margin={{ top: 24, right: 12, left: -18, bottom: 2 }}
                >
                  <defs>
                    {GROUP_COLORS.map((c, i) => (
                      <linearGradient key={`grad-${i}`} id={`barGrad-${i}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={c.light} stopOpacity={1} />
                        <stop offset="100%" stopColor={c.dark} stopOpacity={0.9} />
                      </linearGradient>
                    ))}
                    <linearGradient id="buzzedGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#fde047" stopOpacity={1} />
                      <stop offset="100%" stopColor="#f59e0b" stopOpacity={0.95} />
                    </linearGradient>
                  </defs>

                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />

                  <XAxis
                    dataKey="shortName"
                    stroke="#64748b"
                    tick={{ fill: '#e2e8f0', fontSize: 12, fontWeight: 700 }}
                    tickLine={false}
                    axisLine={{ stroke: '#334155' }}
                  />

                  <YAxis
                    stroke="#475569"
                    tick={{ fill: '#64748b', fontSize: 11, fontWeight: 600 }}
                    tickLine={false}
                    axisLine={{ stroke: '#334155' }}
                    domain={[0, (dataMax: number) => Math.max(dataMax + 50, 150)]}
                    allowDecimals={false}
                  />

                  <Bar
                    dataKey="score"
                    radius={[8, 8, 0, 0]}
                    isAnimationActive={true}
                    animationDuration={500}
                    animationEasing="ease-out"
                  >
                    <LabelList
                      dataKey="score"
                      position="top"
                      fill="#ffffff"
                      fontSize={14}
                      fontWeight={800}
                      formatter={(val: number) => `${val}`}
                    />
                    {chartData.map((entry, index) => (
                      <Cell
                        key={`cell-${entry.id}`}
                        fill={entry.isBuzzed ? 'url(#buzzedGrad)' : `url(#barGrad-${index % GROUP_COLORS.length})`}
                        stroke={entry.isBuzzed ? '#fef08a' : entry.lightColor}
                        strokeWidth={entry.isBuzzed ? 2 : 1}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Bottom Group Scoreboard Cards */}
            <div
              className="grid gap-1.5 pt-3 border-t border-slate-800/90 shrink-0 mt-1"
              style={{
                gridTemplateColumns: `repeat(${groups.length > 5 ? 6 : Math.max(groups.length, 1)}, minmax(0, 1fr))`
              }}
            >
              {groups.map((g, idx) => {
                const isLeader = g.score === highestScore && g.score > 0;
                const isBuzzed = buzzedGroupId === g.id;
                const color = GROUP_COLORS[idx % GROUP_COLORS.length];
                const rank = sortedGroups.findIndex(sg => sg.id === g.id) + 1;

                return (
                  <div
                    key={g.id}
                    className={cn(
                      'px-2 py-1.5 rounded-xl border text-center transition-all flex flex-col justify-between gap-0.5',
                      isBuzzed
                        ? 'bg-amber-500/15 border-amber-400 ring-1 ring-amber-400/50'
                        : isLeader
                        ? 'bg-slate-800/90 border-amber-500/45'
                        : 'bg-slate-900/80 border-slate-800'
                    )}
                  >
                    <div className="flex items-center justify-center gap-1 text-[11px]">
                      {isLeader ? (
                        <Award size={12} className="text-amber-400 shrink-0" />
                      ) : (
                        <span className="font-mono text-[10px] text-slate-500">#{rank}</span>
                      )}
                      <span className="font-bold text-slate-200 truncate">{g.name}</span>
                    </div>

                    <div className="flex items-center justify-center gap-1.5">
                      <span
                        className="font-mono text-base md:text-lg font-black tabular-nums leading-none"
                        style={{ color: isBuzzed ? '#fbbf24' : color.light }}
                      >
                        {g.score}
                      </span>

                      {g.streak !== undefined && g.streak >= 2 && (
                        <span className="text-[10px] font-mono font-bold text-rose-400 inline-flex items-center gap-0.5">
                          <Flame size={10} className="fill-rose-400" />
                          {g.streak}
                        </span>
                      )}

                      {g.reaction && Date.now() - g.reaction.timestamp < 4000 && (
                        <span className="text-sm leading-none" title="Reaksi Peserta">
                          {g.reaction.emoji}
                        </span>
                      )}
                    </div>

                    {gameState.groupBets && gameState.groupBets[g.id] !== undefined && (
                      <div className="text-[10px] font-mono font-semibold text-amber-300/90 tabular-nums">
                        Taruhan: {gameState.groupBets[g.id]}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}
