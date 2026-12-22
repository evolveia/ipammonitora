import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false, className = '' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // Never display when already running as an installed standalone app
  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center justify-center gap-2 rounded-full bg-[#139E46] hover:bg-[#0F843A] text-white text-xs font-semibold transition-colors cursor-pointer ${
          compact ? 'h-9 w-9' : 'h-9 px-3.5 w-full'
        } ${className}`}
        title="Instalar aplicativo"
        aria-label="Instalar aplicativo"
      >
        <Download className="h-4 w-4 shrink-0" />
        {!compact && <span className="whitespace-nowrap">Instalar aplicativo</span>}
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center justify-center gap-2 rounded-full bg-[#139E46]/15 hover:bg-[#139E46]/25 text-[#139E46] dark:text-[#5CE08C] text-xs font-semibold transition-colors cursor-pointer ${
            compact ? 'h-9 w-9' : 'h-9 px-3.5 w-full'
          } ${className}`}
          title="Instalar no iOS"
          aria-label="Instalar no iOS"
        >
          <Share className="h-4 w-4 shrink-0" />
          {!compact && <span className="whitespace-nowrap">Instalar no iOS</span>}
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
            onClick={() => setShowIOSGuide(false)}
            role="dialog"
            aria-modal="true"
          >
            <div
              className="w-full max-w-sm rounded-[24px] bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] p-6 shadow-2xl space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[#1A241E] dark:text-[#F1F6F3]">
                  Instalar no iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1.5 rounded-full text-[#6C7D72] cursor-pointer"
                  aria-label="Fechar"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="text-xs leading-relaxed text-[#4D5E54] dark:text-[#C6D6CC]">
                1. Toque no botão <strong>Compartilhar</strong> na barra do Safari.<br />
                2. Role para baixo e selecione <strong>Adicionar à Tela de Início</strong>.<br />
                3. Confirme em <strong>Adicionar</strong> para abrir em tela cheia sem barra do navegador.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full h-10 rounded-full bg-[#139E46] hover:bg-[#0F843A] text-white text-xs font-semibold cursor-pointer"
              >
                Entendi
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
