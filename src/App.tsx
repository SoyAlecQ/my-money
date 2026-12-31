import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase, supabaseConfigurado } from './lib/supabase';
import { DataProvider } from './lib/store';
import { Login } from './components/Login';
import { ConfigFaltante } from './components/ConfigFaltante';
import { Shell } from './components/Shell';
import { Spinner } from './components/ui';
import { useTheme } from './lib/useTheme';

export default function App() {
  const theme = useTheme();
  const [session, setSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(supabaseConfigurado);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth
      .getSession()
      .then(({ data }) => setSession(data.session))
      .finally(() => setChecking(false));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  if (!supabaseConfigurado) return <ConfigFaltante theme={theme} />;

  if (checking)
    return (
      <div className="flex min-h-dvh items-center justify-center text-slate-400">
        <Spinner className="size-8" />
      </div>
    );

  if (!session) return <Login theme={theme} />;

  return (
    <DataProvider key={session.user.id} userId={session.user.id}>
      <Shell email={session.user.email ?? ''} theme={theme} />
    </DataProvider>
  );
}
