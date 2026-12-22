import React, { useEffect, useState } from 'react';
import { IpamLogo } from './IpamLogo';

interface PreloaderProps {
  onComplete: () => void;
}

export const Preloader: React.FC<PreloaderProps> = ({ onComplete }) => {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => setFading(true), 1500);
    const doneTimer = window.setTimeout(() => onComplete(), 1950);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onComplete]);

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0D2417] text-white transition-opacity duration-500 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      role="status"
      aria-live="polite"
      aria-label="Carregando IPAM Monitora"
    >
      <div className="flex flex-col items-center text-center px-6 max-w-sm">
        <div className="mb-8 flex items-center justify-center">
          <IpamLogo variant="white" className="h-24" />
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
          IPAM Monitora
        </h1>
        <p className="mt-2 text-sm text-[#B7C9BE]">
          Monitoramento do Fogo e Florestas Públicas
        </p>

        <div className="mt-8 w-56 h-1.5 rounded-full bg-[#1F3D2B] overflow-hidden">
          <div className="h-full w-full rounded-full bg-[#139E46] animate-ipam-progress" />
        </div>
        <p className="mt-3 text-xs text-[#849B8D]">
          Inicializando camadas geoespaciais
        </p>
      </div>
    </div>
  );
};
