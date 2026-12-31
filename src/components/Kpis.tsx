import { useState } from 'react';
import { Check, Lock, Pencil, Plus, ShieldCheck, TrendingDown, TrendingUp, Wallet, X } from 'lucide-react';
import { useData } from '../lib/store';
import { formatCOP, pct } from '../lib/format';
import { MoneyInput, ProgressBar } from './ui';

export function Kpis() {
  const { kpis, ingreso, saveIngreso, movimientos } = useData();
  const [editando, setEditando] = useState(false);
  const [base, setBase] = useState(0);
  const [extra, setExtra] = useState(0);
  const [sumar, setSumar] = useState(0);

  const abrir = () => {
    setBase(ingreso?.base ?? 0);
    setExtra(ingreso?.extra ?? 0);
    setSumar(0);
    setEditando(true);
  };
  const guardar = async () => {
    setEditando(false);
    await saveIngreso(base, extra + sumar);
  };
  const sumarRapido = async () => {
    if (!sumar) return;
    const nuevoExtra = (ingreso?.extra ?? 0) + sumar;
    setExtra(nuevoExtra);
    setSumar(0);
    setEditando(false);
    await saveIngreso(ingreso?.base ?? base, nuevoExtra);
  };

  const libre = kpis.dineroLibre;
  const pagados = movimientos.filter((m) => m.estado === 'Pagado').length;

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
      {/* 1. Total ingresos */}
      <div className={`card p-4 ${editando ? 'col-span-2 md:col-span-2' : ''}`}>
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <TrendingUp className="size-3.5 text-sky-500" /> Total Ingresos
          </span>
          {!editando ? (
            <button
              onClick={abrir}
              className="-m-1 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-emerald-500 dark:hover:bg-white/5"
              aria-label="Editar ingresos"
            >
              <Pencil className="size-4" />
            </button>
          ) : (
            <button onClick={() => setEditando(false)} className="-m-1 rounded-lg p-1.5 text-slate-400" aria-label="Cancelar">
              <X className="size-4" />
            </button>
          )}
        </div>
        {!editando ? (
          <button onClick={abrir} className="mt-1 block text-left">
            <p className="num text-xl font-extrabold tracking-tight md:text-2xl">{formatCOP(kpis.totalIngresos)}</p>
            <p className="num mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Base {formatCOP(ingreso?.base ?? 0)}
              {(ingreso?.extra ?? 0) > 0 && <> · Extra {formatCOP(ingreso?.extra ?? 0)}</>}
            </p>
          </button>
        ) : (
          <div className="mt-3 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label">Base</label>
                <MoneyInput value={base} onChange={setBase} autoFocus />
              </div>
              <div>
                <label className="label">Extra total</label>
                <MoneyInput value={extra} onChange={setExtra} />
              </div>
            </div>
            <div>
              <label className="label">Sumar horas extras / extra</label>
              <div className="flex gap-2">
                <MoneyInput value={sumar} onChange={setSumar} className="flex-1" placeholder="Ej. 85.000" />
                <button className="btn-ghost shrink-0" onClick={sumarRapido} disabled={!sumar}>
                  <Plus className="size-4" /> Sumar
                </button>
              </div>
            </div>
            <button className="btn-primary w-full" onClick={guardar}>
              <Check className="size-4" /> Guardar {formatCOP(base + extra + sumar)}
            </button>
          </div>
        )}
      </div>

      {/* 2. Compromisos */}
      <div className="card p-4">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
          <Wallet className="size-3.5 text-violet-400" /> Compromisos Fijos
        </span>
        <p className="num mt-1 text-xl font-extrabold tracking-tight md:text-2xl">{formatCOP(kpis.totalCompromisos)}</p>
        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
          {movimientos.length} compromisos · {pagados} pagados
        </p>
      </div>

      {/* 3. Piso intocable */}
      <div className="card p-4">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
          <Lock className="size-3.5 text-amber-400" /> Piso Intocable
        </span>
        <p className="num mt-1 text-xl font-extrabold tracking-tight text-amber-600 md:text-2xl dark:text-amber-300">
          {formatCOP(kpis.pisoPendiente)}
        </p>
        <div className="mt-2">
          <ProgressBar value={pct(kpis.pagado, kpis.totalCompromisos)} tone="emerald" />
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {Math.round(pct(kpis.pagado, kpis.totalCompromisos))}% pagado
          </p>
        </div>
      </div>

      {/* 4. Gastos diarios efectivo/débito */}
      <div className="card p-4">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
          <TrendingDown className="size-3.5 text-rose-400" /> Gastos Diarios
        </span>
        <p className="num mt-1 text-xl font-extrabold tracking-tight md:text-2xl">{formatCOP(kpis.gastosEfectivo)}</p>
        <p className="num mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
          Efectivo/Débito{kpis.gastosTarjeta > 0 && <> · Tarjetas {formatCOP(kpis.gastosTarjeta)}</>}
        </p>
      </div>

      {/* 5. Dinero libre real */}
      <div
        className={`card order-first col-span-2 p-4 md:order-none md:col-span-1 ${
          libre >= 0
            ? 'border-emerald-500/40 bg-gradient-to-br from-emerald-500/15 to-transparent'
            : 'border-rose-500/40 bg-gradient-to-br from-rose-500/15 to-transparent'
        }`}
      >
        <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
          <ShieldCheck className={`size-3.5 ${libre >= 0 ? 'text-emerald-500' : 'text-rose-500'}`} /> Dinero Libre Real
        </span>
        <p
          className={`num mt-1 text-3xl font-black tracking-tight md:text-2xl ${
            libre >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
          }`}
        >
          {formatCOP(libre)}
        </p>
        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">Ingresos − Compromisos − Gastos efectivo</p>
      </div>
    </div>
  );
}
