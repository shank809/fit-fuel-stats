import { cn } from '@/lib/utils';
import { todayISO } from '@/lib/macros';
import { CalendarDays } from 'lucide-react';

interface DateBannerProps {
  date: string;
  onGoToToday: () => void;
  className?: string;
}

export function DateBanner({ date, onGoToToday, className }: DateBannerProps) {
  const today = todayISO();
  if (date === today) return null;

  const isFuture = date > today;
  const label = new Date(date + 'T12:00:00').toLocaleDateString(undefined, {
    weekday: 'long', month: 'short', day: 'numeric',
  });

  return (
    <div className={cn(
      'flex items-center justify-between gap-2 rounded-xl border px-3 py-2 mb-3 text-xs',
      isFuture
        ? 'bg-sky-500/10 border-sky-500/20 text-sky-700 dark:text-sky-300'
        : 'bg-amber-500/10 border-amber-500/20 text-amber-700 dark:text-amber-300',
      className
    )}>
      <span className="flex items-center gap-1.5 font-medium">
        <CalendarDays className="h-3.5 w-3.5 shrink-0" />
        Viewing {label}
      </span>
      <button
        onClick={onGoToToday}
        className="shrink-0 font-semibold underline underline-offset-2 hover:no-underline transition"
      >
        Go to today
      </button>
    </div>
  );
}
