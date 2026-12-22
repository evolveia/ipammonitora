import React from 'react';
import { LogOut, X } from 'lucide-react';
import { useApp } from '../contexts/AppContext';

export const ConfirmLogoutModal: React.FC = () => {
  const { logoutConfirmOpen, cancelLogout, confirmLogout, user } = useApp();

  if (!logoutConfirmOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px] animate-ipam-enter"
      role="dialog"
      aria-modal="true"
      aria-labelledby="logout-modal-title"
      onClick={cancelLogout}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] shadow-2xl p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3.5">
            <div className="h-11 w-11 rounded-2xl bg-red-500/12 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
              <LogOut className="h-5 w-5" />
            </div>
            <div>
              <h3
                id="logout-modal-title"
                className="text-base font-bold text-[#1A241E] dark:text-[#F1F6F3]"
              >
                Deseja realmente sair da plataforma?
              </h3>
              <p className="mt-1 text-xs text-[#4D5E54] dark:text-[#B7C9BE] leading-relaxed">
                Sua sessão permanece ativa mesmo se a página for atualizada. Você só será desconectado se confirmar esta ação.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={cancelLogout}
            className="p-1.5 rounded-xl text-[#6C7D72] hover:bg-[#F4F7F5] dark:hover:bg-[#193525] cursor-pointer"
            aria-label="Fechar confirmação"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {user && (
          <div className="rounded-2xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] px-4 py-3 flex items-center gap-3">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                className="h-9 w-9 rounded-full object-cover shrink-0 border border-[#139E46]/30"
              />
            ) : (
              <div className="h-9 w-9 rounded-full bg-[#139E46] text-white text-xs font-bold flex items-center justify-center shrink-0">
                {user.name
                  .split(' ')
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((p) => p[0]?.toUpperCase())
                  .join('')}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#1A241E] dark:text-[#F1F6F3] truncate">{user.name}</p>
              <p className="text-[11px] text-[#6C7D72] dark:text-[#849B8D] truncate">{user.email}</p>
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={cancelLogout}
            className="h-10 px-5 rounded-full bg-[#F4F7F5] dark:bg-[#0D2417] hover:bg-[#ECF2EE] dark:hover:bg-[#193525] text-xs font-semibold text-[#1A241E] dark:text-[#F1F6F3] cursor-pointer transition-colors"
          >
            Continuar conectado
          </button>
          <button
            type="button"
            onClick={confirmLogout}
            className="h-10 px-5 rounded-full bg-[#EF4444] hover:bg-red-600 text-white text-xs font-semibold cursor-pointer transition-colors"
          >
            Confirmar e sair
          </button>
        </div>
      </div>
    </div>
  );
};
