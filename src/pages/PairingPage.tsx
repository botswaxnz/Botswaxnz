import React, { useState } from 'react';
import { useSocket } from '../context/SocketContext';
import { QrCode, Phone, CheckCircle2, Copy, AlertCircle, RefreshCw, Smartphone } from 'lucide-react';

export const PairingPage: React.FC = () => {
  const { botStatus } = useSocket();
  const [phoneNumber, setPhoneNumber] = useState('');
  const [pairingCode, setPairingCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handlePairing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phoneNumber) return;
    setLoading(true);
    setError(null);
    setPairingCode(null);

    try {
      const res = await fetch('/api/bot/pair', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phoneNumber })
      });
      const data = await res.json();
      if (data.success && data.code) {
        setPairingCode(data.code);
      } else {
        setError(data.error || 'Gagal meminta pairing code');
      }
    } catch (err: any) {
      setError(err.message || 'Terjadi kesalahan jaringan');
    } finally {
      setLoading(false);
    }
  };

  const copyCode = () => {
    if (pairingCode) {
      navigator.clipboard.writeText(pairingCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8 max-w-5xl mx-auto animate-fadeIn">
      <div className="bg-gradient-to-r from-zinc-900 via-zinc-900 to-black p-6 sm:p-8 rounded-3xl border border-zinc-800 shadow-[0_0_50px_rgba(0,0,0,0.9),0_0_30px_rgba(148,163,184,0.1)] relative overflow-hidden">
        <div className="absolute right-0 top-0 w-96 h-96 bg-zinc-700/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="relative z-10">
          <div className="inline-flex items-center space-x-2 bg-zinc-800 border border-zinc-700 px-3.5 py-1.5 rounded-full text-zinc-300 text-xs font-bold mb-3 shadow-[0_0_15px_rgba(255,255,255,0.1)]">
            <Smartphone className="w-3.5 h-3.5 text-zinc-300" />
            <span>Multi-Device Connection</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">Pairing Bot WhatsApp</h2>
          <p className="text-zinc-400 text-sm mt-1">Pilih metode sambungan: Scan QR Code secara real-time atau gunakan kode pairing 8 digit.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
        {/* QR Code Card */}
        <div className="bg-zinc-900/90 backdrop-blur-2xl border border-zinc-800 rounded-3xl p-6 sm:p-8 shadow-[0_20px_50px_rgba(0,0,0,0.9)] flex flex-col items-center justify-center text-center relative overflow-hidden group hover:border-zinc-600 transition-all">
          <div className="absolute -right-10 -top-10 w-40 h-40 bg-zinc-700/10 rounded-full blur-2xl"></div>
          <div className="bg-zinc-800 border border-zinc-700 p-4 rounded-2xl text-zinc-200 mb-4 shadow-lg">
            <QrCode className="w-7 h-7" />
          </div>
          <h3 className="text-xl font-extrabold text-white mb-2">Metode 1: Scan QR Code</h3>
          <p className="text-xs sm:text-sm text-zinc-400 mb-6 leading-relaxed">
            Buka WhatsApp di HP &gt; Perangkat Tertaut &gt; Tautkan Perangkat &gt; Scan QR Code di bawah.
          </p>

          <div className="bg-white p-5 rounded-3xl shadow-[0_0_35px_rgba(255,255,255,0.15)] min-h-[240px] min-w-[240px] flex items-center justify-center border-4 border-zinc-800">
            {botStatus.qr ? (
              <img src={botStatus.qr} alt="WhatsApp QR Code" className="w-52 h-52 object-contain" />
            ) : botStatus.status === 'open' ? (
              <div className="flex flex-col items-center text-zinc-900 space-y-3 p-4">
                <CheckCircle2 className="w-14 h-14 animate-bounce text-emerald-600" />
                <span className="text-sm font-bold text-zinc-900">Bot Sudah Terhubung!</span>
              </div>
            ) : (
              <div className="flex flex-col items-center text-zinc-500 space-y-3 p-4">
                <RefreshCw className="w-10 h-10 animate-spin text-zinc-400" />
                <span className="text-xs font-semibold">Menunggu QR Code...</span>
              </div>
            )}
          </div>
        </div>

        {/* Pairing Code Card */}
        <div className="bg-zinc-900/90 backdrop-blur-2xl border border-zinc-800 rounded-3xl p-6 sm:p-8 shadow-[0_20px_50px_rgba(0,0,0,0.9)] flex flex-col justify-between relative overflow-hidden group hover:border-zinc-600 transition-all">
          <div className="absolute -left-10 -top-10 w-40 h-40 bg-zinc-700/10 rounded-full blur-2xl"></div>
          <div>
            <div className="flex items-center space-x-4 mb-6">
              <div className="bg-zinc-800 border border-zinc-700 p-4 rounded-2xl text-zinc-200 shadow-lg">
                <Phone className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-xl font-extrabold text-white">Metode 2: Pairing Code</h3>
                <p className="text-xs text-zinc-400">Masukkan nomor HP (format: 628xxxxxxxxxx)</p>
              </div>
            </div>

            <form onSubmit={handlePairing} className="space-y-5">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
                  Nomor WhatsApp
                </label>
                <input
                  type="text"
                  value={phoneNumber}
                  onChange={e => setPhoneNumber(e.target.value)}
                  placeholder="628xxxxxxxxxx"
                  className="w-full bg-black border border-zinc-800 rounded-2xl px-5 py-4 text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-400/20 transition-all text-sm font-mono shadow-inner"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-gradient-to-r from-zinc-200 via-zinc-300 to-slate-400 hover:from-white hover:to-zinc-300 text-black font-bold py-4 rounded-2xl transition-all shadow-[0_0_25px_rgba(255,255,255,0.25)] flex items-center justify-center space-x-2"
              >
                {loading ? <RefreshCw className="w-5 h-5 animate-spin" /> : <span>Dapatkan Kode Pairing</span>}
              </button>
            </form>

            {error && (
              <div className="mt-5 flex items-center space-x-3 bg-zinc-950 border border-red-900 text-red-400 px-4 py-3.5 rounded-2xl text-xs shadow-lg">
                <AlertCircle className="w-5 h-5 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          {pairingCode && (
            <div className="mt-6 bg-black border border-zinc-700 rounded-2xl p-6 text-center shadow-[0_0_30px_rgba(255,255,255,0.1)] relative overflow-hidden">
              <div className="absolute inset-0 bg-zinc-800/20 animate-pulse"></div>
              <p className="text-xs text-zinc-400 uppercase tracking-widest font-bold mb-2 relative z-10">Kode Pairing 8 Digit Anda</p>
              <div className="text-3xl sm:text-4xl font-mono font-black text-white tracking-widest mb-4 relative z-10 drop-shadow-md">
                {pairingCode}
              </div>
              <button
                onClick={copyCode}
                className="relative z-10 inline-flex items-center space-x-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-600 px-5 py-2.5 rounded-xl text-xs font-bold transition-all shadow-lg hover:scale-105"
              >
                <Copy className="w-4 h-4" />
                <span>{copied ? 'Berhasil Disalin!' : 'Salin Kode'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
