import React from 'react';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { getTranslations } from '../utils/i18n.js';

export default function PrivacyPolicy({ isDark = false, lang = 'es', onBack }) {
  const t = getTranslations(lang);
  const year = new Date().getFullYear();

  return (
    <div
      className={`min-h-screen px-4 py-8 md:py-14 transition-colors duration-500 ${
        isDark ? 'bg-[#0D121F] text-[#F4F3EE]' : 'bg-[#F8F7F4] text-[#1F1E1C]'
      }`}
    >
      <div className="mx-auto w-full max-w-2xl space-y-6">
        <button
          type="button"
          onClick={onBack}
          className={`inline-flex items-center gap-1.5 text-xs font-medium transition-colors ${
            isDark ? 'text-[#8C98B8] hover:text-white' : 'text-[#73706A] hover:text-[#1F1E1C]'
          }`}
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{t.back}</span>
        </button>

        <article
          className={`rounded-2xl border p-6 sm:p-8 shadow-sm space-y-6 transition-colors duration-500 ${
            isDark
              ? 'border-[#232D47] bg-[#151C2E] shadow-black/25'
              : 'border-[#E7E5E0] bg-white shadow-black/[0.02]'
          }`}
        >
          <header className="space-y-2 pb-4 border-b border-current/10">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center border ${
                  isDark
                    ? 'border-[#273352] bg-[#1B243B] text-[#C6D2F0]'
                    : 'border-[#E7E5E0] bg-[#FAF9F6] text-[#4A4742]'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <h1 className="text-lg sm:text-xl font-semibold tracking-tight">
                  {t.privacyPolicy}
                </h1>
                <p className={`text-xs ${isDark ? 'text-[#7F8CAE]' : 'text-[#9C978E]'}`}>
                  {t.appName} · {t.privacyUpdated}
                </p>
              </div>
            </div>

            <p
              className={`pt-2 text-sm leading-relaxed ${
                isDark ? 'text-[#B5C0DC]' : 'text-[#5C5852]'
              }`}
            >
              {t.privacyIntro}
            </p>
          </header>

          <div className="space-y-5">
            {t.privacySections.map((section) => (
              <section key={section.title} className="space-y-1.5">
                <h2 className="text-sm sm:text-[15px] font-semibold tracking-tight">
                  {section.title}
                </h2>
                <p
                  className={`text-sm leading-relaxed ${
                    isDark ? 'text-[#A2AECB]' : 'text-[#6E6A63]'
                  }`}
                >
                  {section.body}
                </p>
              </section>
            ))}
          </div>
        </article>

        <footer
          className={`text-center text-[11px] ${
            isDark ? 'text-[#667396]' : 'text-[#A39E95]'
          }`}
        >
          © {year} {t.appName}. {t.allRightsReserved}
        </footer>
      </div>
    </div>
  );
}
