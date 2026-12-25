import React, { useEffect, useState } from 'react';
import { Check, Copy, Loader2, Lock, Share2, ShieldCheck, X } from 'lucide-react';
import { PinCodeInput, isValidCreateCode } from './WelcomeScreen.jsx';
import { formatTemplate, getTranslations } from '../utils/i18n.js';

export default function UpgradeCodeBanner({
  needsUpgrade = false,
  boardSlug,
  partnerName,
  isDark = false,
  lang = 'es',
  authHeaders,
  onUpgraded,
  onAuthExpired,
}) {
  const t = getTranslations(lang);
  const [dismissed, setDismissed] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [newCode, setNewCode] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedCode, setSavedCode] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!modalOpen) return;
    function handleKeyDown(e) {
      if (e.key === 'Escape' && !saving) {
        setModalOpen(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modalOpen, saving]);

  if (!modalOpen && (!needsUpgrade || dismissed)) {
    return null;
  }

  function openModal() {
    setNewCode('');
    setError('');
    setSavedCode('');
    setCopied(false);
    setModalOpen(true);
  }

  function closeModal() {
    if (saving) return;
    setModalOpen(false);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (saving) return;

    const cleanCode = String(newCode || '').trim().toUpperCase();
    if (!isValidCreateCode(cleanCode)) {
      setError(t.errCreatePin4);
      return;
    }

    setSaving(true);
    setError('');
    try {
      const response = await fetch('/api/board', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authHeaders || {}),
        },
        body: JSON.stringify({
          action: 'upgrade_code',
          slug: boardSlug,
          access_code: cleanCode,
        }),
      });
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(t.errBoardApiOffline);
      }
      const data = await response.json();
      if (response.status === 401 || data.requiresAuth) {
        setModalOpen(false);
        onAuthExpired?.();
        return;
      }
      if (response.status === 409) {
        throw new Error(t.errCodeInUse);
      }
      if (!response.ok || !data.boardToken) {
        throw new Error(data.error || t.errUpgradeCode);
      }

      setSavedCode(cleanCode);
      onUpgraded?.(data.board, data.boardToken);
    } catch (err) {
      setError(err.message || t.errUpgradeCode);
    } finally {
      setSaving(false);
    }
  }

  async function handleShareNewCode() {
    if (!savedCode) return;
    const shareUrl = `${window.location.origin}/${boardSlug}`;
    const shareText = formatTemplate(t.shareNewCodeText, {
      appName: t.appName,
      code: savedCode,
      url: shareUrl,
    });

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: t.appName,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt(t.copyPrompt, shareText);
    }
  }

  async function handleCopyCodeOnly() {
    if (!savedCode) return;
    try {
      await navigator.clipboard.writeText(savedCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt(t.copyPrompt, savedCode);
    }
  }

  const cardClass = isDark
    ? 'border-[#232D47] bg-[#151C2E] text-[#F4F3EE] shadow-black/40'
    : 'border-[#E7E5E0] bg-white text-[#1F1E1C] shadow-black/10';

  const primaryBtnClass = isDark
    ? 'bg-[#E8ECF8] text-[#111728] hover:bg-white'
    : 'bg-[#1F1E1C] text-white hover:bg-[#35332F]';

  const subtleBtnClass = isDark
    ? 'border-[#273352] bg-[#1B243B] text-[#DCE2F2] hover:bg-[#232F4D]'
    : 'border-[#E7E5E0] bg-[#FAF9F6] text-[#4A4742] hover:bg-[#F1EFE9]';

  return (
    <>
      {/* Banner discreto sobre el cielo estrellado (solo para códigos antiguos de 4 dígitos) */}
      {needsUpgrade && !savedCode && !dismissed && (
        <div className="rounded-2xl border border-indigo-300/20 bg-[#141D35]/75 backdrop-blur-md px-3.5 py-2.5 sm:px-4 sm:py-3 flex items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldCheck className="w-4 h-4 shrink-0 text-indigo-300" />
            <p className="text-xs sm:text-[13px] leading-snug text-[#DCE4FA]">
              {t.upgradeCodeBannerTitle}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={openModal}
              className="rounded-lg bg-[#E8ECF8] px-2.5 py-1.5 text-[11px] sm:text-xs font-medium text-[#111728] hover:bg-white transition-colors whitespace-nowrap"
            >
              {t.upgradeCodeBannerButton}
            </button>
            <button
              type="button"
              onClick={() => setDismissed(true)}
              aria-label={t.close}
              className="p-1 rounded-lg text-[#8D9CC4] hover:text-white transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Modal para elegir el nuevo código (2 letras + 4 números) */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={closeModal}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4 py-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`relative w-full max-w-md rounded-2xl border p-6 sm:p-7 shadow-xl ${cardClass}`}
          >
            <button
              type="button"
              onClick={closeModal}
              disabled={saving}
              aria-label={t.close}
              className={`absolute right-4 top-4 p-1.5 rounded-lg transition-colors ${
                isDark ? 'text-[#8C98B8] hover:text-white' : 'text-[#8C877E] hover:text-[#1F1E1C]'
              }`}
            >
              <X className="w-4 h-4" />
            </button>

            {!savedCode ? (
              <form onSubmit={handleSubmit} className="space-y-5 text-center">
                <div className="space-y-1.5 pt-1">
                  <div
                    className={`mx-auto w-10 h-10 rounded-xl flex items-center justify-center border ${
                      isDark
                        ? 'border-indigo-400/25 bg-indigo-400/10 text-indigo-200'
                        : 'border-[#E5DEC9] bg-[#FAF6EC] text-[#6E5C38]'
                    }`}
                  >
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <h2 className="pt-1 text-base sm:text-lg font-semibold tracking-tight">
                    {t.upgradeCodeModalTitle}
                  </h2>
                  <p className={`text-xs sm:text-sm ${isDark ? 'text-[#8C98B8]' : 'text-[#73706A]'}`}>
                    {formatTemplate(t.upgradeCodeModalSubtitle, {
                      partner: partnerName || t.person2,
                    })}
                  </p>
                </div>

                <PinCodeInput
                  value={newCode}
                  onChange={setNewCode}
                  isDark={isDark}
                  lang={lang}
                  autoFocus
                  allowLegacyDigits={false}
                  disabled={saving}
                />

                {error && <p className="text-xs text-red-500">{error}</p>}

                <div className="flex items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={closeModal}
                    disabled={saving}
                    className={`flex-1 rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-medium transition-colors ${subtleBtnClass}`}
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="submit"
                    disabled={!isValidCreateCode(newCode) || saving}
                    className={`flex-1 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-medium shadow-sm disabled:opacity-40 transition-colors ${primaryBtnClass}`}
                  >
                    {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{t.upgradeCodeSaveButton}</span>
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-5 text-center">
                <div className="space-y-1.5 pt-1">
                  <div
                    className={`mx-auto w-10 h-10 rounded-xl flex items-center justify-center border ${
                      isDark
                        ? 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    <Check className="w-5 h-5" />
                  </div>
                  <h2 className="pt-1 text-base sm:text-lg font-semibold tracking-tight">
                    {t.upgradeCodeDoneTitle}
                  </h2>
                  <p className={`text-xs sm:text-sm ${isDark ? 'text-[#8C98B8]' : 'text-[#73706A]'}`}>
                    {formatTemplate(t.upgradeCodeDoneSubtitle, {
                      partner: partnerName || t.person2,
                    })}
                  </p>
                </div>

                <div className="flex items-center justify-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-mono font-semibold tracking-[0.15em] border ${
                      isDark
                        ? 'border-indigo-400/25 bg-indigo-400/10 text-indigo-200'
                        : 'border-[#E5DEC9] bg-[#FAF6EC] text-[#6E5C38]'
                    }`}
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>{savedCode}</span>
                  </span>

                  <button
                    type="button"
                    onClick={handleCopyCodeOnly}
                    aria-label={t.copyLink}
                    className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${subtleBtnClass}`}
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                        <span>{t.copied}</span>
                      </>
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                <div className="space-y-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleShareNewCode}
                    className={`w-full inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-medium shadow-sm transition-colors ${primaryBtnClass}`}
                  >
                    {copied ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>{t.copied}</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="w-4 h-4" />
                        <span>
                          {formatTemplate(t.upgradeCodeShareButton, {
                            partner: partnerName || t.person2,
                          })}
                        </span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={closeModal}
                    className={`w-full rounded-xl border px-5 py-2.5 text-sm font-medium transition-colors ${subtleBtnClass}`}
                  >
                    {t.upgradeCodeDoneButton}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
