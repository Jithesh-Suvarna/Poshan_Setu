import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useAuth();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className="pointer-events-auto flex items-start gap-3 bg-white border border-[#E2E8F0] rounded-xl px-4 py-3 shadow-sm text-sm text-[#0F172A]"
        >
          {t.type === 'success' && <CheckCircle2 className="w-4 h-4 text-[#0284C7] shrink-0 mt-0.5" />}
          {t.type === 'error' && <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />}
          {t.type === 'info' && <Info className="w-4 h-4 text-[#0284C7] shrink-0 mt-0.5" />}
          <span className="flex-1 leading-snug">{t.text}</span>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            aria-label="Dismiss notification"
            className="text-[#64748B] hover:text-[#0F172A] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  maxWidth = 'max-w-xl',
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 overflow-y-auto">
      <div
        className={`bg-white border border-[#E2E8F0] rounded-xl w-full ${maxWidth} max-h-[90vh] flex flex-col shadow-lg`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8F0]">
          <h3 className="text-base font-semibold text-[#0F172A]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F0F9FF] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onCancel,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  danger = false,
}: {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
}) {
  if (!open) return null;
  return (
    <Modal open={open} onClose={onCancel} title={title} maxWidth="max-w-md">
      <p className="text-sm text-[#64748B] leading-relaxed mb-6">{message}</p>
      <div className="flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-sm font-medium text-[#0F172A] bg-white border border-[#E2E8F0] rounded-lg hover:bg-[#F0F9FF] transition-colors"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className={`px-4 py-2 text-sm font-medium text-white rounded-lg transition-colors ${
            danger ? 'bg-[#DC2626] hover:bg-[#B91C1C]' : 'bg-[#0284C7] hover:bg-[#0369A1]'
          }`}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="bg-white border border-[#E2E8F0] rounded-xl p-10 text-center">
      <h4 className="text-base font-semibold text-[#0F172A] mb-1.5">{title}</h4>
      <p className="text-sm text-[#64748B] max-w-md mx-auto mb-5">{description}</p>
      {action}
    </div>
  );
}

export function LoadingRows({ rows = 4 }: { rows?: number }) {
  return (
    <div className="bg-white border border-[#E2E8F0] rounded-xl divide-y divide-[#E2E8F0]">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="px-5 py-4 flex items-center gap-4 animate-pulse">
          <div className="h-4 bg-[#E0F2FE] rounded w-1/4" />
          <div className="h-4 bg-[#F0F9FF] rounded w-1/3" />
          <div className="h-4 bg-[#F0F9FF] rounded w-1/5 ml-auto" />
        </div>
      ))}
    </div>
  );
}

export function ScreeningBanner() {
  return (
    <div className="bg-[#F0F9FF] border border-[#E0F2FE] rounded-xl px-4 py-3 text-xs text-[#0F172A] flex items-start gap-2.5">
      <Info className="w-4 h-4 text-[#0284C7] shrink-0 mt-0.5" />
      <p className="leading-relaxed text-[#64748B]">
        <strong className="text-[#0F172A] font-medium">Screening & Academic Prototype Notice:</strong> Anthropometric
        indicators use WHO Child Growth Standards (0–72 months) for screening support only and are not medical
        diagnoses. Refer flagged children to qualified healthcare personnel (PHC / ANM).
      </p>
    </div>
  );
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackTitle,
}: {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}) {
  if (!src) {
    return (
      <div
        className={`bg-[#F0F9FF] border border-[#E0F2FE] flex flex-col items-center justify-center p-4 text-center ${className}`}
      >
        <span className="text-xs font-medium text-[#0284C7]">{fallbackTitle || alt}</span>
      </div>
    );
  }
  return <img src={src} alt={alt} referrerPolicy="no-referrer" className={className} />;
}
