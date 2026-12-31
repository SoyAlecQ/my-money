import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Lock, Mail, Moon, Sun } from 'lucide-react';
import { db } from '../lib/supabase';
import { mensajeError } from '../lib/format';
import type { ThemeApi } from '../lib/useTheme';
import { Spinner, useUI } from './ui';
import { Logo } from './Logo';

export function Login({ theme }: { theme: ThemeApi }) {
  const { toast } = useUI();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [modoRegistro, setModoRegistro] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email || password.length < 6) {
      setError('Escribe tu correo y una contraseña de al menos 6 caracteres.');
      return;
    }
    setBusy(true);
    try {
      if (modoRegistro) {
        const { data, error: err } = await db().auth.signUp({ email, password });
        if (err) throw err;
        if (!data.session) toast('Cuenta creada. Revisa tu correo para confirmarla y luego ingresa.', 'info');
      } else {
        const { error: err } = await db().auth.signInWithPassword({ email, password });
        if (err) throw err;
      }
    } catch (err) {
      setError(mensajeError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-dvh items-center justify-center px-5 py-10">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-32 left-1/2 size-[420px] -translate-x-1/2 rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="absolute right-0 bottom-0 size-[300px] rounded-full bg-sky-500/10 blur-3xl" />
      </div>

      <button
        onClick={theme.toggle}
        className="absolute top-4 right-4 rounded-full p-2.5 text-slate-500 hover:bg-slate-200 dark:text-slate-400 dark:hover:bg-white/10"
        aria-label="Cambiar tema"
      >
        {theme.mode === 'dark' ? <Sun className="size-5" /> : <Moon className="size-5" />}
      </button>

      <div className="relative w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <Logo className="mb-4 size-16 shadow-lg shadow-emerald-500/20" />
          <h1 className="text-3xl font-extrabold tracking-tight">My Money</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Tus finanzas personales, en cascada.</p>
        </div>

        <form onSubmit={submit} className="card space-y-4 p-6" noValidate>
          <h2 className="text-lg font-bold">{modoRegistro ? 'Crear cuenta personal' : 'Iniciar sesión'}</h2>
          <div>
            <label className="label" htmlFor="email">
              Correo
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
              <input
                id="email"
                type="email"
                className="input pl-9"
                autoComplete="email"
                inputMode="email"
                placeholder="tu@correo.com"
                value={email}
                onChange={(e) => setEmail(e.target.value.trim())}
              />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="password">
              Contraseña
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
              <input
                id="password"
                type={show ? 'text' : 'password'}
                className="input pr-11 pl-9"
                autoComplete={modoRegistro ? 'new-password' : 'current-password'}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded-lg p-2 text-slate-400 hover:text-slate-200"
                aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              >
                {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>

          {error && (
            <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-sm text-rose-600 dark:text-rose-300">
              {error}
            </p>
          )}

          <button type="submit" className="btn-primary w-full text-base" disabled={busy}>
            {busy && <Spinner className="size-4" />}
            {modoRegistro ? 'Crear cuenta' : 'Entrar'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-400 dark:text-slate-500">
          {modoRegistro ? (
            <button
              className="underline-offset-2 hover:underline"
              onClick={() => {
                setModoRegistro(false);
                setError(null);
              }}
            >
              Ya tengo cuenta — iniciar sesión
            </button>
          ) : (
            <button
              className="underline-offset-2 opacity-60 hover:underline hover:opacity-100"
              onClick={() => {
                setModoRegistro(true);
                setError(null);
              }}
            >
              ¿Primer uso? Crear cuenta
            </button>
          )}
        </p>
      </div>
    </div>
  );
}
