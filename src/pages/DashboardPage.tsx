import React, { useState } from 'react';
import { useSocket } from '../context/SocketContext';
import { Wifi, RefreshCw, LogOut, Shield, Zap, Server, Terminal, CheckCircle2, Activity, HardDrive } from 'lucide-react';

export const DashboardPage: React.FC = () => {
  const { botStatus, logs } = useSocket();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const handleRestart = async () => {
    if (!confirm('Apakah kamu yakin ingin merestart bot?')) return;
    setLoading(true);
    const res = await fetch('/api/bot/restart', { method: 'POST' });
    const data = await res.json();
    setMessage(data.message || 'Bot direstart');
    setLoading(false);
  };

  const handleLogoutSession = async () => {
    if (!confirm('Apakah kamu yakin ingin menghapus sesi bot? Kamu harus pairing ulang.')) return;
    setLoading(true);
    const res = await fetch('/api/bot/logout', { method: 'POST' });
    const data = await res.json();
    setMessage(data.message || 'Sesi dihapus');
    setLoading(false);
  };

  const uptimeHours = Math.floor(botStatus.uptime / 3600);
  const uptimeMinutes = Math.floor((botStatus.uptime % 3600) / 60);

  return (
    <div className="space-y-6 sm:space-y-8 animate-fadeIn">
      {/* Header banner */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 bg-gradient-to-r from-zinc-900 via-zinc-900 to-black p-6 sm:p-10 rounded-3xl border border-zinc-800 shadow-[0_0_50px_rgba(0,0,0,0.9),0_0_30px_rgba(148,163,184,0.1)] relative overflow-hidden">
        <div className="absolute right-0 top-0 w-96 h-96 bg-zinc-700/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="relative z-10">
          <div className="inline-flex items-center space-x-2 bg-zinc-800 border border-zinc-700 px-3.5 py-1.5 rounded-full text-zinc-300 text-xs font-bold mb-3 shadow-[0_0_15px_rgba(255,255,255,0.1)]">
            <Activity className="w-3.5 h-3.5 animate-pulse text-zinc-300" />
            <span>System Status: Operational</span>
          </div>
          <h2 className="text-2xl sm:text-4xl font-black text-white tracking-tight drop-shadow-md">Dashboard Overview</h2>
          <p className="text-zinc-400 text-sm mt-2 max-w-xl">Monitoring real-time, kontrol sesi Baileys WhatsApp, dan log sistem.</p>
        </div>
        <div className="flex flex-wrap items-center gap-4 relative z-10">
          <button
            onClick={handleRestart}
            disabled={loading}
            className="flex items-center space-x-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-100 px-6 py-3.5 rounded-2xl text-sm font-bold border border-zinc-700 transition-all shadow-[0_0_20px_rgba(0,0,0,0.8)] hover:shadow-[0_0_25px_rgba(255,255,255,0.2)] hover:border-zinc-500 group"
          >
            <RefreshCw className={`w-4 h-4 text-zinc-300 group-hover:rotate-180 transition-transform ${loading ? 'animate-spin' : ''}`} />
            <span>Restart Bot</span>
          </button>
          <button
            onClick={handleLogoutSession}
            disabled={loading}
            className="flex items-center space-x-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 px-6 py-3.5 rounded-2xl text-sm font-bold border border-zinc-700 transition-all shadow-[0_0_20px_rgba(0,0,0,0.8)] hover:shadow-[0_0_25px_rgba(244,63,94,0.2)] group"
          >
            <LogOut className="w-4 h-4 text-zinc-400 group-hover:-translate-x-1 transition-transform" />
            <span>Hapus Sesi</span>
          </button>
        </div>
      </div>

      {message && (
        <div className="bg-zinc-900 border border-zinc-700 text-zinc-200 px-6 py-4 rounded-2xl text-sm flex items-center space-x-3 shadow-[0_0_30px_rgba(255,255,255,0.15)] animate-bounce">
          <CheckCircle2 className="w-5 h-5 flex-shrink-0 text-zinc-300" />
          <span className="font-bold">{message}</span>
        </div>
      )}

      {/* Stats Grid Auto-scale */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-zinc-900/90 backdrop-blur-2xl border border-zinc-800 rounded-3xl p-6 shadow-[0_10px_30px_rgba(0,0,0,0.9)] hover:border-zinc-600 hover:shadow-[0_0_35px_rgba(148,163,184,0.2)] transition-all duration-300 group">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-black text-zinc-400 uppercase tracking-wider">Status Koneksi</span>
            <div className={`p-3 rounded-2xl shadow-lg transition-transform group-hover:scale-110 ${botStatus.status === 'open' ? 'bg-zinc-800 text-zinc-200 border border-zinc-600 shadow-[0_0_15px_rgba(255,255,255,0.2)]' : 'bg-zinc-900 text-zinc-400 border border-zinc-800'}`}>
              <Wifi className="w-6 h-6" />
            </div>
          </div>
          <p className="text-2xl font-black text-white capitalize tracking-tight">{botStatus.status}</p>
          <p className="text-xs text-zinc-400 mt-1 font-mono">{botStatus.phone ? `+${botStatus.phone}` : 'Belum terhubung'}</p>
        </div>

        <div className="bg-zinc-900/90 backdrop-blur-2xl border border-zinc-800 rounded-3xl p-6 shadow-[0_10px_30px_rgba(0,0,0,0.9)] hover:border-zinc-600 hover:shadow-[0_0_35px_rgba(148,163,184,0.2)] transition-all duration-300 group">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-black text-zinc-400 uppercase tracking-wider">Uptime Server</span>
            <div className="p-3 rounded-2xl bg-zinc-800 text-zinc-300 border border-zinc-600 shadow-[0_0_15px_rgba(255,255,255,0.2)] transition-transform group-hover:scale-110">
              <Server className="w-6 h-6" />
            </div>
          </div>
          <p className="text-2xl font-black text-white tracking-tight">{uptimeHours}j {uptimeMinutes}m</p>
          <p className="text-xs text-zinc-400 mt-1">Aktif tanpa henti</p>
        </div>

        <div className="bg-zinc-900/90 backdrop-blur-2xl border border-zinc-800 rounded-3xl p-6 shadow-[0_10px_30px_rgba(0,0,0,0.9)] hover:border-zinc-600 hover:shadow-[0_0_35px_rgba(148,163,184,0.2)] transition-all duration-300 group">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-black text-zinc-400 uppercase tracking-wider">Baileys Engine</span>
            <div className="p-3 rounded-2xl bg-zinc-800 text-zinc-300 border border-zinc-600 shadow-[0_0_15px_rgba(255,255,255,0.2)] transition-transform group-hover:scale-110">
              <Zap className="w-6 h-6" />
            </div>
          </div>
          <p className="text-2xl font-black text-white tracking-tight">v7.2.4</p>
          <p className="text-xs text-zinc-400 mt-1">Multi-Device Ready</p>
        </div>

        <div className="bg-zinc-900/90 backdrop-blur-2xl border border-zinc-800 rounded-3xl p-6 shadow-[0_10px_30px_rgba(0,0,0,0.9)] hover:border-zinc-600 hover:shadow-[0_0_35px_rgba(148,163,184,0.2)] transition-all duration-300 group">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-black text-zinc-400 uppercase tracking-wider">Database / Volume</span>
            <div className="p-3 rounded-2xl bg-zinc-800 text-zinc-300 border border-zinc-600 shadow-[0_0_15px_rgba(255,255,255,0.2)] transition-transform group-hover:scale-110">
              <HardDrive className="w-6 h-6" />
            </div>
          </div>
          <p className="text-2xl font-black text-white tracking-tight">Prisma/SQLite</p>
          <p className="text-xs text-zinc-400 mt-1">Railway Mount ready</p>
        </div>
      </div>

      {/* Recent Logs Preview */}
      <div className="bg-zinc-900/90 backdrop-blur-2xl border border-zinc-800 rounded-3xl p-6 sm:p-10 shadow-[0_20px_50px_rgba(0,0,0,0.9)]">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg sm:text-xl font-bold text-white flex items-center space-x-3">
            <div className="bg-zinc-800 p-2.5 rounded-2xl border border-zinc-700 text-zinc-200 shadow-[0_0_15px_rgba(255,255,255,0.1)]">
              <Terminal className="w-5 h-5" />
            </div>
            <span>Aktivitas & Log Terbaru</span>
          </h3>
          <span className="text-xs font-bold text-zinc-300 bg-zinc-800 border border-zinc-700 px-3.5 py-1.5 rounded-full shadow-[0_0_15px_rgba(255,255,255,0.1)]">
            Realtime Socket.io
          </span>
        </div>
        <div className="space-y-3 max-h-72 overflow-y-auto pr-2">
          {logs.slice(0, 5).map(log => (
            <div key={log.id} className="bg-black/90 border border-zinc-800 rounded-2xl px-5 py-4 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 font-mono shadow-inner hover:border-zinc-700 transition-colors">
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
            <p className="text-xs text-zinc-500 text-center py-8">Belum ada log aktivitas.</p>
          )}
        </div>
      </div>
    </div>
  );
};
