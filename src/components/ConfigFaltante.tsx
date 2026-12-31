import { Moon, Sun, Settings2 } from 'lucide-react';
import type { ThemeApi } from '../lib/useTheme';
import { Logo } from './Logo';

/** Pantalla que aparece cuando faltan VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY. */
export function ConfigFaltante({ theme }: { theme: ThemeApi }) {
  return (
    <div className="flex min-h-dvh items-center justify-center px-5 py-10">
      <button
        onClick={theme.toggle}
        className="absolute top-4 right-4 rounded-full p-2.5 text-slate-500 hover:bg-slate-200 dark:hover:bg-white/10"
        aria-label="Cambiar tema"
      >
        {theme.mode === 'dark' ? <Sun className="size-5" /> : <Moon className="size-5" />}
      </button>
      <div className="card w-full max-w-lg p-6">
        <div className="mb-4 flex items-center gap-3">
          <Logo className="size-11" />
          <div>
            <h1 className="text-xl font-bold">Configura Supabase</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">Falta conectar la base de datos de My Money.</p>
          </div>
        </div>
        <ol className="space-y-3 text-sm text-slate-600 dark:text-slate-300">
          <li className="flex gap-2">
            <Settings2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
            <span>
              Copia <code className="rounded bg-slate-100 px-1 dark:bg-white/10">.env.example</code> como{' '}
              <code className="rounded bg-slate-100 px-1 dark:bg-white/10">.env</code> en la raíz del proyecto.
            </span>
          </li>
          <li className="flex gap-2">
            <Settings2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
            <span>
              Completa <code className="rounded bg-slate-100 px-1 dark:bg-white/10">VITE_SUPABASE_URL</code> y{' '}
              <code className="rounded bg-slate-100 px-1 dark:bg-white/10">VITE_SUPABASE_ANON_KEY</code> (Supabase → Project
              Settings → API).
            </span>
          </li>
          <li className="flex gap-2">
            <Settings2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
            <span>
              Reinicia <code className="rounded bg-slate-100 px-1 dark:bg-white/10">npm run dev</code> (o configura las variables
              en Vercel y vuelve a desplegar).
            </span>
          </li>
        </ol>
      </div>
    </div>
  );
}
