import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, CheckCircle2, AlertCircle, AlertTriangle, Info } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

interface Toast {
  id: string;
  message: string;
  type: ToastType;
}

// Global toast queue
let toastListeners: ((toasts: Toast[]) => void)[] = [];
let toasts: Toast[] = [];

function notify(listeners: typeof toastListeners, newToasts: Toast[]) {
  listeners.forEach(fn => fn(newToasts));
}

export function showToast(message: string, type: ToastType = 'success') {
  const id = String(Date.now() + Math.random());
  toasts = [...toasts, { id, message, type }];
  notify(toastListeners, toasts);
  setTimeout(() => {
    toasts = toasts.filter(t => t.id !== id);
    notify(toastListeners, toasts);
  }, 4000);
}

const icons = {
  success: <CheckCircle2 className="w-4 h-4 text-emerald-400" />,
  error:   <AlertCircle  className="w-4 h-4 text-red-400" />,
  warning: <AlertTriangle className="w-4 h-4 text-amber-400" />,
  info:    <Info          className="w-4 h-4 text-blue-400" />,
};

const styles: Record<ToastType, string> = {
  success: 'border-emerald-500/30 bg-emerald-500/10',
  error:   'border-red-500/30 bg-red-500/10',
  warning: 'border-amber-500/30 bg-amber-500/10',
  info:    'border-blue-500/30 bg-blue-500/10',
};

export function ToastContainer() {
  const [items, setItems] = useState<Toast[]>([]);

  useEffect(() => {
    const handler = (ts: Toast[]) => setItems([...ts]);
    toastListeners.push(handler);
    return () => { toastListeners = toastListeners.filter(fn => fn !== handler); };
  }, []);

  if (items.length === 0) return null;

  return createPortal(
    <div className="fixed bottom-4 right-4 z-[200] flex flex-col gap-2 max-w-sm w-full px-4">
      {items.map(toast => (
        <div
          key={toast.id}
          className={cn(
            'flex items-start gap-3 p-3 rounded-xl border glass shadow-card animate-slide-up',
            styles[toast.type]
          )}
        >
          <div className="flex-shrink-0 mt-0.5">{icons[toast.type]}</div>
          <p className="text-sm text-primary-c flex-1">{toast.message}</p>
          <button
            onClick={() => {
              toasts = toasts.filter(t => t.id !== toast.id);
              notify(toastListeners, toasts);
            }}
            className="flex-shrink-0 text-muted-c hover:text-primary-c transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>,
    document.body
  );
}
