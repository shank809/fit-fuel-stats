import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';
import { todayISO } from '@/lib/macros';

interface DateContextType {
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  resetToToday: () => void;
}

const DateContext = createContext<DateContextType | undefined>(undefined);

export function DateProvider({ children }: { children: ReactNode }) {
  const [selectedDate, setSelectedDateState] = useState<string>(() => {
    const stored = localStorage.getItem('selectedDate');
    return stored || todayISO();
  });

  const setSelectedDate = useCallback((date: string) => {
    setSelectedDateState(date);
    localStorage.setItem('selectedDate', date);
  }, []);

  const resetToToday = useCallback(() => {
    const today = todayISO();
    setSelectedDateState(today);
    localStorage.setItem('selectedDate', today);
  }, []);

  return (
    <DateContext.Provider value={{ selectedDate, setSelectedDate, resetToToday }}>
      {children}
    </DateContext.Provider>
  );
}

export function useDate() {
  const context = useContext(DateContext);
  if (!context) {
    throw new Error('useDate must be used within a DateProvider');
  }
  return context;
}
