import { CheckIcon, XIcon } from './Icons';
import { useToastStore } from '../../stores/toast.store';

const styles = {
  success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  error: 'border-red-200 bg-red-50 text-red-800',
  info: 'border-slate-200 bg-white text-slate-700',
} as const;

export function ToastHost() {
  const toasts = useToastStore((state) => state.toasts);
  const dismiss = useToastStore((state) => state.dismiss);

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2">
      {toasts.map((item) => (
        <div
          key={item.id}
          role="status"
          className={`pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg ${styles[item.type]}`}
        >
          {item.type === 'success' && <CheckIcon className="mt-0.5 h-4 w-4" />}
          <span className="flex-1">{item.message}</span>
          <button onClick={() => dismiss(item.id)} aria-label="Đóng thông báo">
            <XIcon className="h-4 w-4 opacity-60" />
          </button>
        </div>
      ))}
    </div>
  );
}
