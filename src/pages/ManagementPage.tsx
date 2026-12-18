import React from 'react';
import { Users, ShieldCheck, Zap, Ban, UserCheck } from 'lucide-react';

export const ManagementPage: React.FC = () => {
  return (
    <div className="space-y-6 sm:space-y-8 animate-fadeIn max-w-6xl mx-auto">
      <div className="bg-gradient-to-r from-zinc-900 via-zinc-900 to-black p-6 sm:p-8 rounded-3xl border border-zinc-800 shadow-[0_0_50px_rgba(0,0,0,0.9),0_0_30px_rgba(148,163,184,0.1)] relative overflow-hidden">
        <div className="absolute right-0 top-0 w-96 h-96 bg-zinc-700/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="relative z-10">
          <div className="inline-flex items-center space-x-2 bg-zinc-800 border border-zinc-700 px-3.5 py-1.5 rounded-full text-zinc-300 text-xs font-bold mb-3 shadow-[0_0_15px_rgba(255,255,255,0.1)]">
            <UserCheck className="w-3.5 h-3.5 text-zinc-300" />
            <span>Access Control & Database</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">Manajemen User & Bot</h2>
          <p className="text-zinc-400 text-sm mt-1">Kelola daftar owner, member premium, user yang dibanned, serta kuota limit.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-zinc-900/90 backdrop-blur-2xl border border-zinc-800 rounded-3xl p-6 sm:p-8 shadow-[0_20px_50px_rgba(0,0,0,0.9)] hover:border-zinc-600 transition-all group">
          <div className="flex items-center space-x-4 mb-6">
            <div className="bg-zinc-800 text-zinc-200 p-4 rounded-2xl border border-zinc-700 shadow-lg group-hover:scale-110 transition-transform">
              <ShieldCheck className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-xl font-extrabold text-white">Daftar Owner</h3>
              <p className="text-xs text-zinc-400">Akses penuh perintah bot</p>
            </div>
          </div>
          <div className="bg-black rounded-2xl p-5 border border-zinc-800 font-mono text-xs text-zinc-200 shadow-inner">
            👑 6281234567890 (Primary Owner)
          </div>
        </div>

        <div className="bg-zinc-900/90 backdrop-blur-2xl border border-zinc-800 rounded-3xl p-6 sm:p-8 shadow-[0_20px_50px_rgba(0,0,0,0.9)] hover:border-zinc-600 transition-all group">
          <div className="flex items-center space-x-4 mb-6">
            <div className="bg-zinc-800 text-zinc-200 p-4 rounded-2xl border border-zinc-700 shadow-lg group-hover:scale-110 transition-transform">
              <Zap className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-xl font-extrabold text-white">Premium User</h3>
              <p className="text-xs text-zinc-400">Akses VIP & tanpa limit</p>
            </div>
          </div>
          <div className="bg-black rounded-2xl p-5 border border-zinc-800 font-mono text-xs text-zinc-400 text-center py-8 shadow-inner">
            Belum ada user premium terdaftar.
          </div>
        </div>

        <div className="bg-zinc-900/90 backdrop-blur-2xl border border-zinc-800 rounded-3xl p-6 sm:p-8 shadow-[0_20px_50px_rgba(0,0,0,0.9)] hover:border-zinc-600 transition-all group">
          <div className="flex items-center space-x-4 mb-6">
            <div className="bg-zinc-800 text-zinc-200 p-4 rounded-2xl border border-zinc-700 shadow-lg group-hover:scale-110 transition-transform">
              <Ban className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-xl font-extrabold text-white">Banned User</h3>
              <p className="text-xs text-zinc-400">Nomor diblokir dari bot</p>
            </div>
          </div>
          <div className="bg-black rounded-2xl p-5 border border-zinc-800 font-mono text-xs text-zinc-400 text-center py-8 shadow-inner">
            Tidak ada user yang dibanned.
          </div>
        </div>
      </div>
    </div>
  );
};
