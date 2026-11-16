import React, { useEffect, useState } from 'react';
import { WifiOff, ServerCrash } from 'lucide-react';
import { socket } from '../lib/socket';

export default function ConnectionWarning({ dark = false }: { dark?: boolean }) {
  const [showHint, setShowHint] = useState(false);

  useEffect(() => {
    const onConnectError = () => setShowHint(true);
    const onConnect = () => setShowHint(false);

    socket.on('connect_error', onConnectError);
    socket.on('connect', onConnect);

    const timer = setTimeout(() => {
      if (!socket.connected) setShowHint(true);
    }, 4500);

    return () => {
      clearTimeout(timer);
      socket.off('connect_error', onConnectError);
      socket.off('connect', onConnect);
    };
  }, []);

  if (!showHint) return null;

  return (
    <div
      className={
        dark
          ? 'mt-5 max-w-lg rounded-2xl border border-amber-500/40 bg-amber-950/50 p-4 text-left text-xs text-amber-100 shadow-lg'
          : 'mt-5 max-w-lg rounded-2xl border border-amber-300 bg-amber-50 p-4 text-left text-xs text-amber-900 shadow-sm'
      }
    >
      <div className="flex items-start gap-2.5">
        {dark ? (
          <ServerCrash size={18} className="text-amber-400 shrink-0 mt-0.5" />
        ) : (
          <WifiOff size={18} className="text-amber-600 shrink-0 mt-0.5" />
        )}
        <div className="space-y-1.5 leading-relaxed">
          <p className="font-bold">
            Server real-time (Socket.IO) belum merespons
          </p>
          <p className={dark ? 'text-amber-200/80' : 'text-amber-800'}>
            Aplikasi ini membutuhkan backend <code className="font-mono font-semibold">server.ts</code> yang aktif agar kode ruangan antar perangkat dapat tersambung. Jika di-deploy ke <strong>Vercel</strong> saja (tanpa backend Node.js), WebSocket tidak akan berjalan.
          </p>
          <p className={dark ? 'text-amber-200/80' : 'text-amber-800'}>
            Solusi: Deploy lengkap ke <strong>Render / Railway / VPS</strong> (<code className="font-mono">npm run build && npm start</code>), atau atur <code className="font-mono">VITE_SOCKET_URL</code> di Vercel ke URL backend Node.js Anda.
          </p>
        </div>
      </div>
    </div>
  );
}
