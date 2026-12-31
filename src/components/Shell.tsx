import { lazy, Suspense, useState } from 'react';
import {
  BarChart3,
  Check,
  ChevronLeft,
  ChevronRight,
  CloudOff,
  CopyPlus,
  CreditCard,
  Layers,
  LogOut,
  Moon,
  RefreshCw,
  Rocket,
  Sun,
  Wallet,
} from 'lucide-react';
import { useData } from '../lib/store';
import { db } from '../lib/supabase';
import { formatCOP, nombreMes, sumarMes } from '../lib/format';
import type { ThemeApi } from '../lib/useTheme';
import { Logo } from './Logo';
import { Spinner, useUI } from './ui';
import { Kpis } from './Kpis';
import { ClonarMesModal } from './ClonarMesModal';
import { Cascada } from '../tabs/Cascada';
import { ControlDiario } from '../tabs/ControlDiario';
import { Deudas } from '../tabs/Deudas';

const Resumen = lazy(() => import('../tabs/Resumen').then((m) => ({ default: m.Resumen })));

const TABS = [
  { id: 'cascada', label: 'Flujo', full: '1. Flujo en Cascada', icon: Layers },
  { id: 'diario', label: 'Diario', full: '2. Control Diario', icon: Wallet },
  { id: 'deudas', label: 'Deudas', full: '3. Deudas y Tarjetas', icon: CreditCard },
  { id: 'resumen', label: 'Resumen', full: '4. Resumen y Respaldo', icon: BarChart3 },
] as const;
type TabId = (typeof TABS)[number]['id'];

export function Shell({ email, theme }: { email: string; theme: ThemeApi }) {
  const data = useData();
  const { confirm } = useUI();
  const [tab, setTab] = useState<TabId>(() => (localStorage.getItem('mym-tab') as TabId) || 'cascada');
  const [clonarOpen, setClonarOpen] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const cambiarTab = (t: TabId) => {
    setTab(t);
    localStorage.setItem('mym-tab', t);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const logout = async () => {
    if (await confirm({ title: 'Cerrar sesión', message: `Saldrás de la cuenta ${email}.`, confirmText: 'Cerrar sesión' }))
      await db().auth.signOut();
  };

  const opcionesMes = [...new Set([...data.meses, data.mes].filter(Boolean))].sort();

  if (data.loading && !data.mes)
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 text-slate-400">
        <Spinner className="size-8" />
        <p className="text-sm">Cargando tus finanzas…</p>
      </div>
    );

  if (data.loadError)
    return (
      <div className="flex min-h-dvh items-center justify-center px-5">
        <div className="card max-w-md p-6 text-center">
          <CloudOff className="mx-auto mb-3 size-10 text-rose-400" />
          <h2 className="text-lg font-bold">No pudimos cargar tus datos</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{data.loadError}</p>
          <div className="mt-5 flex justify-center gap-2">
            <button className="btn-primary" onClick={() => void data.reload()}>
              <RefreshCw className="size-4" /> Reintentar
            </button>
            <button className="btn-ghost" onClick={() => void db().auth.signOut()}>
              <LogOut className="size-4" /> Salir
            </button>
          </div>
        </div>
      </div>
    );

  return (
    <div className="min-h-dvh pb-28 md:pb-10">
      {/* ------------------------------------------------ Header */}
      <header className="pt-safe sticky top-0 z-40 border-b border-slate-200/80 bg-slate-100/85 backdrop-blur-xl dark:border-white/[0.06] dark:bg-[#0b0f17]/85">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2.5">
          <Logo className="size-9" />
          <div className="min-w-0 flex-1">
            <p className="text-base leading-tight font-extrabold tracking-tight">My Money</p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{email}</p>
          </div>
          <SaveBadge />
          <button
            onClick={theme.toggle}
            className="rounded-full p-2.5 text-slate-500 hover:bg-slate-200 dark:text-slate-400 dark:hover:bg-white/10"
            aria-label="Cambiar tema"
            title="Cambiar tema"
          >
            {theme.mode === 'dark' ? <Sun className="size-5" /> : <Moon className="size-5" />}
          </button>
          <button
            onClick={logout}
            className="rounded-full p-2.5 text-slate-500 hover:bg-slate-200 dark:text-slate-400 dark:hover:bg-white/10"
            aria-label="Cerrar sesión"
            title="Cerrar sesión"
          >
            <LogOut className="size-5" />
          </button>
        </div>

        {/* Tabs escritorio */}
        <nav className="mx-auto hidden max-w-6xl gap-1 px-4 pb-2 md:flex" aria-label="Secciones">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => cambiarTab(t.id)}
              className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                tab === t.id
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-white/5'
              }`}
            >
              <t.icon className="size-4" />
              {t.full}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl space-y-4 px-4 pt-4">
        {/* ------------------------------------------------ Selector de mes */}
        <div className="flex items-center gap-2">
          <div className="card flex flex-1 items-center gap-1 p-1">
            <button
              className="rounded-xl p-2.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/5"
              onClick={() => data.setMes(sumarMes(data.mes, -1))}
              aria-label="Mes anterior"
            >
              <ChevronLeft className="size-5" />
            </button>
            <div className="relative flex-1">
              <select
                value={data.mes}
                onChange={(e) => data.setMes(e.target.value)}
                className="w-full appearance-none rounded-xl bg-transparent py-2 text-center text-base font-bold outline-none"
                aria-label="Mes activo"
              >
                {opcionesMes.map((m) => (
                  <option key={m} value={m} className="bg-white text-slate-900 dark:bg-[#121826] dark:text-slate-100">
                    {nombreMes(m)} · {m}
                  </option>
                ))}
              </select>
            </div>
            {data.loadingMes && <Spinner className="size-4 text-slate-400" />}
            <button
              className="rounded-xl p-2.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/5"
              onClick={() => data.setMes(sumarMes(data.mes, 1))}
              aria-label="Mes siguiente"
            >
              <ChevronRight className="size-5" />
            </button>
          </div>
          <button className="btn-primary h-[52px] shrink-0" onClick={() => setClonarOpen(true)}>
            <CopyPlus className="size-4" />
            <span className="hidden sm:inline">Clonar Mes</span>
            <span className="sm:hidden">Clonar</span>
          </button>
        </div>

        {/* ------------------------------------------------ Seed primer uso */}
        {data.dbVacia && (
          <div className="card animate-in overflow-hidden border-emerald-500/40 bg-gradient-to-br from-emerald-500/15 to-sky-500/10 p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="flex-1">
                <p className="text-lg font-bold">¡Bienvenido a My Money!</p>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  Tu base de datos está vacía. Carga el plan de Enero 2027: ingreso de {formatCOP(3250262)}, 13 compromisos (
                  {formatCOP(1797439)}) y tus 4 deudas/tarjetas.
                </p>
              </div>
              <button
                className="btn-primary text-base"
                disabled={seeding}
                onClick={async () => {
                  setSeeding(true);
                  await data.seed();
                  setSeeding(false);
                }}
              >
                {seeding ? <Spinner className="size-4" /> : <Rocket className="size-4" />}
                Cargar mi Plan Inicial Enero 2027
              </button>
            </div>
          </div>
        )}

        <Kpis />

        {/* ------------------------------------------------ Contenido */}
        <section key={tab} className="animate-in">
          {tab === 'cascada' && <Cascada />}
          {tab === 'diario' && <ControlDiario />}
          {tab === 'deudas' && <Deudas />}
          {tab === 'resumen' && (
            <Suspense
              fallback={
                <div className="card flex h-56 items-center justify-center text-slate-400">
                  <Spinner className="size-6" />
                </div>
              }
            >
              <Resumen onClonar={() => setClonarOpen(true)} />
            </Suspense>
          )}
        </section>
      </main>

      {/* Tabs móvil */}
      <nav
        className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/90 backdrop-blur-xl md:hidden dark:border-white/[0.06] dark:bg-[#0b0f17]/90"
        aria-label="Secciones"
      >
        <div className="grid grid-cols-4">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => cambiarTab(t.id)}
              className={`flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold transition ${
                tab === t.id ? 'text-emerald-500' : 'text-slate-500 dark:text-slate-400'
              }`}
              aria-current={tab === t.id ? 'page' : undefined}
            >
              <span className={`rounded-full px-4 py-1 transition ${tab === t.id ? 'bg-emerald-500/15' : ''}`}>
                <t.icon className="size-5" />
              </span>
              {t.label}
            </button>
          ))}
        </div>
      </nav>

      {clonarOpen && <ClonarMesModal onClose={() => setClonarOpen(false)} />}
    </div>
  );
}

function SaveBadge() {
  const { saveStatus } = useData();
  if (saveStatus === 'idle') return null;
  return (
    <span
      className={`animate-in flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
        saveStatus === 'error'
          ? 'bg-rose-500/15 text-rose-500'
          : saveStatus === 'saving'
            ? 'bg-slate-500/15 text-slate-500 dark:text-slate-400'
            : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
      }`}
      aria-live="polite"
    >
      {saveStatus === 'saving' ? (
        <>
          <Spinner className="size-3" /> Guardando…
        </>
      ) : saveStatus === 'saved' ? (
        <>
          <Check className="size-3" /> Guardado
        </>
      ) : (
        <>
          <CloudOff className="size-3" /> Error
        </>
      )}
    </span>
  );
}
