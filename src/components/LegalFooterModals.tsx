import React, { useState, useEffect } from 'react';
import { ShieldCheck, Cookie, RefreshCcw, Scale, X, Check } from 'lucide-react';

type PolicyTab = 'privacy' | 'terms' | 'refund' | 'cookies' | null;

export default function LegalFooterModals() {
  const [activeModal, setActiveModal] = useState<PolicyTab>(null);
  const [cookieChoice, setCookieChoice] = useState<string | null>(null);
  const [bannerVisible, setBannerVisible] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('csapress_gdpr_consent');
      if (!saved) setBannerVisible(true);
      else setCookieChoice(saved);
    } catch {}
  }, []);

  const handleConsent = (choice: 'essential' | 'accepted') => {
    try { localStorage.setItem('csapress_gdpr_consent', choice); } catch {}
    setCookieChoice(choice);
    setBannerVisible(false);
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-center gap-4 pt-3 text-xs text-slate-400">
        <button type="button" onClick={() => setActiveModal('privacy')} className="hover:text-[#D4AF37] transition cursor-pointer">
          Privacy Policy (EU GDPR)
        </button>
        <span className="text-slate-600">•</span>
        <button type="button" onClick={() => setActiveModal('terms')} className="hover:text-[#D4AF37] transition cursor-pointer">
          Author Rights & Terms
        </button>
        <span className="text-slate-600">•</span>
        <button type="button" onClick={() => setActiveModal('refund')} className="hover:text-[#D4AF37] transition cursor-pointer">
          Refund Policy
        </button>
        <span className="text-slate-600">•</span>
        <button type="button" onClick={() => setActiveModal('cookies')} className="hover:text-[#D4AF37] transition cursor-pointer">
          Cookies & GDPR
        </button>
      </div>

      {bannerVisible && (
        <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:max-w-md z-40 bg-[#162347] border border-[#D4AF37]/35 rounded-2xl p-4 shadow-2xl text-left text-white">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 text-[#D4AF37] flex items-center justify-center shrink-0">
              <Cookie className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <div className="text-xs font-montserrat font-bold text-[#D4AF37] mb-1">
                Privacy-First Author Storage (EU GDPR)
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed mb-3">
                We use only essential browser storage to auto-save your book manuscript locally and keep your Publishing Pass active. Zero ad trackers.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => handleConsent('accepted')} className="px-3.5 py-1.5 rounded-full bg-[#D4AF37] hover:bg-[#B38F1D] text-[#0A1128] text-[11px] font-montserrat font-bold cursor-pointer">
                  Accept Essential
                </button>
                <button type="button" onClick={() => handleConsent('essential')} className="px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/15 text-slate-200 text-[11px] font-semibold cursor-pointer">
                  Essential Only
                </button>
                <button type="button" onClick={() => setActiveModal('cookies')} className="text-[11px] font-semibold text-[#D4AF37] underline ml-auto cursor-pointer">
                  Details
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1128]/80 backdrop-blur-sm" onClick={() => setActiveModal(null)}>
          <div className="relative w-full max-w-lg max-h-[85vh] overflow-y-auto bg-[#0F1A36] text-slate-200 rounded-2xl p-6 sm:p-8 shadow-2xl border border-[#D4AF37]/35 text-left" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setActiveModal(null)} className="absolute top-4 right-4 p-2 text-slate-400 hover:text-white rounded-full hover:bg-white/10 cursor-pointer">
              <X className="w-5 h-5" />
            </button>

            {activeModal === 'privacy' && (
              <div className="space-y-4">
                <div className="flex items-center gap-2.5 text-white">
                  <ShieldCheck className="w-6 h-6 text-[#D4AF37]" />
                  <h3 className="text-xl font-serif-editorial font-bold">Privacy Policy (EU GDPR)</h3>
                </div>
                <p className="text-xs text-slate-400">CSA Press Studio (press.csaonlineshop.com) • By Christine A.</p>
                <div className="space-y-3 text-xs sm:text-sm leading-relaxed text-slate-300">
                  <p><strong className="text-white">1. Your Manuscript Stays Yours:</strong> Formatting, PDF compilation, EPUB 3 packaging, and Cover rendering happen directly inside your browser. Your unpublished manuscript is never sold, shared, or used to train third-party AI models.</p>
                  <p><strong className="text-white">2. Secure Payments:</strong> All Publishing Pass orders are securely processed via Gumroad. We never see or store credit card details.</p>
                  <p><strong className="text-white">3. EU GDPR Rights:</strong> You may delete your local projects anytime or request permanent removal of cloud-synced projects via our storefront support.</p>
                </div>
              </div>
            )}

            {activeModal === 'terms' && (
              <div className="space-y-4">
                <div className="flex items-center gap-2.5 text-white">
                  <Scale className="w-6 h-6 text-[#D4AF37]" />
                  <h3 className="text-xl font-serif-editorial font-bold">100% Author Ownership & Terms</h3>
                </div>
                <div className="space-y-3 text-xs sm:text-sm leading-relaxed text-slate-300">
                  <p><strong className="text-white">You Keep 100% Copyright & Royalties:</strong> Every PDF, EPUB 3, and Cover file you export from CSA Press Studio belongs exclusively to you. We take zero royalties and claim zero rights to your work.</p>
                  <p><strong className="text-white">Pre-Publish Proofing:</strong> Always review your exported PDF and EPUB inside your chosen distribution platform’s online previewer before approving print copies.</p>
                </div>
              </div>
            )}

            {activeModal === 'refund' && (
              <div className="space-y-4">
                <div className="flex items-center gap-2.5 text-white">
                  <RefreshCcw className="w-6 h-6 text-[#D4AF37]" />
                  <h3 className="text-xl font-serif-editorial font-bold">Refund & Quality Guarantee</h3>
                </div>
                <div className="space-y-3 text-xs sm:text-sm leading-relaxed text-slate-300">
                  <p><strong className="text-white">1. Digital Publishing Passes:</strong> Because digital passes unlock immediate full-manuscript exports, digital licenses are generally non-refundable once redeemed. If you face any technical export issue or accidental duplicate purchase, contact us within 7 days and we will resolve it gladly.</p>
                  <div className="p-4 rounded-xl bg-[#162347] border border-[#D4AF37]/30">
                    <p className="font-bold text-[#D4AF37] text-sm mb-1">2. Physical Printed Books (CSAONLINESHOP Storefront) — 100% Damage-Free Guarantee:</p>
                    <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                      If any physical printed copy ordered through our storefront arrives <strong>damaged or not in good condition</strong>, simply share clear photo evidence within 14 days of delivery for a <strong>full refund or replacement — no questions asked.</strong>
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeModal === 'cookies' && (
              <div className="space-y-4">
                <div className="flex items-center gap-2.5 text-white">
                  <Cookie className="w-6 h-6 text-[#D4AF37]" />
                  <h3 className="text-xl font-serif-editorial font-bold">Cookies & EU GDPR Notice</h3>
                </div>
                <div className="space-y-3 text-xs sm:text-sm leading-relaxed text-slate-300">
                  <p>We strictly limit storage to essential studio functionality (auto-saving your active manuscript, your Publishing Pass status, and GDPR consent). Zero advertising trackers.</p>
                  <div className="pt-3 flex items-center justify-between gap-3 border-t border-white/10">
                    <span className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                      <Check className="w-4 h-4" />
                      Status: {cookieChoice === 'accepted' ? 'Essential Accepted' : 'Essential Only'}
                    </span>
                    <button type="button" onClick={() => { handleConsent('essential'); setActiveModal(null); }} className="px-4 py-2 rounded-full bg-[#D4AF37] hover:bg-[#B38F1D] text-[#0A1128] text-xs font-montserrat font-bold cursor-pointer">
                      Save Preference
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="mt-6 pt-4 border-t border-white/10 text-right">
              <button type="button" onClick={() => setActiveModal(null)} className="px-5 py-2 rounded-full bg-white/10 hover:bg-white/15 text-white text-xs font-montserrat font-semibold cursor-pointer">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
