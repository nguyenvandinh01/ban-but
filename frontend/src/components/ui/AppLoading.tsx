import { PenIcon } from './Icons';
import { Spinner } from './Button';

export function AppLoading() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg">
        <PenIcon className="h-7 w-7" />
      </span>
      <p className="text-sm font-medium text-slate-600">Đang khởi động PenStore...</p>
      <Spinner className="h-5 w-5 text-indigo-600" />
    </div>
  );
}
