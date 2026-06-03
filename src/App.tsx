import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/hooks/useAuth";
import { DateProvider } from "@/contexts/DateContext";
import RequireAuth from "@/components/RequireAuth";
import AppLayout from "@/components/AppLayout";
import Dashboard from "./pages/Dashboard";
import Food from "./pages/Food";
import Workouts from "./pages/Workouts";
import NewWorkout from "./pages/NewWorkout";
import Steps from "./pages/Steps";
import Report from "./pages/Report";
import History from "./pages/History";
import WeeklyReport from "./pages/WeeklyReport";
import TrainingLoad from "./pages/TrainingLoad";
import Recipes from "./pages/Recipes";
import Settings from "./pages/Settings";
import Auth from "./pages/Auth";
import NotFound from "./pages/NotFound.tsx";

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false } },
});

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner position="top-center" />
      <BrowserRouter>
        <AuthProvider>
          <DateProvider>
            <Routes>
              <Route path="/auth" element={<Auth />} />
              <Route element={<RequireAuth><AppLayout /></RequireAuth>}>
                <Route path="/" element={<Dashboard />} />
                <Route path="/food" element={<Food />} />
                <Route path="/workouts" element={<Workouts />} />
                <Route path="/workouts/new" element={<NewWorkout />} />
                <Route path="/steps" element={<Steps />} />
                <Route path="/report" element={<Report />} />
                <Route path="/history" element={<History />} />
                <Route path="/weekly-report" element={<WeeklyReport />} />
                <Route path="/training-load" element={<TrainingLoad />} />
                <Route path="/recipes" element={<Recipes />} />
                <Route path="/settings" element={<Settings />} />
              </Route>
              <Route path="*" element={<NotFound />} />
            </Routes>
          </DateProvider>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
