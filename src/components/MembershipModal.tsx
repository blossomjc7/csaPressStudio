import React, { useState, useEffect } from 'react';
import { KeyRound, Sparkles, X, CheckCircle2, LogOut, ShieldCheck } from 'lucide-react';

export interface PressPass {
  userKey: string;
  email: string;
  tier: string;
  tierLabel: string;
  unlimited: boolean;
  isPaid: boolean;
}

const STORAGE_KEY = 'csapress_pass_v1';

export default function MembershipModal() {
  const [open, setOpen] = useState(false);
  const [licenseKey, setLicenseKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [pass, setPass] = useState<PressPass | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setPass(JSON.parse(saved));
    } catch {}

    const openHandler = () => {
      setError('');
      setSuccessMsg('');
      setOpen(true);
    };
    window.addEventListener('open-press-signin', openHandler);
    return () => window.removeEventListener('open-press-signin', openHandler);
  }, []);

  const savePass = (next: PressPass) => {
    setPass(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {}
    window.dispatchEvent(new CustomEvent('press-pass-updated', { detail: next }));
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccessMsg('');
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify_gumroad', licenseKey })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || 'Could not verify key.');
      } else {
        savePass({
          userKey: data.userKey,
          email: data.purchaser_email || 'Verified Author',
          tier: data.tier,
          tierLabel: data.tierLabel,
          unlimited: Boolean(data.unlimited),
          isPaid: true
        });
        setSuccessMsg(data.message);
        setLicenseKey('');
        setTimeout(() => setOpen(false), 1400);
      }
    } catch {
      setError('Connection error while verifying key. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = () => {
    setPass(null);
    try { localStorage.removeItem(STORAGE_KEY); } catch {}
    window.dispatchEvent(new CustomEvent('press-pass-updated', { detail: null }));
  };

  return (
    <>
      {pass?.isPaid ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/50 text-[#0A1128] text-xs font-montserrat font-bold hover:bg-[#D4AF37]/25 transition cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#B38F1D]" />
          <span className="hidden sm:inline">{pass.tierLabel.split('(')[0].trim()}</span>
          <span className="sm:hidden">Pro Active</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#0A1128]/20 text-[#0A1128] hover:border-[#D4AF37] hover:text-[#B38F1D] text-xs font-montserrat font-semibold transition cursor-pointer"
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>Unlock Pass</span>
        </button>
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1128]/80 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <div
            className="relative w-full max-w-md rounded-2xl bg-[#0F1A36] border border-[#D4AF37]/35 p-6 sm:p-8 shadow-2xl text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-white rounded-full hover:bg-white/10 cursor-pointer"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="mb-5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[#D4AF37] text-[10px] font-montserrat font-bold tracking-widest uppercase mb-3">
                <ShieldCheck className="w-3.5 h-3.5" />
                CSA Press Studio Pro
              </div>
              <h3 className="text-2xl font-serif-editorial font-bold text-white">
                Unlock Publishing Exports
              </h3>
              <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                Enter your Gumroad License Key (or Author Master Pass) to unlock unwatermarked Paperback PDFs, Hardcover PDFs, Valid EPUB 3 eBooks, 300 DPI Full-Wrap Covers & Cloud Project Sync.
              </p>
            </div>

            {pass?.isPaid && (
              <div className="mb-5 p-4 rounded-xl bg-emerald-950/50 border border-emerald-500/35 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-montserrat font-bold text-emerald-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    {pass.tierLabel}
                  </div>
                  <div className="text-[11px] text-slate-300 mt-0.5">{pass.email}</div>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-slate-200 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            )}

            <form onSubmit={handleVerify} className="space-y-4">
              <div>
                <label className="block text-[11px] font-montserrat font-semibold uppercase tracking-wider text-[#D4AF37] mb-1.5">
                  License Key / Author Master Pass
                </label>
                <input
                  type="text"
                  required
                  value={licenseKey}
                  onChange={(e) => setLicenseKey(e.target.value)}
                  placeholder="Paste your Gumroad License Key..."
                  className="w-full px-4 py-3 rounded-xl bg-[#0A1128] border border-white/15 focus:border-[#D4AF37] outline-none text-sm text-white placeholder:text-slate-500"
                />
              </div>
              {error && <p className="text-xs text-rose-300 bg-rose-950/50 border border-rose-500/30 rounded-lg p-3">{error}</p>}
              {successMsg && <p className="text-xs text-emerald-300 bg-emerald-950/50 border border-emerald-500/30 rounded-lg p-3">{successMsg}</p>}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-full bg-[#D4AF37] hover:bg-[#B38F1D] text-[#0A1128] font-montserrat font-bold text-xs tracking-wider uppercase transition disabled:opacity-60 cursor-pointer"
              >
                {loading ? 'Verifying Pass...' : 'Verify & Unlock Studio'}
              </button>
              <div className="pt-2 text-center">
                <a
                  href="#pricing"
                  onClick={() => setOpen(false)}
                  className="text-xs text-[#D4AF37] hover:underline"
                >
                  Need a Publishing Pass? View Plans Starting at $9 →
                </a>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
