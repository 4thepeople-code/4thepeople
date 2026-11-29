'use client';

import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
  contentClassName?: string;
}

export function Modal({
  isOpen,
  onClose,
  title,
  children,
  maxWidth = 'max-w-xl',
  contentClassName,
}: ModalProps) {
  const { isDark } = useTheme();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 overflow-y-auto">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-xs transition-opacity duration-200"
        onClick={onClose}
      />

      {/* Dialog - Mobile Bottom Sheet to Desktop Modal */}
      <div
        className={`relative w-full ${maxWidth} max-h-[90dvh] sm:max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-3xl shadow-2xl border transition-all z-10 overflow-hidden animate-in fade-in slide-in-from-bottom-4 sm:slide-in-from-bottom-0 sm:zoom-in-95 duration-200 ${
          isDark
            ? 'bg-[#151D2A] border-slate-700/80 text-slate-100'
            : 'bg-white border-[#E2E0D5] text-[#0F172A]'
        }`}
      >
        {/* Mobile Pull Bar */}
        <div className="sm:hidden pt-2.5 pb-0.5 flex justify-center shrink-0">
          <span className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Header */}
        <div
          className={`flex items-center justify-between px-5 sm:px-6 py-3.5 sm:py-4 border-b shrink-0 ${
            isDark ? 'border-slate-800 bg-[#151D2A]' : 'border-[#E8E6DF] bg-slate-50/60'
          }`}
        >
          <h3
            className={`text-lg font-bold font-['Syne',sans-serif] uppercase tracking-tight ${
              isDark ? 'text-white' : 'text-[#0F172A]'
            }`}
          >
            {title}
          </h3>
          <button
            onClick={onClose}
            className={`p-1.5 rounded-full transition-colors cursor-pointer ${
              isDark
                ? 'text-slate-400 hover:text-white hover:bg-slate-800'
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200'
            }`}
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content with Smooth Scrolling */}
        <div className={`overflow-y-auto flex-1 overscroll-contain ${contentClassName ?? 'p-5 sm:p-6'}`}>
          {children}
        </div>
      </div>
    </div>
  );
}

export default Modal;

