import express from 'express';
import path from 'path';
import fs from 'fs';
import os from 'os';
import JSZip from 'jszip';
import { createServer as createViteServer } from 'vite';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { DEFAULT_QUESTIONS } from './src/data/defaultQuestions';

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });
  
  const httpServer = createServer(app);
  const io = new Server(httpServer, { maxHttpBufferSize: 1e7, 
    cors: {
      origin: "*",
      methods: ["GET", "POST"]
    }
  });

  // Dedicated endpoint for downloading source code zip (packages live workspace files on the fly)
  app.get('/api/download-zip', async (req, res) => {
    try {
      const zip = new JSZip();
      const rootDir = process.cwd();

      function addDirToZip(dirPath: string) {
        const items = fs.readdirSync(dirPath);
        for (const item of items) {
          if (item === 'node_modules' || item === 'dist' || item === '.git' || item === '.aistudio' || item === 'bun.lock') continue;
          const fullPath = path.join(dirPath, item);
          const relPath = path.relative(rootDir, fullPath).replace(/\\/g, '/');
          const stat = fs.statSync(fullPath);
          if (stat.isDirectory()) {
            addDirToZip(fullPath);
          } else if (stat.isFile()) {
            if (item.endsWith('.zip')) continue;
            const content = fs.readFileSync(fullPath);
            zip.file(relPath, content);
          }
        }
      }

      addDirToZip(rootDir);

      const buffer = await zip.generateAsync({
        type: 'nodebuffer',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 }
      });

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="cerdas-cermat-app.zip"');
      res.setHeader('Content-Length', buffer.length.toString());
      res.send(buffer);
    } catch (err) {
      console.error('Error generating live zip:', err);
      if (!res.headersSent) {
        res.status(500).send('Gagal mengunduh file zip');
      }
    }
  });

  const generateDefaultState = () => ({
    groups: [
      { id: 'g1', name: 'Kelompok 1', score: 0 },
      { id: 'g2', name: 'Kelompok 2', score: 0 },
      { id: 'g3', name: 'Kelompok 3', score: 0 },
    ],
    questions: DEFAULT_QUESTIONS.map(q => ({ ...q })),
    activeQuestion: null,
    timer: 0,
    isTimerRunning: false,
    buzzerEnabled: false,
    buzzedGroupId: null,
    spinWheelResult: null,
    spinWheelState: null as any,
    revealAnswer: false,
    customCategories: [] as string[],
    gamePhase: 'Persiapan',
    activeTurnGroupId: null as string | null,
    passedGroupIds: [] as string[],
    openedEnvelope: null as string | null,
    activeClueIndex: 0,
    groupBets: {} as Record<string, number>,
    soundTrigger: null as { sound: string; timestamp: number } | null,
    usedQuestionIds: [] as string[],
  });

  // Stores gameState per room code
  const rooms = new Map<string, any>();
  const timerIntervals = new Map<string, NodeJS.Timeout>();
  const spinTimeouts = new Map<string, NodeJS.Timeout>();
  const normalizeRoomId = (id: string | null | undefined): string => {
    if (!id || typeof id !== 'string') return 'DEFAULT';
    const clean = id.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '-');
    return clean || 'DEFAULT';
  };

  const getGameState = (roomId: string) => {
    const norm = normalizeRoomId(roomId);
    if (!rooms.has(norm)) {
      rooms.set(norm, generateDefaultState());
    }
    return rooms.get(norm);
  };

  io.on('connection', (socket) => {
    console.log('User connected:', socket.id);
    let currentRoom: string | null = null;

    socket.on('joinRoom', (rawRoomId: string) => {
      const roomId = normalizeRoomId(rawRoomId);
      if (currentRoom) {
        socket.leave(currentRoom);
      }
      currentRoom = roomId;
      socket.join(roomId);
      console.log(`Socket ${socket.id} joined room: ${roomId}`);
      
      const gameState = getGameState(roomId);
      socket.emit('gameState', gameState);
    });
    
    socket.on('requestGameState', (rawRoomId?: string) => {
      const roomToQuery = normalizeRoomId(rawRoomId || currentRoom);
      if (!currentRoom && roomToQuery) {
        currentRoom = roomToQuery;
        socket.join(roomToQuery);
        console.log(`Socket ${socket.id} auto-joined room on requestGameState: ${roomToQuery}`);
      }
      socket.emit('gameState', getGameState(roomToQuery));
    });

    // Admin Actions
    socket.on('admin:updateGroups', (groups) => {
      if (!currentRoom) return;
      const gameState = getGameState(currentRoom);
      gameState.groups = groups;
      const validIds = new Set((Array.isArray(groups) ? groups : []).map((g: any) => g.id));
      if (gameState.activeTurnGroupId && !validIds.has(gameState.activeTurnGroupId)) {
        gameState.activeTurnGroupId = null;
      }
      if (gameState.buzzedGroupId && !validIds.has(gameState.buzzedGroupId)) {
        gameState.buzzedGroupId = null;
      }
      if (Array.isArray(gameState.passedGroupIds)) {
        gameState.passedGroupIds = gameState.passedGroupIds.filter((id: string) => validIds.has(id));
      }
      io.to(currentRoom).emit('gameState', gameState);
    });

    socket.on('admin:updateQuestions', (questions) => {
      if (!currentRoom) return;
      const gameState = getGameState(currentRoom);
      gameState.questions = questions;
      io.to(currentRoom).emit('gameState', gameState);
    });

    
    socket.on('admin:setGamePhase', (phase) => {
      if (!currentRoom) return;
      const gameState = getGameState(currentRoom);
      gameState.gamePhase = phase;
      io.to(currentRoom).emit('gameState', gameState);
    });

    socket.on('admin:setActiveQuestion', (payload) => {
      if (!currentRoom) return;
      const gameState = getGameState(currentRoom);
      
      let q = payload;
      let dur = 30;
      let autoStart = false;
      if (payload && payload.question !== undefined) {
         q = payload.question;
         dur = typeof payload.duration === 'number' && payload.duration > 0 ? payload.duration : 30;
         autoStart = payload.autoStart === true;
      }
      gameState.activeQuestion = q;
      gameState.buzzedGroupId = null;
      gameState.passedGroupIds = [];
      gameState.activeClueIndex = 0;
      gameState.timer = q ? dur : 0; 
      gameState.buzzerEnabled = false;
      gameState.revealAnswer = false;
      
      if (timerIntervals.has(currentRoom)) {
        clearInterval(timerIntervals.get(currentRoom));
        timerIntervals.delete(currentRoom);
      }

      if (autoStart && q && dur > 0) {
        gameState.isTimerRunning = true;
        io.to(currentRoom).emit('gameState', gameState);
        
        const interval = setInterval(() => {
          if (gameState.timer > 0) {
            gameState.timer -= 1;
            io.to(currentRoom).emit('timerUpdate', gameState.timer);
          } else {
            clearInterval(timerIntervals.get(currentRoom));
            timerIntervals.delete(currentRoom);
            gameState.isTimerRunning = false;
            gameState.buzzerEnabled = false;
            io.to(currentRoom).emit('gameState', gameState);
          }
        }, 1000);
        timerIntervals.set(currentRoom, interval);
      } else {
        gameState.isTimerRunning = false;
        io.to(currentRoom).emit('gameState', gameState);
      }
    });

    socket.on('admin:revealAnswer', (reveal) => {
      if (!currentRoom) return;
      const gameState = getGameState(currentRoom);
      gameState.revealAnswer = reveal;
      if (reveal && gameState.activeQuestion) {
        if (!gameState.usedQuestionIds) gameState.usedQuestionIds = [];
        if (!gameState.usedQuestionIds.includes(gameState.activeQuestion.id)) {
          gameState.usedQuestionIds.push(gameState.activeQuestion.id);
        }
      }
      io.to(currentRoom).emit('gameState', gameState);
    });

    socket.on('admin:setTimer', (seconds) => {
       if (!currentRoom) return;
       const gameState = getGameState(currentRoom);
       gameState.timer = seconds;
       io.to(currentRoom).emit('gameState', gameState);
    });

    socket.on('admin:startTimer', () => {
      if (!currentRoom) return;
      const gameState = getGameState(currentRoom);
      if (!gameState.isTimerRunning && gameState.timer > 0) {
        gameState.isTimerRunning = true;
        io.to(currentRoom).emit('gameState', gameState);
        
        const interval = setInterval(() => {
          if (gameState.timer > 0) {
            gameState.timer -= 1;
            io.to(currentRoom).emit('timerUpdate', gameState.timer);
          } else {
            clearInterval(timerIntervals.get(currentRoom));
            timerIntervals.delete(currentRoom);
            gameState.isTimerRunning = false;
            gameState.buzzerEnabled = false;
            io.to(currentRoom).emit('gameState', gameState);
          }
        }, 1000);
        timerIntervals.set(currentRoom, interval);
      }
    });

    socket.on('admin:pauseTimer', () => {
       if (!currentRoom) return;
       const gameState = getGameState(currentRoom);
       if (timerIntervals.has(currentRoom)) {
         clearInterval(timerIntervals.get(currentRoom));
         timerIntervals.delete(currentRoom);
       }
       gameState.isTimerRunning = false;
       io.to(currentRoom).emit('gameState', gameState);
    });

    socket.on('admin:resetBuzzer', () => {
      if (!currentRoom) return;
      const gameState = getGameState(currentRoom);
      gameState.buzzedGroupId = null;
      gameState.buzzerEnabled = true;
      io.to(currentRoom).emit('gameState', gameState);
    });

    socket.on('admin:enableBuzzer', (enabled) => {
      if (!currentRoom) return;
      const gameState = getGameState(currentRoom);
      gameState.buzzerEnabled = enabled;
      if (!enabled) gameState.buzzedGroupId = null;
      io.to(currentRoom).emit('gameState', gameState);
    });

    socket.on('admin:updateScore', ({ groupId, delta }) => {
       if (!currentRoom) return;
       const gameState = getGameState(currentRoom);
       const group = gameState.groups.find((g: any) => g.id === groupId);
       if (group) {
         group.score += delta;
         io.to(currentRoom).emit('gameState', gameState);
       }
    });
    
    socket.on('admin:startSpinWheel', (payload?: { items?: string[]; durationMs?: number }) => {
       if (!currentRoom) return;
       const roomToEmit = currentRoom;
       const gameState = getGameState(roomToEmit);

       if (spinTimeouts.has(roomToEmit)) {
         clearTimeout(spinTimeouts.get(roomToEmit));
         spinTimeouts.delete(roomToEmit);
       }

       const rawItems = Array.isArray(payload?.items) && payload.items.length > 0
         ? payload.items.map(s => String(s).trim()).filter(Boolean)
         : Array.from(new Set([
             ...gameState.questions.map((q: any) => q.category || 'Umum'),
             ...(gameState.customCategories || []),
           ]));

       const wheelItems = rawItems.length === 0
         ? ['Kosong', 'Kosong', 'Kosong', 'Kosong']
         : rawItems.length < 4
         ? [...rawItems, ...rawItems, ...rawItems, ...rawItems].slice(0, 8)
         : rawItems;

       const targetIndex = Math.floor(Math.random() * wheelItems.length);
       const targetCategory = wheelItems[targetIndex];
       const durationMs = typeof payload?.durationMs === 'number' && payload.durationMs >= 1500
         ? payload.durationMs
         : 5200;

       const spinId = `spin_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

       gameState.spinWheelState = {
         isSpinning: true,
         items: wheelItems,
         targetIndex,
         targetCategory,
         durationMs,
         startedAt: Date.now(),
         spinId,
       };

       io.to(roomToEmit).emit('gameState', gameState);

       const timeout = setTimeout(() => {
         spinTimeouts.delete(roomToEmit);
         const latestState = getGameState(roomToEmit);
         if (latestState.spinWheelState?.spinId === spinId) {
           latestState.spinWheelState = {
             ...latestState.spinWheelState,
             isSpinning: false,
           };
           latestState.spinWheelResult = targetCategory;
           io.to(roomToEmit).emit('gameState', latestState);
         }
       }, durationMs);

       spinTimeouts.set(roomToEmit, timeout);
    });

    socket.on('admin:spinWheel', (result) => {
       if (!currentRoom) return;
       const gameState = getGameState(currentRoom);
       if (result === null && spinTimeouts.has(currentRoom)) {
         clearTimeout(spinTimeouts.get(currentRoom));
         spinTimeouts.delete(currentRoom);
       }
       gameState.spinWheelResult = result;
       if (result === null) {
         gameState.spinWheelState = null;
       }
       io.to(currentRoom).emit('gameState', gameState);
    });

    socket.on('admin:updateCustomCategories', (categories) => {
       if (!currentRoom) return;
       const gameState = getGameState(currentRoom);
       gameState.customCategories = categories;
       io.to(currentRoom).emit('gameState', gameState);
    });

    socket.on('admin:forceBuzz', (groupId) => {
       if (!currentRoom) return;
       const gameState = getGameState(currentRoom);
       gameState.buzzedGroupId = groupId;
       gameState.buzzerEnabled = false;
       
       if (timerIntervals.has(currentRoom)) {
         clearInterval(timerIntervals.get(currentRoom));
         timerIntervals.delete(currentRoom);
       }
       gameState.isTimerRunning = false;
       io.to(currentRoom).emit('gameState', gameState);
       
       if (groupId) {
         io.to(currentRoom).emit('buzzed', groupId);
         io.to(currentRoom).emit('sound', 'buzzer');
       }
    });

    socket.on('admin:setActiveTurnGroup', (groupId) => {
      if (!currentRoom) return;
      const gameState = getGameState(currentRoom);
      gameState.activeTurnGroupId = groupId;
      gameState.passedGroupIds = [];
      io.to(currentRoom).emit('gameState', gameState);
    });

    socket.on('admin:passQuestion', (payload) => {
      if (!currentRoom) return;
      const gameState = getGameState(currentRoom);
      const fromGroupId = payload?.fromGroupId || gameState.buzzedGroupId || gameState.activeTurnGroupId;
      if (fromGroupId) {
        const passed = new Set(gameState.passedGroupIds || []);
        passed.add(fromGroupId);
        gameState.passedGroupIds = Array.from(passed);
      }
      gameState.buzzedGroupId = null;
      gameState.buzzerEnabled = true;
      
      if (payload?.toGroupId) {
        gameState.activeTurnGroupId = payload.toGroupId;
      }
      
      if (typeof payload?.timer === 'number' && payload.timer > 0) {
        gameState.timer = payload.timer;
        gameState.isTimerRunning = true;
        if (timerIntervals.has(currentRoom)) {
          clearInterval(timerIntervals.get(currentRoom));
          timerIntervals.delete(currentRoom);
        }
        const interval = setInterval(() => {
          if (gameState.timer > 0) {
            gameState.timer -= 1;
            io.to(currentRoom).emit('timerUpdate', gameState.timer);
          } else {
            clearInterval(timerIntervals.get(currentRoom));
            timerIntervals.delete(currentRoom);
            gameState.isTimerRunning = false;
            gameState.buzzerEnabled = false;
            io.to(currentRoom).emit('gameState', gameState);
          }
        }, 1000);
        timerIntervals.set(currentRoom, interval);
      }
      
      io.to(currentRoom).emit('gameState', gameState);
      io.to(currentRoom).emit('sound', 'wrong');
    });

    socket.on('admin:openEnvelope', (packetName) => {
      if (!currentRoom) return;
      const gameState = getGameState(currentRoom);
      gameState.openedEnvelope = packetName;
      io.to(currentRoom).emit('gameState', gameState);
      io.to(currentRoom).emit('sound', 'envelope');
    });

    socket.on('admin:nextClue', () => {
      if (!currentRoom) return;
      const gameState = getGameState(currentRoom);
      const maxClueIdx = Math.max(0, (gameState.activeQuestion?.clues?.length || 1) - 1);
      gameState.activeClueIndex = Math.min(maxClueIdx, (gameState.activeClueIndex || 0) + 1);
      io.to(currentRoom).emit('gameState', gameState);
      io.to(currentRoom).emit('sound', 'clue');
    });

    socket.on('admin:setGroupBet', ({ groupId, amount, bet }: any) => {
      if (!currentRoom) return;
      const actualAmount = typeof amount === 'number' ? amount : (typeof bet === 'number' ? bet : 0);
      const gameState = getGameState(currentRoom);
      gameState.groupBets = { ...(gameState.groupBets || {}), [groupId]: actualAmount };
      io.to(currentRoom).emit('gameState', gameState);
    });

    socket.on('admin:triggerSound', (soundName) => {
      if (!currentRoom) return;
      io.to(currentRoom).emit('sound', soundName);
    });

    socket.on('admin:judgeAnswer', ({ groupId, isCorrect, points, deductPoints }) => {
      if (!currentRoom) return;
      const gameState = getGameState(currentRoom);
      const targetGroup = gameState.groups.find((g: any) => g.id === groupId);
      if (targetGroup) {
        if (isCorrect) {
          targetGroup.streak = (targetGroup.streak || 0) + 1;
          const streakBonus = targetGroup.streak >= 3 ? 25 : 0; // +25 bonus for 3+ consecutive correct
          const totalPointsAwarded = points + streakBonus;
          targetGroup.score += totalPointsAwarded;

          gameState.lastJudgment = {
            groupId,
            isCorrect: true,
            points: totalPointsAwarded,
            streak: targetGroup.streak,
            timestamp: Date.now()
          };

          io.to(currentRoom).emit('sound', targetGroup.streak >= 3 ? 'applause' : 'correct');
        } else {
          targetGroup.streak = 0; // reset streak on wrong answer
          if (typeof deductPoints === 'number' && deductPoints > 0) {
            targetGroup.score = Math.max(0, targetGroup.score - deductPoints);
          }
          gameState.lastJudgment = {
            groupId,
            isCorrect: false,
            points: -(deductPoints || 0),
            streak: 0,
            timestamp: Date.now()
          };
          io.to(currentRoom).emit('sound', 'wrong');
        }
      }
      // Automatically record active question as used
      if (gameState.activeQuestion) {
        if (!gameState.usedQuestionIds) gameState.usedQuestionIds = [];
        if (!gameState.usedQuestionIds.includes(gameState.activeQuestion.id)) {
          gameState.usedQuestionIds.push(gameState.activeQuestion.id);
        }
      }
      io.to(currentRoom).emit('gameState', gameState);
    });

    socket.on('admin:toggleQuestionUsed', (questionId) => {
      if (!currentRoom || !questionId) return;
      const gameState = getGameState(currentRoom);
      if (!gameState.usedQuestionIds) gameState.usedQuestionIds = [];
      const index = gameState.usedQuestionIds.indexOf(questionId);
      if (index >= 0) {
        gameState.usedQuestionIds.splice(index, 1);
      } else {
        gameState.usedQuestionIds.push(questionId);
      }
      io.to(currentRoom).emit('gameState', gameState);
    });

    socket.on('admin:resetUsedQuestions', () => {
      if (!currentRoom) return;
      const gameState = getGameState(currentRoom);
      gameState.usedQuestionIds = [];
      io.to(currentRoom).emit('gameState', gameState);
    });

    // Participant Reaction Emojis (Live Cheering / Expression)
    socket.on('participant:reaction', ({ groupId, emoji, text }) => {
      if (!currentRoom || !groupId) return;
      const gameState = getGameState(currentRoom);
      const group = gameState.groups.find((g: any) => g.id === groupId);
      if (group) {
        group.reaction = {
          emoji: emoji || '🔥',
          text: text || '',
          timestamp: Date.now()
        };
        io.to(currentRoom).emit('gameState', gameState);
        io.to(currentRoom).emit('participantReaction', {
          groupId,
          groupName: group.name,
          emoji: emoji || '🔥',
          text: text || ''
        });
      }
    });

    // Participant Actions
    socket.on('participant:buzz', (groupId) => {
       if (!currentRoom) return;
       const gameState = getGameState(currentRoom);
       if (gameState.buzzerEnabled && !gameState.buzzedGroupId) {
          gameState.buzzedGroupId = groupId;
          gameState.buzzerEnabled = false;
          
          if (timerIntervals.has(currentRoom)) {
            clearInterval(timerIntervals.get(currentRoom));
            timerIntervals.delete(currentRoom);
          }
          gameState.isTimerRunning = false;
          io.to(currentRoom).emit('gameState', gameState);
          io.to(currentRoom).emit('buzzed', groupId);
       }
    });

    socket.on('disconnect', () => {
      console.log('User disconnected:', socket.id);
    });
  });

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`\n==================================================`);
    console.log(`  CERDAS CERMAT SANTRI - SERVER SIAP DIGUNAKAN`);
    console.log(`==================================================`);
    console.log(`- Akses Lokal Laptop ini: http://localhost:${PORT}`);
    
    let foundLan = false;
    try {
      const interfaces = os.networkInterfaces();
      for (const devName in interfaces) {
        const iface = interfaces[devName];
        if (!iface) continue;
        for (const alias of iface) {
          // In Node.js, family can be 'IPv4' or number 4
          const familyStr = String(alias.family);
          const isIpv4 = familyStr === 'IPv4' || familyStr === '4';
          if (isIpv4 && !alias.internal) {
            console.log(`- Akses Perangkat Lain (HP/Laptop Lain): http://${alias.address}:${PORT}`);
            foundLan = true;
          }
        }
      }
    } catch (e) {
      console.error(e);
    }

    if (!foundLan) {
      console.log(`- Tip: Sambungkan laptop ini ke Wi-Fi / Hotspot.`);
      console.log(`- Cek IP di Windows: Buka CMD baru -> ketik 'ipconfig' (lihat IPv4 Address, cth: 192.168.1.X)`);
      console.log(`- Perangkat lain buka di browser: http://[IPv4-Laptop-Anda]:${PORT}`);
    }
    console.log(`==================================================\n`);
  });
}

startServer();
