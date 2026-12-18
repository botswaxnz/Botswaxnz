import React, { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, Zap, Ban, UserCheck } from 'lucide-react';

interface BotUser {
  phone: string;
  name: string;
  balance: number;
  limit: number;
  isPremium: boolean;
  isBanned: boolean;
}

const Card: React.FC<{ icon: React.ReactNode; title: string; subtitle: string; children: React.ReactNode }> = ({ icon, title, subtitle, children }) => (
  <div className="bg-zinc-900/90 backdrop-blur-2xl border border-zinc-800 rounded-3xl p-6 sm:p-8 shadow-[0_20px_50px_rgba(0,0,0,0.9)] hover:border-zinc-600 transition-all">
    <div className="flex items-center space-x-4 mb-6">
      <div className="bg-zinc-800 text-zinc-200 p-4 rounded-2xl border border-zinc-700 shadow-lg">{icon}</div>
      <div>
        <h3 className="text-xl font-extrabold text-white">{title}</h3>
        <p className="text-xs text-zinc-400">{subtitle}</p>
      </div>
    </div>
    {children}
  </div>
);

export const ManagementPage: React.FC = () => {
  const [users, setUsers] = useState<BotUser[]>([]);
  const [owner, setOwner] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [u, s] = await Promise.all([fetch('/api/users'), fetch('/api/settings')]);
      if (u.ok) setUsers(await u.json());
      if (s.ok) setOwner((await s.json()).ownerNumber || '');
    } catch {
      setError('Gagal memuat data');
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const update = async (p: string, patch: Partial<Pick<BotUser, 'isPremium' | 'isBanned'>>) => {
    setError('');
    const res = await fetch(`/api/users/${encodeURIComponent(p)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      setError((await res.json().catch(() => ({}))).error || 'Gagal menyimpan');
      return;
    }
    load();
  };

  const premium = users.filter(u => u.isPremium);
  const banned = users.filter(u => u.isBanned);
  const empty = (t: string) => <div className="bg-black rounded-2xl p-5 border border-zinc-800 font-mono text-xs text-zinc-400 text-center py-8">{t}</div>;
  const row = (u: BotUser, label: string, patch: Partial<Pick<BotUser, 'isPremium' | 'isBanned'>>) => (
    <div key={u.phone} className="flex items-center justify-between bg-black rounded-xl px-4 py-3 border border-zinc-800 font-mono text-xs text-zinc-200">
      <span className="truncate mr-3">{u.phone}{u.name && u.name !== u.phone ? ` · ${u.name}` : ''}</span>
      <button onClick={() => update(u.phone, patch)} className="text-zinc-400 hover:text-white underline shrink-0">{label}</button>
    </div>
  );

  return (
    <div className="space-y-6 sm:space-y-8 animate-fadeIn max-w-6xl mx-auto">
      <div className="bg-gradient-to-r from-zinc-900 via-zinc-900 to-black p-6 sm:p-8 rounded-3xl border border-zinc-800 shadow-[0_0_50px_rgba(0,0,0,0.9)] relative overflow-hidden">
        <div className="relative z-10">
          <div className="inline-flex items-center space-x-2 bg-zinc-800 border border-zinc-700 px-3.5 py-1.5 rounded-full text-zinc-300 text-xs font-bold mb-3">
            <UserCheck className="w-3.5 h-3.5" />
            <span>Access Control & Database</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">Manajemen User & Bot</h2>
          <p className="text-zinc-400 text-sm mt-1">{users.length} user terdaftar. Kelola premium dan banned.</p>
        </div>
      </div>

      <form
        onSubmit={e => { e.preventDefault(); if (phone) { update(phone, { isPremium: true }); setPhone(''); } }}
        className="flex flex-col sm:flex-row gap-3"
      >
        <input
          value={phone}
          onChange={e => setPhone(e.target.value)}
          placeholder="Nomor, contoh 628123456789"
          className="flex-1 bg-zinc-900 border border-zinc-800 rounded-2xl px-4 py-3 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-500"
        />
        <button type="submit" className="bg-zinc-200 text-black font-bold rounded-2xl px-5 py-3 text-sm hover:bg-white">Jadikan Premium</button>
        <button
          type="button"
          onClick={() => { if (phone) { update(phone, { isBanned: true }); setPhone(''); } }}
          className="bg-zinc-800 text-zinc-200 border border-zinc-700 font-bold rounded-2xl px-5 py-3 text-sm hover:bg-zinc-700"
        >Banned</button>
      </form>
      {error && <p className="text-sm text-red-400">{error}</p>}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card icon={<ShieldCheck className="w-7 h-7" />} title="Daftar Owner" subtitle="Akses penuh perintah bot">
          <div className="bg-black rounded-2xl p-5 border border-zinc-800 font-mono text-xs text-zinc-200">👑 {owner || '-'} (Primary Owner)</div>
        </Card>
        <Card icon={<Zap className="w-7 h-7" />} title="Premium User" subtitle="Akses VIP">
          <div className="space-y-2">{premium.length ? premium.map(u => row(u, 'Cabut', { isPremium: false })) : empty('Belum ada user premium.')}</div>
        </Card>
        <Card icon={<Ban className="w-7 h-7" />} title="Banned User" subtitle="Diblokir dari bot">
          <div className="space-y-2">{banned.length ? banned.map(u => row(u, 'Unban', { isBanned: false })) : empty('Tidak ada user yang dibanned.')}</div>
        </Card>
      </div>
    </div>
  );
};
