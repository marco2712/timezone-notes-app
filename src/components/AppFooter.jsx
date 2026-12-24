import React from 'react';
import { getTranslations } from '../utils/i18n.js';

export default function AppFooter({ isDark = false, lang = 'es', onNavigate }) {
  const t = getTranslations(lang);
  const year = new Date().getFullYear();

  return (
    <footer
      className={`pt-4 pb-1 text-center text-[11px] flex flex-wrap items-center justify-center gap-x-2 gap-y-1 transition-colors ${
        isDark ? 'text-[#667396]' : 'text-[#A39E95]'
      }`}
    >
      <span>
        © {year} {t.appName}. {t.allRightsReserved}
      </span>
      <span aria-hidden="true" className="opacity-50">
        ·
      </span>
      <a
        href="/privacy"
        onClick={(e) => {
          if (onNavigate) {
            e.preventDefault();
            onNavigate('/privacy');
          }
        }}
        className={`underline underline-offset-2 transition-colors ${
          isDark ? 'hover:text-[#C6D2F0]' : 'hover:text-[#4A4742]'
        }`}
      >
        {t.privacyPolicy}
      </a>
    </footer>
  );
}
