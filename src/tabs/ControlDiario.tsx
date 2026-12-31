import { useMemo, useState } from 'react';
import { AlertTriangle, CalendarDays, CreditCard, Pencil, Plus, Receipt, Trash2, Users } from 'lucide-react';
import { useData } from '../lib/store';
import { deudaDeMedio } from '../lib/api';
import { cicloTarjeta, formatCOP, formatFecha, nombreMes, pct, todayBogota } from '../lib/format';
import {
  MEDIOS,
  MEDIOS_TARJETA,
  TIPOS_GASTO,
  esMedioTarjeta,
  type GastoDiario,
  type Medio,
  type NewGasto,
  type TipoGasto,
} from '../lib/types';
import { EmptyState, Field, Modal, MoneyInput, ProgressBar, SectionTitle, Spinner, useUI } from '../components/ui';

export function ControlDiario() {
  const { gastos, mes, removeGasto } = useData();
  const { confirm } = useUI();
  const [fTipo, setFTipo] = useState<string>('Todos');
  const [fMedio, setFMedio] = useState<string>('Todos');
  const [editar, setEditar] = useState<GastoDiario | null>(null);

  const filtrados = gastos.filter(
    (g) => (fTipo === 'Todos' || g.tipo === fTipo) && (fMedio === 'Todos' || g.medio === fMedio),
  );
  const porDia = useMemo(() => {
    const map = new Map<string, GastoDiario[]>();
    for (const g of filtrados) map.set(g.fecha, [...(map.get(g.fecha) ?? []), g]);
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtrados]);
  const totalFiltrado = filtrados.reduce((s, g) => s + g.valor, 0);

  const borrar = async (g: GastoDiario) => {
    if (
      await confirm({
        title: 'Eliminar gasto',
        message: `¿Eliminar "${g.descripcion}" por ${formatCOP(g.valor)}?${esMedioTarjeta(g.medio) ? ' También se descontará del saldo de la tarjeta.' : ''}`,
        confirmText: 'Eliminar',
        danger: true,
      })
    )
      await removeGasto(g);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,26rem)_1fr]">
      <div className="space-y-4">
        <div className="card p-4">
          <SectionTitle>Anotar gasto</SectionTitle>
          <GastoForm />
        </div>
        <TarjetasCupo />
      </div>

      <div>
        <SectionTitle
          right={
            <span className="num text-sm font-semibold text-slate-500 dark:text-slate-400">{formatCOP(totalFiltrado)}</span>
          }
        >
          Historial · {nombreMes(mes)}
        </SectionTitle>

        <div className="mb-3 grid grid-cols-2 gap-2">
          <select className="input py-2.5 text-sm" value={fTipo} onChange={(e) => setFTipo(e.target.value)} aria-label="Filtrar por tipo">
            <option value="Todos">Todos los tipos</option>
            {TIPOS_GASTO.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <select className="input py-2.5 text-sm" value={fMedio} onChange={(e) => setFMedio(e.target.value)} aria-label="Filtrar por medio">
            <option value="Todos">Todos los medios</option>
            {MEDIOS.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </div>

        {porDia.length === 0 ? (
          <EmptyState
            icon={<Receipt className="size-6" />}
            title={gastos.length ? 'Nada con esos filtros' : 'Aún no hay gastos este mes'}
            text={gastos.length ? 'Prueba con otro tipo o medio.' : 'Anota tu primer gasto con el formulario.'}
          />
        ) : (
          <div className="space-y-3">
            {porDia.map(([fecha, items]) => (
              <div key={fecha} className="card overflow-hidden">
                <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2 text-xs font-semibold text-slate-500 dark:border-white/5 dark:text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <CalendarDays className="size-3.5" /> {formatFecha(fecha)}
                    {fecha === todayBogota() && <span className="rounded bg-emerald-500/15 px-1.5 text-emerald-600 dark:text-emerald-400">Hoy</span>}
                  </span>
                  <span className="num">{formatCOP(items.reduce((s, g) => s + g.valor, 0))}</span>
                </div>
                <ul className="divide-y divide-slate-200 dark:divide-white/5">
                  {items.map((g) => (
                    <li key={g.id} className="flex items-center gap-3 px-4 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{g.descripcion}</p>
                        <p className="mt-0.5 flex flex-wrap gap-1.5 text-[11px]">
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600 dark:bg-white/5 dark:text-slate-300">{g.tipo}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 ${
                              esMedioTarjeta(g.medio)
                                ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                                : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            }`}
                          >
                            {g.medio}
                          </span>
                          {g.valor_total != null && g.valor_total > g.valor && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-sky-700 dark:text-sky-300">
                              <Users className="size-3" /> Compartido
                            </span>
                          )}
                        </p>
                      </div>
                      <div className="num text-right">
                        <span className="block font-bold">{formatCOP(g.valor)}</span>
                        {g.valor_total != null && g.valor_total > g.valor && (
                          <span className="block text-[11px] text-sky-600 dark:text-sky-400">
                            Total {formatCOP(g.valor_total)} ({Math.round((g.valor / g.valor_total) * 100)}%)
                          </span>
                        )}
                      </div>
                      <div className="flex">
                        <button onClick={() => setEditar(g)} className="rounded-lg p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200" aria-label="Editar gasto">
                          <Pencil className="size-4" />
                        </button>
                        <button onClick={() => void borrar(g)} className="rounded-lg p-2 text-slate-400 hover:text-rose-500" aria-label="Eliminar gasto">
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>

      {editar && (
        <Modal title="Editar gasto" onClose={() => setEditar(null)}>
          <GastoForm gasto={editar} onDone={() => setEditar(null)} />
        </Modal>
      )}
    </div>
  );
}

function GastoForm({ gasto, onDone }: { gasto?: GastoDiario; onDone?: () => void }) {
  const { addGasto, editGasto, deudas, mes } = useData();
  const { toast } = useUI();
  const hoy = todayBogota();
  // Si el mes activo no es el actual, sugerimos una fecha dentro del mes activo.
  const fechaDefecto = hoy.startsWith(mes) || !mes ? hoy : `${mes}-01`;
  const esCompInicial = Boolean(gasto?.valor_total && gasto.valor_total > gasto.valor);
  const [fecha, setFecha] = useState(gasto?.fecha ?? fechaDefecto);
  const [descripcion, setDescripcion] = useState(gasto?.descripcion ?? '');
  const [compartido, setCompartido] = useState(esCompInicial);
  const [valorTotal, setValorTotal] = useState(gasto?.valor_total ?? 0);
  const [valor, setValor] = useState(gasto?.valor ?? 0);
  const [medio, setMedio] = useState<Medio>(gasto?.medio ?? ((localStorage.getItem('mym-medio') as Medio) || 'Efectivo / Nequi'));
  const [tipo, setTipo] = useState<TipoGasto>(gasto?.tipo ?? 'Mercado');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const tarjeta = esMedioTarjeta(medio) ? deudaDeMedio(deudas, medio) : undefined;
  const extraPrevio = gasto && gasto.medio === medio ? gasto.valor : 0;
  const usoTras = tarjeta ? tarjeta.saldo_actual - extraPrevio + valor : 0;
  const pctTras = tarjeta ? pct(usoTras, tarjeta.monto_inicial_o_cupo) : 0;

  const toggleCompartido = (checked: boolean) => {
    setCompartido(checked);
    if (checked) {
      if (!valorTotal && valor > 0) setValorTotal(valor * 2);
    } else {
      setValorTotal(0);
    }
  };

  const onChangeTotal = (nuevoTotal: number) => {
    setValorTotal(nuevoTotal);
    if (valor === 0 || valor === Math.round(valorTotal / 2)) {
      setValor(Math.round(nuevoTotal / 2));
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!descripcion.trim()) return setError('Escribe una descripción.');
    if (valor <= 0) return setError('Tu parte debe ser mayor a $0.');
    if (compartido && valorTotal <= valor) return setError('El valor total debe ser mayor a tu parte.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return setError('Fecha inválida.');
    const g: NewGasto = {
      mes: fecha.slice(0, 7),
      fecha,
      descripcion: descripcion.trim(),
      medio,
      tipo,
      valor,
      valor_total: compartido ? valorTotal : null,
    };
    setBusy(true);
    const ok = gasto ? await editGasto(gasto, g) : await addGasto(g);
    setBusy(false);
    if (!ok) return;
    localStorage.setItem('mym-medio', medio);
    if (g.mes !== mes) toast(`Guardado en ${nombreMes(g.mes)} (según la fecha).`, 'info');
    if (gasto) onDone?.();
    else {
      setDescripcion('');
      setValor(0);
      setValorTotal(0);
      setCompartido(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid grid-cols-[1fr_9.5rem] gap-2">
        <Field label="Descripción" htmlFor="desc">
          <input
            id="desc"
            className="input"
            placeholder="Ej. Almuerzo"
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            autoComplete="off"
            enterKeyHint="next"
          />
        </Field>
        <Field label="Fecha" htmlFor="fecha">
          <input id="fecha" type="date" className="input px-2 text-sm" value={fecha} onChange={(e) => setFecha(e.target.value)} />
        </Field>
      </div>

      <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-white/10">
        <span className="flex items-center gap-1.5 font-semibold">
          <Users className="size-3.5 text-sky-500" /> Gasto compartido
        </span>
        <input type="checkbox" className="size-4 accent-sky-500" checked={compartido} onChange={(e) => toggleCompartido(e.target.checked)} />
      </label>

      {compartido ? (
        <div className="space-y-2.5 rounded-2xl border border-sky-500/30 bg-sky-500/[0.05] p-3">
          <div className="grid grid-cols-2 gap-2">
            <Field label="Valor total" htmlFor="valor-total-gasto">
              <MoneyInput id="valor-total-gasto" value={valorTotal} onChange={onChangeTotal} />
            </Field>
            <Field label="Tu parte" htmlFor="valor-gasto">
              <MoneyInput id="valor-gasto" value={valor} onChange={setValor} />
            </Field>
          </div>
          <div className="flex items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={() => setValor(Math.round(valorTotal / 2))}
              disabled={valorTotal <= 0}
              className={`chip min-h-7 py-0.5 text-xs ${valorTotal > 0 && valor === Math.round(valorTotal / 2) ? 'chip-on' : ''}`}
            >
              50% (÷2)
            </button>
            {valorTotal > valor && valor > 0 && (
              <span className="num text-sky-600 dark:text-sky-400">
                Otra parte: <b>{formatCOP(valorTotal - valor)}</b>
              </span>
            )}
          </div>
        </div>
      ) : (
        <Field label="Valor" htmlFor="valor-gasto">
          <MoneyInput id="valor-gasto" value={valor} onChange={setValor} />
        </Field>
      )}
      <Field label="Medio de pago">
        <div className="grid grid-cols-2 gap-2">
          {MEDIOS.map((m) => (
            <button
              type="button"
              key={m}
              onClick={() => setMedio(m)}
              className={`chip rounded-xl ${medio === m ? (esMedioTarjeta(m) ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300' : 'chip-on') : ''}`}
            >
              {esMedioTarjeta(m) && <CreditCard className="mr-1.5 size-3.5" />}
              {m}
            </button>
          ))}
        </div>
      </Field>
      {esMedioTarjeta(medio) && (
        <p
          className={`flex items-start gap-2 rounded-xl px-3 py-2 text-xs ${
            pctTras > 80 ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300' : 'bg-sky-500/10 text-sky-700 dark:text-sky-300'
          }`}
        >
          {pctTras > 80 ? <AlertTriangle className="mt-0.5 size-3.5 shrink-0" /> : <CreditCard className="mt-0.5 size-3.5 shrink-0" />}
          <span>
            No descuenta del efectivo del mes: se suma al saldo de la tarjeta.
            {tarjeta && (
              <>
                {' '}
                Quedaría en <b className="num">{formatCOP(usoTras)}</b> de {formatCOP(tarjeta.monto_inicial_o_cupo)} ({Math.round(pctTras)}%).
              </>
            )}
          </span>
        </p>
      )}
      <Field label="Tipo">
        <div className="flex flex-wrap gap-2">
          {TIPOS_GASTO.map((t) => (
            <button type="button" key={t} onClick={() => setTipo(t)} className={`chip ${tipo === t ? 'chip-on' : ''}`}>
              {t}
            </button>
          ))}
        </div>
      </Field>
      {error && <p className="text-sm text-rose-500">{error}</p>}
      <button type="submit" className="btn-primary w-full text-base" disabled={busy}>
        {busy ? <Spinner className="size-4" /> : <Plus className="size-4" />}
        {gasto ? 'Guardar cambios' : `Anotar ${valor ? formatCOP(valor) : 'gasto'}`}
      </button>
    </form>
  );
}

function TarjetasCupo() {
  const { deudas, gastosCiclo } = useData();
  return (
    <div className="space-y-3">
      {MEDIOS_TARJETA.map((medio) => {
        const d = deudaDeMedio(deudas, medio);
        if (!d)
          return (
            <div key={medio} className="card p-4 text-sm text-slate-500 dark:text-slate-400">
              <p className="font-semibold text-slate-700 dark:text-slate-200">{medio}</p>
              Crea la tarjeta en “Deudas y Tarjetas” (nombre con “{medio.replace('Tarjeta ', '')}”) para ver su cupo.
            </div>
          );
        const cupo = d.monto_inicial_o_cupo;
        const usado = d.saldo_actual;
        const p = pct(usado, cupo);
        const ciclo = d.dia_corte ? cicloTarjeta(d.dia_corte) : null;
        const consumoCiclo = ciclo
          ? gastosCiclo.filter((g) => g.medio === medio && g.fecha >= ciclo.desde && g.fecha <= ciclo.hasta).reduce((s, g) => s + g.valor, 0)
          : 0;
        const tono = usado > cupo ? 'rose' : p > 80 ? 'amber' : 'sky';
        return (
          <div key={medio} className={`card p-4 ${p > 80 ? 'border-amber-500/50' : ''}`}>
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-2 font-semibold">
                <CreditCard className="size-4 text-sky-500" /> {d.nombre}
              </p>
              <span className={`num text-sm font-bold ${p > 80 ? 'text-amber-600 dark:text-amber-300' : 'text-slate-500'}`}>{Math.round(p)}%</span>
            </div>
            <div className="mt-3">
              <ProgressBar value={p} tone={tono} />
            </div>
            <div className="num mt-2 flex justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>
                Usado <b className="text-slate-700 dark:text-slate-200">{formatCOP(usado)}</b> / {formatCOP(cupo)}
              </span>
              <span>
                Disponible <b className={cupo - usado < 0 ? 'text-rose-500' : 'text-emerald-600 dark:text-emerald-400'}>{formatCOP(cupo - usado)}</b>
              </span>
            </div>
            {ciclo && (
              <p className="num mt-2 text-xs text-slate-500 dark:text-slate-400">
                Consumo del ciclo ({formatFecha(ciclo.desde)} – {formatFecha(ciclo.hasta)}): <b>{formatCOP(consumoCiclo)}</b>
              </p>
            )}
            {p > 80 && (
              <p className="mt-2 flex items-center gap-1.5 rounded-lg bg-amber-500/15 px-2.5 py-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                <AlertTriangle className="size-3.5" />
                {usado > cupo ? '¡Cupo superado!' : 'Más del 80% del cupo utilizado.'}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
