import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Circle,
  Layers,
  Pencil,
  Plus,
  Repeat,
  Trash2,
} from 'lucide-react';
import { useData } from '../lib/store';
import { formatCOP } from '../lib/format';
import { CATEGORIAS, type Categoria, type Movimiento } from '../lib/types';
import { EmptyState, Field, Modal, MoneyInput, useUI } from '../components/ui';

type Filtro = 'Todos' | 'Pendientes' | 'Pagados';

export const COLOR_CATEGORIA: Record<Categoria, string> = {
  Vivienda: '#38bdf8',
  Servicios: '#a78bfa',
  Crédito: '#f87171',
  Tarjeta: '#fb923c',
  Salud: '#34d399',
  Hogar: '#facc15',
  Personal: '#f472b6',
  Otros: '#94a3b8',
};

export function Cascada() {
  const { movimientos, kpis, toggleEstado, removeMovimiento, moveMovimiento } = useData();
  const { confirm } = useUI();
  const [filtro, setFiltro] = useState<Filtro>('Todos');
  const [editar, setEditar] = useState<Movimiento | 'nuevo' | null>(null);

  // Saldo en cascada calculado sobre la lista completa (independiente del filtro).
  const filas = useMemo(() => {
    let saldo = kpis.totalIngresos;
    return [...movimientos]
      .sort((a, b) => a.orden - b.orden)
      .map((m, idx) => {
        saldo -= m.valor;
        return { m, saldo, idx };
      });
  }, [movimientos, kpis.totalIngresos]);

  const visibles = filas.filter(({ m }) =>
    filtro === 'Todos' ? true : filtro === 'Pendientes' ? m.estado === 'Pendiente' : m.estado === 'Pagado',
  );
  const conteo = {
    Todos: movimientos.length,
    Pendientes: movimientos.filter((m) => m.estado === 'Pendiente').length,
    Pagados: movimientos.filter((m) => m.estado === 'Pagado').length,
  };

  const borrar = async (m: Movimiento) => {
    if (
      await confirm({
        title: 'Eliminar compromiso',
        message: `¿Eliminar "${m.concepto}" (${formatCOP(m.valor)})? Esta acción no se puede deshacer.`,
        confirmText: 'Eliminar',
        danger: true,
      })
    )
      await removeMovimiento(m.id);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1 rounded-2xl bg-slate-200/70 p-1 dark:bg-white/5" role="tablist">
          {(['Todos', 'Pendientes', 'Pagados'] as Filtro[]).map((f) => (
            <button
              key={f}
              role="tab"
              aria-selected={filtro === f}
              onClick={() => setFiltro(f)}
              className={`rounded-xl px-3 py-2 text-sm font-semibold transition ${
                filtro === f
                  ? 'bg-white text-slate-900 shadow dark:bg-[#1b2333] dark:text-white'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {f} <span className="num text-xs opacity-60">{conteo[f]}</span>
            </button>
          ))}
        </div>
        <button className="btn-primary" onClick={() => setEditar('nuevo')}>
          <Plus className="size-4" /> Agregar compromiso
        </button>
      </div>

      {movimientos.length === 0 ? (
        <EmptyState
          icon={<Layers className="size-6" />}
          title="Sin compromisos este mes"
          text="Agrega tus pagos fijos o usa “Clonar Mes” desde el mes anterior."
          action={
            <button className="btn-primary" onClick={() => setEditar('nuevo')}>
              <Plus className="size-4" /> Agregar compromiso
            </button>
          }
        />
      ) : (
        <div className="card overflow-hidden">
          {/* Fila inicial: ingresos */}
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-sky-500/5 px-4 py-3 dark:border-white/5">
            <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">Ingresos del mes</span>
            <span className="num font-bold text-sky-600 dark:text-sky-400">{formatCOP(kpis.totalIngresos)}</span>
          </div>

          {/* Encabezado escritorio */}
          <div className="hidden grid-cols-[2.5rem_1fr_8rem_9rem_8.5rem_7.5rem] gap-3 border-b border-slate-200 px-4 py-2 text-[11px] font-semibold tracking-wide text-slate-500 uppercase md:grid dark:border-white/5 dark:text-slate-400">
            <span>#</span>
            <span>Concepto</span>
            <span className="text-right">Valor</span>
            <span className="text-right">Saldo que va quedando</span>
            <span className="text-center">Estado</span>
            <span className="text-right">Acciones</span>
          </div>

          <ul className="divide-y divide-slate-200 dark:divide-white/5">
            {visibles.map(({ m, saldo, idx }) => {
              const pagado = m.estado === 'Pagado';
              return (
                <li
                  key={m.id}
                  className={`grid grid-cols-[2rem_1fr_auto] items-center gap-x-3 gap-y-2 px-4 py-3 transition md:grid-cols-[2.5rem_1fr_8rem_9rem_8.5rem_7.5rem] ${
                    pagado ? 'bg-emerald-500/[0.04]' : ''
                  }`}
                >
                  <span className="num row-span-2 self-start pt-0.5 text-sm font-bold text-slate-400 md:row-span-1 md:self-center md:pt-0">
                    {m.orden}
                  </span>

                  <div className="min-w-0">
                    <p className={`truncate font-semibold ${pagado ? 'text-slate-400 line-through decoration-1' : ''}`}>
                      {m.concepto}
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <span className="size-2 rounded-full" style={{ background: COLOR_CATEGORIA[m.categoria] ?? '#94a3b8' }} />
                        {m.categoria}
                      </span>
                      {m.recurrente && (
                        <span className="inline-flex items-center gap-0.5" title="Recurrente">
                          <Repeat className="size-3" /> Recurrente
                        </span>
                      )}
                      {m.notas && <span className="truncate">· {m.notas}</span>}
                    </p>
                  </div>

                  <p className="num text-right font-bold">{formatCOP(m.valor)}</p>

                  {/* Saldo + estado en móvil en segunda línea */}
                  <p
                    className={`num col-start-2 text-sm md:col-start-auto md:text-right ${
                      saldo < 0 ? 'font-bold text-rose-500' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <span className="md:hidden">Queda: </span>
                    {formatCOP(saldo)}
                  </p>

                  <button
                    onClick={() => void toggleEstado(m)}
                    className={`col-start-3 row-start-2 flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-bold transition active:scale-95 md:col-start-auto md:row-start-auto ${
                      pagado
                        ? 'bg-emerald-500 text-slate-950'
                        : 'border border-amber-400/60 bg-amber-400/10 text-amber-700 dark:text-amber-300'
                    }`}
                    aria-pressed={pagado}
                    aria-label={`Marcar ${m.concepto} como ${pagado ? 'Pendiente' : 'Pagado'}`}
                  >
                    {pagado ? <CheckCircle2 className="size-4" /> : <Circle className="size-4" />}
                    {m.estado}
                  </button>

                  <div className="col-span-3 flex justify-end gap-1 md:col-span-1">
                    <IconBtn label="Subir" disabled={idx === 0} onClick={() => void moveMovimiento(m.id, -1)}>
                      <ArrowUp className="size-4" />
                    </IconBtn>
                    <IconBtn label="Bajar" disabled={idx === filas.length - 1} onClick={() => void moveMovimiento(m.id, 1)}>
                      <ArrowDown className="size-4" />
                    </IconBtn>
                    <IconBtn label="Editar" onClick={() => setEditar(m)}>
                      <Pencil className="size-4" />
                    </IconBtn>
                    <IconBtn label="Eliminar" danger onClick={() => void borrar(m)}>
                      <Trash2 className="size-4" />
                    </IconBtn>
                  </div>
                </li>
              );
            })}
          </ul>

          {visibles.length === 0 && (
            <p className="px-4 py-6 text-center text-sm text-slate-500">No hay compromisos {filtro.toLowerCase()}.</p>
          )}

          {/* Totales */}
          <div className="grid grid-cols-2 gap-3 border-t border-slate-200 px-4 py-3 text-sm md:grid-cols-3 dark:border-white/5">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Total compromisos</p>
              <p className="num font-bold">{formatCOP(kpis.totalCompromisos)}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Saldo tras compromisos</p>
              <p className={`num font-bold ${kpis.totalIngresos - kpis.totalCompromisos < 0 ? 'text-rose-500' : 'text-emerald-600 dark:text-emerald-400'}`}>
                {formatCOP(kpis.totalIngresos - kpis.totalCompromisos)}
              </p>
            </div>
            <div className="col-span-2 md:col-span-1">
              <p className="text-xs text-slate-500 dark:text-slate-400">Pendiente por pagar</p>
              <p className="num font-bold text-amber-600 dark:text-amber-300">{formatCOP(kpis.pisoPendiente)}</p>
            </div>
          </div>
        </div>
      )}

      {editar && <MovimientoForm mov={editar === 'nuevo' ? null : editar} onClose={() => setEditar(null)} />}
    </div>
  );
}

function IconBtn({
  children,
  label,
  onClick,
  disabled,
  danger,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 disabled:opacity-25 dark:hover:bg-white/5 ${
        danger ? 'hover:text-rose-500' : 'hover:text-slate-700 dark:hover:text-slate-200'
      }`}
    >
      {children}
    </button>
  );
}

function MovimientoForm({ mov, onClose }: { mov: Movimiento | null; onClose: () => void }) {
  const { addMovimiento, editMovimiento } = useData();
  const [concepto, setConcepto] = useState(mov?.concepto ?? '');
  const [categoria, setCategoria] = useState<Categoria>(mov?.categoria ?? 'Otros');
  const [valor, setValor] = useState(mov?.valor ?? 0);
  const [notas, setNotas] = useState(mov?.notas ?? '');
  const [recurrente, setRecurrente] = useState(mov?.recurrente ?? true);
  const [error, setError] = useState('');

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!concepto.trim()) return setError('Escribe el concepto.');
    if (valor <= 0) return setError('El valor debe ser mayor a $0.');
    onClose();
    const datos = { concepto: concepto.trim(), categoria, valor, notas: notas.trim(), recurrente };
    if (mov) await editMovimiento(mov.id, datos);
    else await addMovimiento({ ...datos, estado: 'Pendiente' });
  };

  return (
    <Modal title={mov ? 'Editar compromiso' : 'Nuevo compromiso'} onClose={onClose}>
      <form onSubmit={guardar} className="space-y-4">
        <Field label="Concepto" htmlFor="concepto">
          <input id="concepto" className="input" value={concepto} onChange={(e) => setConcepto(e.target.value)} autoFocus placeholder="Ej. Arriendo" />
        </Field>
        <Field label="Valor" htmlFor="valor">
          <MoneyInput id="valor" value={valor} onChange={setValor} />
        </Field>
        <Field label="Categoría">
          <div className="flex flex-wrap gap-2">
            {CATEGORIAS.map((c) => (
              <button type="button" key={c} onClick={() => setCategoria(c)} className={`chip ${categoria === c ? 'chip-on' : ''}`}>
                <span className="mr-1.5 size-2 rounded-full" style={{ background: COLOR_CATEGORIA[c] }} />
                {c}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Notas" htmlFor="notas">
          <input id="notas" className="input" value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Opcional" />
        </Field>
        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 dark:border-white/10">
          <span>
            <span className="block text-sm font-semibold">Recurrente</span>
            <span className="text-xs text-slate-500 dark:text-slate-400">Se copia al clonar el mes siguiente</span>
          </span>
          <input type="checkbox" className="size-5 accent-emerald-500" checked={recurrente} onChange={(e) => setRecurrente(e.target.checked)} />
        </label>
        {error && <p className="text-sm text-rose-500">{error}</p>}
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn-primary">
            Guardar
          </button>
        </div>
      </form>
    </Modal>
  );
}
