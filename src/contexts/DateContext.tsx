import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from 'react';
import { todayISO } from '@/lib/macros';

interface DateContextType {
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  resetToToday: () => void;
}

const DateContext = createContext<DateContextType | undefined>(undefined);

export function DateProvider({ children }: { children: ReactNode }) {
  const [selectedDate, setSelectedDateState] = useState<string>(() => {
    // Initialize from localStorage if available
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

  // Reset to today on app load if stored date is in the future
  useEffect(() => {
    const today = todayISO();
    if (selectedDate > today) {
      setSelectedDate(today);
    }
  }, [selectedDate, setSelectedDate]);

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
