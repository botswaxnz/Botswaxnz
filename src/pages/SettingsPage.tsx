import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Settings, Save, CheckCircle2, Sliders } from 'lucide-react';
import { BotSettings } from '../types';

export const SettingsPage: React.FC = () => {
  const [settings, setSettings] = useState<BotSettings>({
    botName: 'RYEENZYXNZ',
    prefix: '.',
    ownerNumber: '6281234567890'
  });
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const [media, setMedia] = useState<{ url: string; video: boolean } | null>(null);
  const [mediaMsg, setMediaMsg] = useState('');
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadMedia = useCallback(async () => {
    const res = await fetch('/api/panel/media', { cache: 'no-store' });
    if (!res.ok) { setMedia(null); return; }
    const blob = await res.blob();
    setMedia({ url: URL.createObjectURL(blob), video: blob.type.startsWith('video') });
  }, []);

  useEffect(() => { loadMedia().catch(() => {}); }, [loadMedia]);

  const uploadMedia = async (file: File) => {
    setUploading(true);
    setMediaMsg('');
    try {
      const res = await fetch('/api/panel/media', { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: file });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal upload');
      setMediaMsg('Thumbnail panel diperbarui.');
      await loadMedia();
    } catch (err: any) {
      setMediaMsg(err.message);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const resetMedia = async () => {
    await fetch('/api/panel/media', { method: 'DELETE' });
    setMedia(null);
    setMediaMsg('Thumbnail dihapus. Panel tampil tanpa gambar.');
  };

  useEffect(() => {
    fetch('/api/settings')
      .then(res => res.json())
      .then(data => {
        if (data.botName) setSettings(data);
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setSuccess(false);
    try {
      await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings)
      });
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8 max-w-3xl mx-auto animate-fadeIn">
      <div className="bg-gradient-to-r from-zinc-900 via-zinc-900 to-black p-6 sm:p-8 rounded-3xl border border-zinc-800 shadow-[0_0_50px_rgba(0,0,0,0.9),0_0_30px_rgba(148,163,184,0.1)] relative overflow-hidden">
        <div className="absolute right-0 top-0 w-96 h-96 bg-zinc-700/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="relative z-10">
          <div className="inline-flex items-center space-x-2 bg-zinc-800 border border-zinc-700 px-3.5 py-1.5 rounded-full text-zinc-300 text-xs font-bold mb-3 shadow-[0_0_15px_rgba(255,255,255,0.1)]">
            <Sliders className="w-3.5 h-3.5 text-zinc-300" />
            <span>Bot Configuration</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">Pengaturan Bot</h2>
          <p className="text-zinc-400 text-sm mt-1">Sesuaikan nama bot, prefix command, dan nomor utama owner.</p>
        </div>
      </div>

      <div className="bg-zinc-900/90 backdrop-blur-2xl border border-zinc-800 rounded-3xl p-6 sm:p-8 shadow-[0_20px_50px_rgba(0,0,0,0.9)]">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
              Nama Bot
            </label>
            <input
              type="text"
              value={settings.botName}
              onChange={e => setSettings({ ...settings, botName: e.target.value })}
              className="w-full bg-black border border-zinc-800 rounded-2xl px-5 py-4 text-zinc-100 focus:outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-400/20 text-sm shadow-inner transition-all"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
              Prefix Command
            </label>
            <input
              type="text"
              value={settings.prefix}
              onChange={e => setSettings({ ...settings, prefix: e.target.value })}
              className="w-full bg-black border border-zinc-800 rounded-2xl px-5 py-4 text-zinc-100 focus:outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-400/20 text-sm font-mono shadow-inner transition-all"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
              Nomor Owner Utama
            </label>
            <input
              type="text"
              value={settings.ownerNumber}
              onChange={e => setSettings({ ...settings, ownerNumber: e.target.value })}
              className="w-full bg-black border border-zinc-800 rounded-2xl px-5 py-4 text-zinc-100 focus:outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-400/20 text-sm font-mono shadow-inner transition-all"
              required
            />
          </div>

          {success && (
            <div className="flex items-center space-x-3 bg-zinc-950 border border-zinc-700 text-zinc-200 px-5 py-4 rounded-2xl text-sm shadow-lg animate-bounce">
              <CheckCircle2 className="w-5 h-5 flex-shrink-0 text-zinc-300" />
              <span className="font-bold">Pengaturan berhasil disimpan!</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-zinc-200 via-zinc-300 to-slate-400 hover:from-white hover:to-zinc-300 text-black font-bold py-4 rounded-2xl transition-all shadow-[0_0_25px_rgba(255,255,255,0.25)] flex items-center justify-center space-x-2"
          >
            <Save className="w-5 h-5" />
            <span>{loading ? 'Menyimpan...' : 'Simpan Pengaturan'}</span>
          </button>
        </form>
      </div>

      <div className="bg-zinc-900/90 backdrop-blur-2xl border border-zinc-800 rounded-3xl p-6 sm:p-8 shadow-[0_20px_50px_rgba(0,0,0,0.9)]">
        <h3 className="text-xl font-extrabold text-white">Thumbnail Panel (.start)</h3>
        <p className="text-xs text-zinc-400 mt-1 mb-5">Gambar atau GIF di atas panel. Format: JPG, PNG, WEBP, GIF, MP4. GIF dan video diubah menjadi MP4 pendek tanpa suara (maks 15 detik).</p>
        <div className="flex flex-col sm:flex-row gap-5 items-start">
          <div className="w-full sm:w-64 aspect-video bg-black rounded-2xl border border-zinc-800 overflow-hidden flex items-center justify-center text-xs text-zinc-500">
            {media ? (media.video
              ? <video src={media.url} autoPlay loop muted playsInline className="w-full h-full object-cover" />
              : <img src={media.url} alt="Thumbnail panel" className="w-full h-full object-cover" />) : 'Belum ada thumbnail'}
          </div>
          <div className="flex flex-col gap-3">
            <input ref={fileRef} type="file" accept="image/*,video/mp4,.gif" className="hidden" onChange={e => e.target.files?.[0] && uploadMedia(e.target.files[0])} />
            <button type="button" disabled={uploading} onClick={() => fileRef.current?.click()} className="bg-zinc-200 text-black font-bold rounded-2xl px-5 py-3 text-sm hover:bg-white disabled:opacity-50">
              {uploading ? 'Mengunggah...' : 'Pilih file'}
            </button>
            {media && <button type="button" onClick={resetMedia} className="bg-zinc-800 text-zinc-200 border border-zinc-700 font-bold rounded-2xl px-5 py-3 text-sm hover:bg-zinc-700">Hapus thumbnail</button>}
            {mediaMsg && <p className="text-sm text-zinc-300">{mediaMsg}</p>}
          </div>
        </div>
      </div>
    </div>
  );
};
