import React from 'react';
import { LayoutDashboard, QrCode, Users, Settings, Terminal, Bot, Sparkles } from 'lucide-react';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, setActiveTab }) => {
  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'pairing', label: 'Pairing Bot', icon: QrCode },
    { id: 'management', label: 'Manajemen User', icon: Users },
    { id: 'settings', label: 'Pengaturan Bot', icon: Settings },
    { id: 'logs', label: 'Realtime Logs', icon: Terminal },
  ];

  return (
    <aside className="w-full md:w-72 bg-slate-900/60 backdrop-blur-xl border-r border-slate-800/80 flex flex-col md:min-h-[calc(100vh-77px)] p-4 space-y-6">
      <div className="space-y-1.5 flex-1">
        <p className="text-[11px] font-bold text-slate-400 px-3 uppercase tracking-wider mb-3 flex items-center justify-between">
          <span>Navigasi Menu</span>
          <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
        </p>
        {menuItems.map(item => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center space-x-3.5 px-4 py-3 rounded-2xl text-sm font-semibold transition-all group relative overflow-hidden ${
                isActive
                  ? 'bg-gradient-to-r from-emerald-600 to-emerald-700 text-white shadow-lg shadow-emerald-600/30 border border-emerald-500/30'
                  : 'text-slate-400 hover:bg-slate-800/80 hover:text-slate-200 border border-transparent'
              }`}
            >
              {isActive && (
                <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity"></div>
              )}
              <Icon className={`w-5 h-5 transition-transform group-hover:scale-110 ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-emerald-400'}`} />
              <span className="tracking-wide">{item.label}</span>
            </button>
          );
        })}
      </div>

      <div className="p-4 bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950/30 rounded-2xl border border-emerald-500/20 shadow-xl relative overflow-hidden">
        <div className="absolute -right-4 -bottom-4 w-20 h-20 bg-emerald-500/10 rounded-full blur-xl"></div>
        <div className="flex items-center space-x-2 text-emerald-400 mb-2 relative z-10">
          <Bot className="w-4 h-4 animate-bounce" />
          <span className="text-xs font-black uppercase tracking-wider">RYEENZYXNZ Bot</span>
        </div>
        <p className="text-xs text-slate-400 leading-relaxed relative z-10">
          Baileys Multi-Device Engine aktif dengan proteksi anti-crash & auto-reconnect.
        </p>
      </div>
    </aside>
  );
};
