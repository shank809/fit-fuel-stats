import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Loader as Loader2, Activity } from 'lucide-react';

export default function Auth() {
  const { user, loading } = useAuth();
  const nav = useNavigate();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  if (loading) return null;
  if (user) return <Navigate to="/" replace />;

  async function handleResetPassword() {
    if (!email) {
      toast.error('Please enter your email address');
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth`,
      });
      if (error) throw error;
      setResetSent(true);
      toast.success('Password reset email sent — check your inbox');
    } catch (err: any) {
      toast.error(err.message ?? 'Failed to send reset email');
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === 'signup') {
        const { error } = await supabase.auth.signUp({
          email, password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        toast.success('Account created — signing you in…');
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
      nav('/', { replace: true });
    } catch (err: any) {
      toast.error(err.message ?? 'Something went wrong');
    } finally { setBusy(false); }
  }

  return (
    <div className="min-h-screen grid place-items-center px-5 bg-background">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="inline-flex h-14 w-14 rounded-2xl bg-gradient-hero items-center justify-center mb-4 shadow-elevated">
            <Activity className="h-7 w-7 text-accent-foreground" strokeWidth={2.5} />
          </div>
          <h1 className="text-3xl font-bold">Fuel</h1>
          <p className="text-muted-foreground text-sm mt-1">Your private fitness journal</p>
        </div>

        <form onSubmit={submit} className="space-y-4 bg-card p-6 rounded-2xl shadow-card border border-border">
          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" required value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" />
          </div>
          <div>
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" required minLength={6} value={password} onChange={e => setPassword(e.target.value)} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} />
          </div>
          <Button type="submit" className="w-full h-11 text-base" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            {mode === 'signin' ? 'Sign in' : 'Create account'}
          </Button>
          {mode === 'signin' && !resetSent && (
            <button
              type="button"
              onClick={handleResetPassword}
              disabled={busy}
              className="text-sm text-muted-foreground hover:text-foreground w-full text-center"
            >
              Forgot password?
            </button>
          )}
          {resetSent && (
            <p className="text-sm text-muted-foreground text-center">
              Check your email for a password reset link
            </p>
          )}
          <button type="button" onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setResetSent(false); }} className="text-sm text-muted-foreground hover:text-foreground w-full text-center">
            {mode === 'signin' ? "No account? Sign up" : 'Have an account? Sign in'}
          </button>
        </form>
      </div>
    </div>
  );
}
