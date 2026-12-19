import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Bot, Lock, ArrowRight, ShieldAlert } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const [password, setPassword] = useState('');
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(false);
    const success = await login(password);
    if (!success) {
      setError(true);
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-black flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(148,163,184,0.15),rgba(0,0,0,1))]"></div>

      <div className="max-w-md w-full bg-zinc-900 border border-zinc-800 rounded-3xl p-8 sm:p-10 shadow-[0_0_80px_rgba(0,0,0,0.9),0_0_30px_rgba(255,255,255,0.05)] relative z-10 backdrop-blur-2xl">
        <div className="flex flex-col items-center mb-8">
          <div className="bg-zinc-800 border border-zinc-700 p-4 rounded-3xl text-zinc-200 mb-4 shadow-[0_0_25px_rgba(255,255,255,0.15)]">
            <Bot className="w-10 h-10 animate-bounce" />
          </div>
          <h1 className="text-2xl font-black tracking-widest text-white">RYEENZYXNZ</h1>
          <p className="text-xs text-zinc-400 mt-1 uppercase tracking-wider">Admin Dashboard Authentication</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
              Admin Password
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-zinc-500">
                <Lock className="w-5 h-5" />
              </span>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Masukkan password admin..."
                className="w-full bg-black border border-zinc-800 rounded-2xl pl-11 pr-5 py-4 text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-400/20 transition-all text-sm shadow-inner"
                required
              />
            </div>
          </div>

          {error && (
            <div className="flex items-center space-x-3 bg-zinc-950 border border-red-900 text-red-400 px-4 py-3.5 rounded-2xl text-sm shadow-lg">
              <ShieldAlert className="w-5 h-5 flex-shrink-0" />
              <span>Password salah! Cek ADMIN_PASSWORD di environment .env</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-zinc-200 via-zinc-300 to-slate-400 hover:from-white hover:to-zinc-300 text-black font-extrabold py-4 rounded-2xl transition-all shadow-[0_0_30px_rgba(255,255,255,0.25)] flex items-center justify-center space-x-2 group"
          >
            <span>{loading ? 'Memproses...' : 'Login Dashboard'}</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </button>
        </form>

        <div className="mt-8 text-center border-t border-zinc-800 pt-6">
          <p className="text-xs text-zinc-500 font-mono">RYEENZYXNZ WhatsApp Bot Engine v1.0.0</p>
        </div>
      </div>
    </div>
  );
};
