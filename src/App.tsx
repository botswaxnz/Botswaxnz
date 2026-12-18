import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { Navbar } from './components/Navbar';
import { TabNav } from './components/TabNav';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { PairingPage } from './pages/PairingPage';
import { ManagementPage } from './pages/ManagementPage';
import { SettingsPage } from './pages/SettingsPage';
import { LogsPage } from './pages/LogsPage';

function MainApp() {
  const { isAuthenticated, loading } = useAuth();
  const [activeTab, setActiveTab] = useState('dashboard');

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center text-zinc-400">
        <div className="animate-pulse flex items-center space-x-3">
          <div className="w-4 h-4 bg-zinc-300 rounded-full shadow-[0_0_15px_#e2e8f0]"></div>
          <span className="text-sm font-bold tracking-widest text-zinc-200">MEMUAT RYEENZYXNZ...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  return (
    <SocketProvider>
      <div className="min-h-screen bg-black text-zinc-100 flex flex-col font-sans selection:bg-zinc-200 selection:text-black relative overflow-x-hidden pb-28">
        {/* Background metallic ambient glowing lights */}
        <div className="absolute top-0 left-1/4 w-[600px] h-[600px] bg-zinc-800/10 rounded-full blur-[150px] pointer-events-none"></div>
        <div className="absolute top-1/3 right-1/4 w-[500px] h-[500px] bg-slate-700/10 rounded-full blur-[150px] pointer-events-none"></div>

        <Navbar />
        
        <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-8 relative z-10">
          {activeTab === 'dashboard' && <DashboardPage />}
          {activeTab === 'pairing' && <PairingPage />}
          {activeTab === 'management' && <ManagementPage />}
          {activeTab === 'settings' && <SettingsPage />}
          {activeTab === 'logs' && <LogsPage />}
        </main>

        <TabNav activeTab={activeTab} setActiveTab={setActiveTab} />
      </div>
    </SocketProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MainApp />
    </AuthProvider>
  );
}
