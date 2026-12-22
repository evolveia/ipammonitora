import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmDeleteModalProps {
  open: boolean;
  title: string;
  description: string;
  itemLabel?: string;
  confirmText?: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export const ConfirmDeleteModal: React.FC<ConfirmDeleteModalProps> = ({
  open,
  title,
  description,
  itemLabel,
  confirmText = 'Excluir definitivamente',
  onCancel,
  onConfirm,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px] animate-ipam-enter"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-delete-title"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] shadow-2xl p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-xl bg-red-500/12 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h3
                id="confirm-delete-title"
                className="text-base font-bold text-[#1A241E] dark:text-[#F1F6F3]"
              >
                {title}
              </h3>
              <p className="mt-1 text-xs text-[#4D5E54] dark:text-[#B7C9BE] leading-relaxed">
                {description}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1 rounded-lg text-[#6C7D72] hover:bg-[#F4F7F5] dark:hover:bg-[#193525] cursor-pointer"
            aria-label="Fechar janela"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {itemLabel && (
          <div className="rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] px-3.5 py-2.5 text-xs font-semibold text-[#1A241E] dark:text-[#F1F6F3]">
            {itemLabel}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-9 px-4 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] hover:bg-[#ECF2EE] dark:hover:bg-[#193525] text-xs font-semibold text-[#1A241E] dark:text-[#F1F6F3] cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-9 px-4 rounded-xl bg-[#EF4444] hover:bg-red-600 text-white text-xs font-semibold cursor-pointer transition-colors"
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};
