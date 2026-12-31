import { useMemo, useRef, useState } from 'react';
import {
  AlarmClock,
  ArrowDown,
  ArrowUp,
  CalendarClock,
  CheckCircle2,
  Circle,
  Copy,
  GripVertical,
  Layers,
  Pencil,
  Plus,
  Repeat,
  Trash2,
  Users,
} from 'lucide-react';
import { useData } from '../lib/store';
import { diffDias, fechaISO, formatCOP, nombreMes, todayBogota } from '../lib/format';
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
  const { mes, movimientos, kpis, toggleEstado, removeMovimiento, moveMovimiento, reorderMovimientos } = useData();
  const { confirm, toast } = useUI();
  const [filtro, setFiltro] = useState<Filtro>('Todos');
  const [editar, setEditar] = useState<Movimiento | 'nuevo' | null>(null);

  // Estado de arrastre (funciona con mouse en PC y touch en celular vía Pointer Events).
  const listRef = useRef<HTMLUListElement>(null);
  const [drag, setDrag] = useState<{ id: string; startIdx: number; overIdx: number } | null>(null);
  const dragRef = useRef<{ id: string; startIdx: number; overIdx: number } | null>(null);
  dragRef.current = drag;

  const ordenBase = useMemo(() => [...movimientos].sort((a, b) => a.orden - b.orden), [movimientos]);

  // Lista con vista previa en vivo mientras se arrastra una fila.
  const listaActiva = useMemo(() => {
    if (!drag || drag.startIdx === drag.overIdx) return ordenBase;
    const copia = [...ordenBase];
    const [item] = copia.splice(drag.startIdx, 1);
    if (!item) return ordenBase;
    copia.splice(drag.overIdx, 0, item);
    return copia;
  }, [ordenBase, drag]);

  // Saldo en cascada calculado sobre la lista completa (independiente del filtro).
  const filas = useMemo(() => {
    let saldo = kpis.totalIngresos;
    return listaActiva.map((m, idx) => {
      saldo -= m.valor;
      return { m, saldo, idx };
    });
  }, [listaActiva, kpis.totalIngresos]);

  const visibles = filas.filter(({ m }) =>
    filtro === 'Todos' ? true : filtro === 'Pendientes' ? m.estado === 'Pendiente' : m.estado === 'Pagado',
  );
  const conteo = {
    Todos: movimientos.length,
    Pendientes: movimientos.filter((m) => m.estado === 'Pendiente').length,
    Pagados: movimientos.filter((m) => m.estado === 'Pagado').length,
  };

  const puedeArrastrar = filtro === 'Todos' && movimientos.length > 1;

  const onDragStart = (e: React.PointerEvent<HTMLButtonElement>, id: string, idx: number) => {
    if (!puedeArrastrar) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const next = { id, startIdx: idx, overIdx: idx };
    dragRef.current = next;
    setDrag(next);
  };

  const onDragMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const cur = dragRef.current;
    if (!cur || !listRef.current) return;

    // Auto-scroll suave si el dedo/cursor se acerca al borde superior o inferior.
    if (e.clientY < 80) window.scrollBy(0, -14);
    else if (e.clientY > window.innerHeight - 90) window.scrollBy(0, 14);

    const items = Array.from(listRef.current.querySelectorAll<HTMLLIElement>('[data-row-idx]'));
    if (!items.length) return;
    let target = cur.overIdx;
    for (let i = 0; i < items.length; i++) {
      const rect = items[i].getBoundingClientRect();
      if (e.clientY < rect.top + rect.height / 2) {
        target = i;
        break;
      }
      target = i;
    }
    if (target !== cur.overIdx) {
      const next = { ...cur, overIdx: target };
      dragRef.current = next;
      setDrag(next);
    }
  };

  const onDragEnd = async (e: React.PointerEvent<HTMLButtonElement>, cancelado = false) => {
    const cur = dragRef.current;
    if (!cur) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    setDrag(null);
    if (!cancelado && cur.startIdx !== cur.overIdx) {
      await reorderMovimientos(cur.startIdx, cur.overIdx);
    }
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

  const hoy = todayBogota();
  const alertasVencimiento = useMemo(() => {
    return ordenBase
      .map((m) => ({ m, info: estadoLimite(mes, m.dia_limite, m.estado === 'Pagado', hoy) }))
      .filter((x): x is { m: Movimiento; info: InfoLimite } => Boolean(x.info?.urgente));
  }, [ordenBase, mes, hoy]);

  return (
    <div className="space-y-3">
      {alertasVencimiento.length > 0 && (
        <div className="card border-amber-500/40 bg-amber-500/10 p-3.5 text-sm">
          <p className="flex items-center gap-2 font-bold text-amber-800 dark:text-amber-300">
            <AlarmClock className="size-4 shrink-0" />
            {alertasVencimiento.length === 1
              ? '1 compromiso pendiente por vencer o vencido:'
              : `${alertasVencimiento.length} compromisos pendientes por vencer o vencidos:`}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {alertasVencimiento.map(({ m, info }) => (
              <span
                key={m.id}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  info.nivel === 'vencido' || info.nivel === 'hoy'
                    ? 'bg-rose-500/20 text-rose-700 dark:text-rose-200'
                    : 'bg-amber-500/20 text-amber-800 dark:text-amber-200'
                }`}
              >
                {m.concepto} · {info.corto}
              </span>
            ))}
          </div>
        </div>
      )}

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

          {/* Encabezado escritorio: más grande y centrado */}
          <div className="hidden grid-cols-[4rem_1fr_9.5rem_11.5rem_8.5rem_7.5rem] items-center gap-3 border-b border-slate-200 bg-slate-50/80 px-4 py-3 text-center text-xs font-bold tracking-wide text-slate-700 uppercase md:grid lg:text-sm dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-200">
            <span>#</span>
            <span>Concepto</span>
            <span>Valor</span>
            <span>Saldo que va quedando</span>
            <span>Estado</span>
            <span>Acciones</span>
          </div>

          <ul ref={listRef} className="divide-y divide-slate-200 dark:divide-white/5">
            {visibles.map(({ m, saldo, idx }) => {
              const pagado = m.estado === 'Pagado';
              const arrastrando = drag?.id === m.id;
              const lim = estadoLimite(mes, m.dia_limite, pagado, hoy);
              return (
                <li
                  key={m.id}
                  data-row-idx={idx}
                  className={`grid grid-cols-[3.25rem_1fr_auto] items-center gap-x-3 gap-y-2 px-4 py-3 transition md:grid-cols-[4rem_1fr_9.5rem_11.5rem_8.5rem_7.5rem] ${
                    arrastrando
                      ? 'relative z-10 bg-emerald-500/15 ring-2 ring-emerald-500/60 ring-inset shadow-lg'
                      : pagado
                        ? 'bg-emerald-500/[0.04]'
                        : lim?.nivel === 'vencido' || lim?.nivel === 'hoy'
                          ? 'bg-rose-500/[0.06]'
                          : lim?.nivel === 'pronto'
                            ? 'bg-amber-500/[0.05]'
                            : ''
                  }`}
                >
                  <button
                    type="button"
                    disabled={!puedeArrastrar}
                    onPointerDown={(e) => onDragStart(e, m.id, idx)}
                    onPointerMove={onDragMove}
                    onPointerUp={(e) => void onDragEnd(e, false)}
                    onPointerCancel={(e) => void onDragEnd(e, true)}
                    title={puedeArrastrar ? 'Mantén presionado y arrastra para mover' : 'Cambia al filtro Todos para reordenar'}
                    aria-label={`Mover ${m.concepto} (posición ${idx + 1})`}
                    className={`num row-span-2 -ml-1 flex min-h-11 touch-none select-none items-center justify-center gap-1 rounded-xl px-1 text-sm font-bold transition md:row-span-1 ${
                      puedeArrastrar
                        ? 'cursor-grab text-slate-500 hover:bg-slate-100 hover:text-emerald-600 active:cursor-grabbing dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-emerald-400'
                        : 'cursor-default text-slate-400 opacity-60'
                    }`}
                  >
                    <GripVertical className="size-4 shrink-0 opacity-70" />
                    <span>{idx + 1}</span>
                  </button>

                  <div className="min-w-0">
                    <p className={`truncate font-semibold ${pagado ? 'text-slate-400 line-through decoration-1' : ''}`}>
                      {m.concepto}
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <span className="size-2 rounded-full" style={{ background: COLOR_CATEGORIA[m.categoria] ?? '#94a3b8' }} />
                        {m.categoria}
                      </span>
                      {lim && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            lim.nivel === 'vencido' || lim.nivel === 'hoy'
                              ? 'bg-rose-500/20 text-rose-700 dark:text-rose-300'
                              : lim.nivel === 'pronto'
                                ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                                : 'bg-slate-200/70 text-slate-600 dark:bg-white/10 dark:text-slate-300'
                          }`}
                        >
                          {lim.urgente ? <AlarmClock className="size-3" /> : <CalendarClock className="size-3" />}
                          {lim.texto}
                        </span>
                      )}
                      {m.valor_total != null && m.valor_total > m.valor && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-[11px] font-medium text-sky-700 dark:text-sky-300">
                          <Users className="size-3" /> Compartido
                        </span>
                      )}
                      {m.recurrente && (
                        <span className="inline-flex items-center gap-0.5" title="Recurrente">
                          <Repeat className="size-3" /> Recurrente
                        </span>
                      )}
                      {m.notas && <span className="truncate">· {m.notas}</span>}
                    </p>
                  </div>

                  <div className="num text-right">
                    <p className="font-bold">{formatCOP(m.valor)}</p>
                    {m.valor_total != null && m.valor_total > m.valor && (
                      <p className="text-[11px] text-sky-600 dark:text-sky-400">
                        Total {formatCOP(m.valor_total)} ({Math.round((m.valor / m.valor_total) * 100)}%)
                      </p>
                    )}
                  </div>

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
                    <IconBtn label="Subir" disabled={!puedeArrastrar || idx === 0} onClick={() => void moveMovimiento(m.id, -1)}>
                      <ArrowUp className="size-4" />
                    </IconBtn>
                    <IconBtn label="Bajar" disabled={!puedeArrastrar || idx === filas.length - 1} onClick={() => void moveMovimiento(m.id, 1)}>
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
              <p className="text-xs text-slate-500 dark:text-slate-400">Total compromisos (tu parte)</p>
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

      {/* Resumen de gastos compartidos */}
      <ResumenCompartidos
        mes={mes}
        compartidos={ordenBase.filter((m) => m.valor_total != null && m.valor_total > m.valor)}
        onCopied={() => toast('Desglose de compartidos copiado para enviar.')}
      />

      {editar && <MovimientoForm mov={editar === 'nuevo' ? null : editar} onClose={() => setEditar(null)} />}
    </div>
  );
}

function ResumenCompartidos({
  mes,
  compartidos,
  onCopied,
}: {
  mes: string;
  compartidos: Movimiento[];
  onCopied: () => void;
}) {
  if (!compartidos.length) return null;
  const totalGeneral = compartidos.reduce((s, m) => s + (m.valor_total ?? m.valor), 0);
  const miParte = compartidos.reduce((s, m) => s + m.valor, 0);
  const otraParte = totalGeneral - miParte;

  const copiar = async () => {
    const lineas = [
      `Gastos compartidos — ${nombreMes(mes)}`,
      '',
      ...compartidos.map((m) => {
        const tot = m.valor_total ?? m.valor;
        const otro = tot - m.valor;
        return `• ${m.concepto}: Total ${formatCOP(tot)} | Mi parte ${formatCOP(m.valor)} | Otra parte ${formatCOP(otro)}`;
      }),
      '',
      `Total compartido: ${formatCOP(totalGeneral)}`,
      `Mi parte: ${formatCOP(miParte)}`,
      `Otra parte: ${formatCOP(otraParte)}`,
    ];
    try {
      await navigator.clipboard.writeText(lineas.join('\n'));
      onCopied();
    } catch {
      /* sin permiso de portapapeles */
    }
  };

  return (
    <div className="card border-sky-500/30 bg-sky-500/[0.04] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-bold text-sky-700 dark:text-sky-300">
          <Users className="size-4" /> Gastos compartidos del mes ({compartidos.length})
        </p>
        <button type="button" onClick={() => void copiar()} className="btn-ghost min-h-9 px-3 py-1.5 text-xs">
          <Copy className="size-3.5" /> Copiar desglose
        </button>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-sm">
        <div className="rounded-xl bg-white/70 p-3 dark:bg-white/[0.03]">
          <p className="text-[11px] font-semibold text-slate-500 uppercase dark:text-slate-400">Gasto total</p>
          <p className="num mt-0.5 text-base font-extrabold">{formatCOP(totalGeneral)}</p>
        </div>
        <div className="rounded-xl bg-white/70 p-3 dark:bg-white/[0.03]">
          <p className="text-[11px] font-semibold text-slate-500 uppercase dark:text-slate-400">Tu parte</p>
          <p className="num mt-0.5 text-base font-extrabold text-emerald-600 dark:text-emerald-400">{formatCOP(miParte)}</p>
        </div>
        <div className="rounded-xl bg-white/70 p-3 dark:bg-white/[0.03]">
          <p className="text-[11px] font-semibold text-slate-500 uppercase dark:text-slate-400">Otra parte</p>
          <p className="num mt-0.5 text-base font-extrabold text-sky-600 dark:text-sky-400">{formatCOP(otraParte)}</p>
        </div>
      </div>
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

interface InfoLimite {
  nivel: 'vencido' | 'hoy' | 'pronto' | 'futuro' | 'ok';
  texto: string;
  corto: string;
  urgente: boolean;
}

function estadoLimite(
  mes: string,
  diaLimite: number | null | undefined,
  pagado: boolean,
  hoy: string,
): InfoLimite | null {
  if (!diaLimite || !mes) return null;
  if (pagado) {
    return { nivel: 'ok', texto: `Día ${diaLimite}`, corto: `día ${diaLimite}`, urgente: false };
  }
  const [y, m] = mes.split('-').map(Number);
  if (!y || !m) return null;
  const fecha = fechaISO(y, m, diaLimite);
  const dias = diffDias(hoy, fecha);
  if (dias < 0) {
    return {
      nivel: 'vencido',
      texto: `Vencido hace ${Math.abs(dias)}d (día ${diaLimite})`,
      corto: `vencido hace ${Math.abs(dias)}d`,
      urgente: true,
    };
  }
  if (dias === 0) {
    return {
      nivel: 'hoy',
      texto: `¡Vence hoy! (día ${diaLimite})`,
      corto: 'vence hoy',
      urgente: true,
    };
  }
  if (dias <= 3) {
    return {
      nivel: 'pronto',
      texto: `Vence en ${dias} ${dias === 1 ? 'día' : 'días'} (día ${diaLimite})`,
      corto: `en ${dias}d`,
      urgente: true,
    };
  }
  return {
    nivel: 'futuro',
    texto: `Límite día ${diaLimite} (en ${dias}d)`,
    corto: `día ${diaLimite}`,
    urgente: false,
  };
}

function MovimientoForm({ mov, onClose }: { mov: Movimiento | null; onClose: () => void }) {
  const { addMovimiento, editMovimiento } = useData();
  const esCompInicial = Boolean(mov?.valor_total && mov.valor_total > mov.valor);
  const [concepto, setConcepto] = useState(mov?.concepto ?? '');
  const [categoria, setCategoria] = useState<Categoria>(mov?.categoria ?? 'Otros');
  const [compartido, setCompartido] = useState(esCompInicial);
  const [valorTotal, setValorTotal] = useState(mov?.valor_total ?? 0);
  const [valor, setValor] = useState(mov?.valor ?? 0);
  const [diaLimite, setDiaLimite] = useState(mov?.dia_limite ? String(mov.dia_limite) : '');
  const [notas, setNotas] = useState(mov?.notas ?? '');
  const [recurrente, setRecurrente] = useState(mov?.recurrente ?? true);
  const [error, setError] = useState('');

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
    // Si aún no hay parte personalizada o estaba al 50%, mantenemos el 50% cómodo.
    if (valor === 0 || valor === Math.round(valorTotal / 2)) {
      setValor(Math.round(nuevoTotal / 2));
    }
  };

  const parseDia = (s: string) => {
    if (!s.trim()) return null;
    const n = parseInt(s, 10);
    return Number.isFinite(n) && n >= 1 && n <= 31 ? n : NaN;
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!concepto.trim()) return setError('Escribe el concepto.');
    if (valor <= 0) return setError('Tu parte debe ser mayor a $0.');
    if (compartido && valorTotal <= valor) {
      return setError('En un gasto compartido, el valor total debe ser mayor a tu parte.');
    }
    const dia = parseDia(diaLimite);
    if (Number.isNaN(dia)) return setError('El día límite debe estar entre 1 y 31.');
    onClose();
    const datos = {
      concepto: concepto.trim(),
      categoria,
      valor,
      valor_total: compartido ? valorTotal : null,
      dia_limite: dia,
      notas: notas.trim(),
      recurrente,
    };
    if (mov) await editMovimiento(mov.id, datos);
    else await addMovimiento({ ...datos, estado: 'Pendiente' });
  };

  return (
    <Modal title={mov ? 'Editar compromiso' : 'Nuevo compromiso'} onClose={onClose}>
      <form onSubmit={guardar} className="space-y-4">
        <div className="grid grid-cols-[1fr_6.5rem] gap-2">
          <Field label="Concepto" htmlFor="concepto">
            <input id="concepto" className="input" value={concepto} onChange={(e) => setConcepto(e.target.value)} autoFocus placeholder="Ej. Arriendo" />
          </Field>
          <Field label="Día límite" htmlFor="dia-limite">
            <input
              id="dia-limite"
              className="input num text-center"
              inputMode="numeric"
              placeholder="Ej. 10"
              value={diaLimite}
              onChange={(e) => setDiaLimite(e.target.value.replace(/\D/g, '').slice(0, 2))}
            />
          </Field>
        </div>

        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 dark:border-white/10">
          <span className="flex items-center gap-2.5">
            <Users className="size-4 text-sky-500" />
            <span>
              <span className="block text-sm font-semibold">Gasto compartido</span>
              <span className="text-xs text-slate-500 dark:text-slate-400">Guarda el total y muestra en la tabla solo tu parte</span>
            </span>
          </span>
          <input
            type="checkbox"
            className="size-5 accent-sky-500"
            checked={compartido}
            onChange={(e) => toggleCompartido(e.target.checked)}
          />
        </label>

        {compartido ? (
          <div className="space-y-3 rounded-2xl border border-sky-500/30 bg-sky-500/[0.05] p-3.5">
            <Field label="Valor total del gasto" htmlFor="valor-total">
              <MoneyInput id="valor-total" value={valorTotal} onChange={onChangeTotal} />
            </Field>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Reparto rápido:</span>
              <button
                type="button"
                className={`chip min-h-8 py-1 text-xs ${valorTotal > 0 && valor === Math.round(valorTotal / 2) ? 'chip-on' : ''}`}
                onClick={() => setValor(Math.round(valorTotal / 2))}
                disabled={valorTotal <= 0}
              >
                50% (÷2)
              </button>
              <button
                type="button"
                className={`chip min-h-8 py-1 text-xs ${valorTotal > 0 && valor === Math.round(valorTotal / 3) ? 'chip-on' : ''}`}
                onClick={() => setValor(Math.round(valorTotal / 3))}
                disabled={valorTotal <= 0}
              >
                33% (÷3)
              </button>
            </div>
            <Field label="Tu parte (valor en la tabla)" htmlFor="valor">
              <MoneyInput id="valor" value={valor} onChange={setValor} />
            </Field>
            {valorTotal > valor && valor > 0 && (
              <p className="num flex justify-between rounded-xl bg-white/70 px-3 py-2 text-xs dark:bg-white/[0.04]">
                <span>
                  Tu parte: <b>{Math.round((valor / valorTotal) * 100)}%</b>
                </span>
                <span className="text-sky-600 dark:text-sky-400">
                  Otra parte: <b>{formatCOP(valorTotal - valor)}</b>
                </span>
              </p>
            )}
          </div>
        ) : (
          <Field label="Valor" htmlFor="valor">
            <MoneyInput id="valor" value={valor} onChange={setValor} />
          </Field>
        )}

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
