import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Home, Utensils, Dumbbell, Footprints, BarChart3, Settings } from 'lucide-react';
import { cn } from '@/lib/utils';

const tabs = [
  { to: '/', label: 'Today', icon: Home, end: true },
  { to: '/food', label: 'Food', icon: Utensils },
  { to: '/workouts', label: 'Workout', icon: Dumbbell },
  { to: '/steps', label: 'Steps', icon: Footprints },
  { to: '/report', label: 'Report', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function AppLayout() {
  const loc = useLocation();
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <main className="flex-1 pb-24 max-w-2xl w-full mx-auto">
        <Outlet key={loc.pathname} />
      </main>
      <nav className="fixed bottom-0 inset-x-0 border-t border-border bg-background/95 backdrop-blur-md z-40 safe-bottom">
        <div className="max-w-2xl mx-auto grid grid-cols-6">
          {tabs.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => cn(
                'flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition-colors',
                isActive ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {({ isActive }) => (
                <>
                  <div className={cn(
                    'h-8 w-12 rounded-full grid place-items-center transition-all',
                    isActive && 'bg-accent text-accent-foreground'
                  )}>
                    <Icon className="h-5 w-5" strokeWidth={isActive ? 2.5 : 2} />
                  </div>
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
