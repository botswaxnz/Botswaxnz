import React from 'react';
import { useSocket } from '../context/SocketContext';
import { Terminal, Activity } from 'lucide-react';

export const LogsPage: React.FC = () => {
  const { logs } = useSocket();

  return (
    <div className="space-y-6 sm:space-y-8 animate-fadeIn max-w-6xl mx-auto">
      <div className="bg-gradient-to-r from-zinc-900 via-zinc-900 to-black p-6 sm:p-8 rounded-3xl border border-zinc-800 shadow-[0_0_50px_rgba(0,0,0,0.9),0_0_30px_rgba(148,163,184,0.1)] relative overflow-hidden flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="absolute right-0 top-0 w-96 h-96 bg-zinc-700/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="relative z-10">
          <div className="inline-flex items-center space-x-2 bg-zinc-800 border border-zinc-700 px-3.5 py-1.5 rounded-full text-zinc-300 text-xs font-bold mb-3 shadow-[0_0_15px_rgba(255,255,255,0.1)]">
            <Activity className="w-3.5 h-3.5 text-zinc-300 animate-pulse" />
            <span>Live Diagnostics</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">Realtime Bot Logs</h2>
          <p className="text-zinc-400 text-sm mt-1">Pantau aktivitas pesan, error, dan koneksi Baileys secara langsung.</p>
        </div>
        <div className="flex items-center space-x-2 text-xs font-bold text-zinc-200 bg-zinc-800 border border-zinc-700 px-4 py-2.5 rounded-2xl relative z-10 shadow-lg">
          <Terminal className="w-4 h-4" />
          <span>{logs.length} Log Entries</span>
        </div>
      </div>

      <div className="bg-zinc-900/90 backdrop-blur-2xl border border-zinc-800 rounded-3xl p-6 sm:p-8 shadow-[0_20px_50px_rgba(0,0,0,0.9)]">
        <div className="space-y-3 max-h-[600px] overflow-y-auto pr-2 font-mono">
          {logs.map(log => (
            <div key={log.id} className="bg-black border border-zinc-800 rounded-2xl px-5 py-4 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-inner hover:border-zinc-700 transition-colors">
              <div className="flex items-center space-x-3 overflow-hidden">
                <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider ${
                  log.level === 'ERROR' ? 'bg-zinc-900 text-red-400 border border-red-900 shadow-[0_0_15px_rgba(239,68,68,0.3)]' :
                  log.level === 'WARN' ? 'bg-zinc-900 text-amber-300 border border-amber-900 shadow-[0_0_15px_rgba(245,158,11,0.3)]' :
                  'bg-zinc-900 text-zinc-200 border border-zinc-700 shadow-[0_0_15px_rgba(255,255,255,0.2)]'
                }`}>
                  {log.level}
                </span>
                <span className="text-zinc-300 truncate">{log.message}</span>
              </div>
              <span className="text-zinc-500 text-[11px] flex-shrink-0 self-end sm:self-center">{new Date(log.timestamp).toLocaleTimeString()}</span>
            </div>
          ))}
          {logs.length === 0 && (
            <p className="text-xs text-zinc-500 text-center py-12">Belum ada log tercatat.</p>
          )}
        </div>
      </div>
    </div>
  );
};
