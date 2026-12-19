import React from 'react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { Bot, LogOut, Wifi, WifiOff, RefreshCw, ShieldCheck } from 'lucide-react';

export const Navbar: React.FC = () => {
  const { logout } = useAuth();
  const { botStatus } = useSocket();

  return (
    <header className="bg-black/90 backdrop-blur-2xl border-b border-zinc-800 px-4 sm:px-8 py-4 flex items-center justify-between sticky top-0 z-50 shadow-[0_10px_30px_rgba(0,0,0,0.8)]">
      <div className="flex items-center space-x-3 sm:space-x-4">
        <div className="relative">
          <div className="absolute inset-0 bg-zinc-300 rounded-2xl blur-md opacity-20"></div>
          <div className="relative bg-gradient-to-br from-zinc-200 via-zinc-400 to-zinc-600 p-2.5 rounded-2xl text-black shadow-[0_0_20px_rgba(255,255,255,0.2)]">
            <Bot className="w-6 h-6 sm:w-7 sm:h-7" />
          </div>
        </div>
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="text-lg sm:text-xl font-black tracking-widest bg-gradient-to-r from-white via-zinc-300 to-zinc-500 bg-clip-text text-transparent">
              RYEENZYXNZ
            </h1>
            <span className="hidden sm:inline-flex items-center space-x-1 bg-zinc-800 border border-zinc-700 text-zinc-300 text-[10px] font-bold px-2 py-0.5 rounded-full shadow-inner">
              <ShieldCheck className="w-3 h-3 mr-0.5 text-zinc-300" /> SILVER
            </span>
          </div>
          <p className="text-xs text-zinc-400 hidden xs:block">WhatsApp Bot & Web Dashboard</p>
        </div>
      </div>

      <div className="flex items-center space-x-3 sm:space-x-4">
        <div className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-full text-xs font-semibold border shadow-inner transition-all ${
          botStatus.status === 'open'
            ? 'bg-zinc-900 text-zinc-200 border-zinc-700 shadow-[0_0_15px_rgba(255,255,255,0.1)]'
            : botStatus.status === 'connecting'
            ? 'bg-zinc-900 text-zinc-300 border-zinc-700'
            : 'bg-zinc-900 text-zinc-400 border-zinc-800'
        }`}>
          {botStatus.status === 'open' ? (
            <>
              <span className="w-2 h-2 rounded-full bg-zinc-200 animate-ping"></span>
              <Wifi className="w-3.5 h-3.5 text-zinc-200" />
              <span className="hidden sm:inline">Connected {botStatus.phone ? `(${botStatus.phone})` : ''}</span>
              <span className="sm:hidden">Online</span>
            </>
          ) : botStatus.status === 'connecting' ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-zinc-300" />
              <span>Connecting...</span>
            </>
          ) : (
            <>
              <WifiOff className="w-3.5 h-3.5 text-zinc-500" />
              <span>Offline</span>
            </>
          )}
        </div>

        <button
          onClick={logout}
          className="flex items-center space-x-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all border border-zinc-700 shadow-lg hover:border-zinc-500 group"
          title="Logout Admin"
        >
          <LogOut className="w-4 h-4 text-zinc-400 group-hover:rotate-12 transition-transform" />
          <span className="hidden md:inline">Logout</span>
        </button>
      </div>
    </header>
  );
};
