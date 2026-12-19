import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastVariant = 'success' | 'error' | 'info';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
}

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

const VARIANT_STYLES: Record<
  ToastVariant,
  { container: string; icon: string; title: string; desc: string }
> = {
  success: {
    container: 'bg-emerald-900 border-emerald-800 text-white',
    icon: 'text-emerald-300',
    title: 'text-white',
    desc: 'text-emerald-100',
  },
  error: {
    container: 'bg-red-900 border-red-800 text-white',
    icon: 'text-red-300',
    title: 'text-white',
    desc: 'text-red-100',
  },
  info: {
    container: 'bg-stone-900 border-stone-800 text-white',
    icon: 'text-stone-300',
    title: 'text-white',
    desc: 'text-stone-200',
  },
};

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-96 z-50 flex flex-col gap-2.5 pointer-events-none"
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((toast) => {
        const style = VARIANT_STYLES[toast.variant];
        const Icon =
          toast.variant === 'success'
            ? CheckCircle2
            : toast.variant === 'error'
              ? AlertCircle
              : Info;

        return (
          <div
            key={toast.id}
            role={toast.variant === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3.5 shadow-lg transition-all ${style.container}`}
          >
            <Icon size={20} className={`shrink-0 mt-0.5 ${style.icon}`} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className={`text-sm font-semibold leading-snug ${style.title}`}>
                {toast.title}
              </p>
              {toast.description && (
                <p className={`mt-0.5 text-xs leading-relaxed ${style.desc}`}>
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="shrink-0 rounded-lg p-1 text-white/75 hover:bg-white/10 hover:text-white transition cursor-pointer"
              aria-label="Cerrar notificación"
            >
              <X size={16} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
