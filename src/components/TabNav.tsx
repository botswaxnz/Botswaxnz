import React from 'react';
import { LayoutDashboard, QrCode, Users, Settings, Terminal } from 'lucide-react';

interface TabNavProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export const TabNav: React.FC<TabNavProps> = ({ activeTab, setActiveTab }) => {
  const tabs = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'pairing', label: 'Pairing Bot', icon: QrCode },
    { id: 'management', label: 'Manajemen', icon: Users },
    { id: 'settings', label: 'Pengaturan', icon: Settings },
    { id: 'logs', label: 'Logs', icon: Terminal },
  ];

  return (
    <nav aria-label="Navigasi Utama" className="fixed bottom-0 left-0 right-0 z-50 bg-black/95 backdrop-blur-2xl border-t border-zinc-800/80 shadow-[0_-10px_40px_rgba(0,0,0,0.9),0_0_20px_rgba(148,163,184,0.1)] py-2 sm:py-3 px-3 sm:px-6">
      <div className="max-w-4xl mx-auto flex items-center justify-around sm:justify-center sm:space-x-8">
        {tabs.map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-col sm:flex-row items-center space-y-1 sm:space-y-0 sm:space-x-2.5 px-3 sm:px-5 py-2 sm:py-2.5 rounded-2xl text-[10px] sm:text-sm font-bold transition-all duration-300 ${
                isActive
                  ? 'bg-gradient-to-r from-zinc-200 via-zinc-100 to-slate-300 text-black shadow-[0_0_25px_rgba(226,232,240,0.4)] scale-105 border border-white'
                  : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/80 border border-transparent'
              }`}
            >
              <Icon className={`w-4 h-4 sm:w-5 sm:h-5 ${isActive ? 'text-black' : 'text-zinc-400'}`} />
              <span className="tracking-wide">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
