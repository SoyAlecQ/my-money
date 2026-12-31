import { useMemo, useState } from 'react';
import {
  AlarmClock,
  Calculator,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  HandCoins,
  History,
  Landmark,
  Pencil,
  Plus,
  Scissors,
  Trash2,
} from 'lucide-react';
import { useData } from '../lib/store';
import { esCreditoSaldado } from '../lib/api';
import { diffDias, formatCOP, formatFecha, formatMiles, pct, proximaFechaDia, todayBogota } from '../lib/format';
import { TIPOS_ABONO, type DeudaTarjeta, type TipoAbono, type TipoDeuda } from '../lib/types';
import { EmptyState, Field, Modal, MoneyInput, ProgressBar, SectionTitle, Spinner, useUI } from '../components/ui';

export function Deudas() {
  const { deudas } = useData();
  const [form, setForm] = useState<DeudaTarjeta | 'nueva' | null>(null);
  const [pagar, setPagar] = useState<DeudaTarjeta | null>(null);
  const [saldar, setSaldar] = useState<DeudaTarjeta | null>(null);
  const [verHistorico, setVerHistorico] = useState(true);

  const creditosActivos = deudas.filter((d) => d.tipo === 'Crédito' && !esCreditoSaldado(d));
  const creditosSaldados = deudas
    .filter(esCreditoSaldado)
    .sort((a, b) => (b.fecha_saldado ?? '').localeCompare(a.fecha_saldado ?? ''));
  const tarjetas = deudas.filter((d) => d.tipo === 'Tarjeta');
  const totalDeuda = deudas.reduce((s, d) => s + d.saldo_actual, 0);
  const totalCuotas = deudas.filter((d) => d.saldo_actual > 0).reduce((s, d) => s + Math.min(d.cuota_mensual, d.saldo_actual), 0);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <div className="card p-4">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Deuda total</p>
          <p className="num mt-1 text-xl font-extrabold text-rose-600 dark:text-rose-400">{formatCOP(totalDeuda)}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Cuotas del mes</p>
          <p className="num mt-1 text-xl font-extrabold">{formatCOP(totalCuotas)}</p>
        </div>
        <button className="btn-primary col-span-2 h-full min-h-14 text-base md:col-span-1" onClick={() => setForm('nueva')}>
          <Plus className="size-5" /> Agregar Deuda / Tarjeta
        </button>
      </div>

      {deudas.length === 0 && (
        <EmptyState
          icon={<Landmark className="size-6" />}
          title="Sin deudas registradas"
          text="Registra tus créditos y tarjetas para seguir su amortización y fechas de pago."
        />
      )}

      {creditosActivos.length > 0 && (
        <section>
          <SectionTitle>Créditos activos</SectionTitle>
          <div className="grid gap-3 md:grid-cols-2">
            {creditosActivos.map((d) => (
              <DeudaCard key={d.id} d={d} onPagar={() => setPagar(d)} onSaldar={() => setSaldar(d)} onEditar={() => setForm(d)} />
            ))}
          </div>
        </section>
      )}

      {tarjetas.length > 0 && (
        <section>
          <SectionTitle>Tarjetas de crédito</SectionTitle>
          <div className="grid gap-3 md:grid-cols-2">
            {tarjetas.map((d) => (
              <DeudaCard key={d.id} d={d} onPagar={() => setPagar(d)} onEditar={() => setForm(d)} />
            ))}
          </div>
        </section>
      )}

      {creditosActivos.length > 0 && <Simulador />}

      {creditosSaldados.length > 0 && (
        <section>
          <SectionTitle
            right={
              <button
                type="button"
                onClick={() => setVerHistorico((v) => !v)}
                className="btn-ghost min-h-8 px-3 py-1 text-xs"
              >
                {verHistorico ? 'Ocultar' : 'Mostrar'} ({creditosSaldados.length})
              </button>
            }
          >
            <span className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
              <History className="size-4" /> Histórico de deudas pagadas
            </span>
          </SectionTitle>
          {verHistorico && (
            <div className="grid gap-3 md:grid-cols-2">
              {creditosSaldados.map((d) => (
                <DeudaCard key={d.id} d={d} onPagar={() => setPagar(d)} onEditar={() => setForm(d)} />
              ))}
            </div>
          )}
        </section>
      )}

      {form && <DeudaForm deuda={form === 'nueva' ? null : form} onClose={() => setForm(null)} />}
      {pagar && <PagoForm deuda={pagar} onClose={() => setPagar(null)} />}
      {saldar && <SaldarModal deuda={saldar} onClose={() => setSaldar(null)} />}
    </div>
  );
}

function FechaChip({ label, dia, icon, alertar }: { label: string; dia: number; icon: React.ReactNode; alertar: boolean }) {
  const hoy = todayBogota();
  const fecha = proximaFechaDia(dia, hoy);
  const dias = diffDias(hoy, fecha);
  const urgente = alertar && dias <= 5;
  return (
    <div
      className={`flex-1 rounded-xl px-3 py-2 ${
        urgente ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300' : 'bg-slate-100 text-slate-600 dark:bg-white/5 dark:text-slate-300'
      }`}
    >
      <p className="flex items-center gap-1 text-[11px] font-semibold uppercase opacity-80">
        {icon} {label} · día {dia}
      </p>
      <p className="num text-sm font-bold">
        {formatFecha(fecha)}{' '}
        <span className="text-xs font-semibold opacity-80">{dias === 0 ? '(hoy)' : dias === 1 ? '(mañana)' : `(en ${dias} días)`}</span>
      </p>
    </div>
  );
}

function DeudaCard({
  d,
  onPagar,
  onSaldar,
  onEditar,
}: {
  d: DeudaTarjeta;
  onPagar: () => void;
  onSaldar?: () => void;
  onEditar: () => void;
}) {
  const { abonos, removeDeuda, removeAbono } = useData();
  const { confirm } = useUI();
  const [historial, setHistorial] = useState(false);
  const esTarjeta = d.tipo === 'Tarjeta';
  const pagadoPct = esTarjeta ? pct(d.saldo_actual, d.monto_inicial_o_cupo) : pct(d.monto_inicial_o_cupo - d.saldo_actual, d.monto_inicial_o_cupo);
  const propios = abonos.filter((a) => a.deuda_id === d.id);
  const hoy = todayBogota();
  const diasPago = d.dia_pago ? diffDias(hoy, proximaFechaDia(d.dia_pago, hoy)) : null;
  const alertaPago = diasPago !== null && diasPago <= 5 && d.saldo_actual > 0;
  const saldada = d.saldo_actual === 0;

  const borrar = async () => {
    if (
      await confirm({
        title: 'Eliminar deuda',
        message: `¿Eliminar "${d.nombre}" y todo su historial de abonos (${propios.length})? No se puede deshacer.`,
        confirmText: 'Eliminar',
        danger: true,
      })
    )
      await removeDeuda(d.id);
  };

  return (
    <div className={`card p-4 ${alertaPago ? 'border-rose-500/50' : saldada && !esTarjeta ? 'border-emerald-500/35 bg-emerald-500/[0.03]' : ''}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-bold">
            {esTarjeta ? (
              <CreditCard className="size-4 shrink-0 text-sky-500" />
            ) : saldada ? (
              <CheckCircle2 className="size-4 shrink-0 text-emerald-500" />
            ) : (
              <Landmark className="size-4 shrink-0 text-violet-400" />
            )}
            <span className="truncate">{d.nombre}</span>
          </p>
          {d.notas && <p className="mt-0.5 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">{d.notas}</p>}
        </div>
        <div className="flex shrink-0">
          <button onClick={onEditar} className="rounded-lg p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200" aria-label="Editar">
            <Pencil className="size-4" />
          </button>
          <button onClick={() => void borrar()} className="rounded-lg p-2 text-slate-400 hover:text-rose-500" aria-label="Eliminar">
            <Trash2 className="size-4" />
          </button>
        </div>
      </div>

      {alertaPago && (
        <p className="mt-2 flex items-center gap-1.5 rounded-lg bg-rose-500/15 px-2.5 py-1.5 text-xs font-bold text-rose-600 dark:text-rose-300">
          <AlarmClock className="size-3.5" />
          {diasPago === 0 ? '¡El pago vence hoy!' : `Faltan ${diasPago} día(s) para el pago`}
        </p>
      )}

      {saldada && !esTarjeta && (
        <p className="mt-2 flex items-center gap-1.5 rounded-lg bg-emerald-500/15 px-2.5 py-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="size-3.5" />
          Pagada totalmente{d.fecha_saldado ? ` el ${formatFecha(d.fecha_saldado)}` : ''}
        </p>
      )}

      <div className="mt-3 flex items-end justify-between gap-2">
        <div>
          <p className="text-[11px] text-slate-500 uppercase dark:text-slate-400">{esTarjeta ? 'Saldo por pagar' : 'Saldo actual'}</p>
          <p className={`num text-2xl font-extrabold ${saldada ? 'text-emerald-500' : ''}`}>
            {saldada ? (esTarjeta ? '$0 · Al día' : '¡Saldada!') : formatCOP(d.saldo_actual)}
          </p>
        </div>
        <div className="num text-right text-xs text-slate-500 dark:text-slate-400">
          <p>
            {esTarjeta ? 'Cupo' : 'Inicial'} {formatCOP(d.monto_inicial_o_cupo)}
          </p>
          {!saldada && (
            <p>
              Cuota {formatCOP(d.cuota_mensual)} · {d.cuotas_restantes} rest.
            </p>
          )}
        </div>
      </div>

      <div className="mt-3">
        <ProgressBar value={pagadoPct} tone={esTarjeta ? (pagadoPct > 80 ? 'amber' : 'sky') : 'emerald'} />
        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
          {esTarjeta
            ? `${Math.round(pagadoPct)}% del cupo usado · disponible ${formatCOP(d.monto_inicial_o_cupo - d.saldo_actual)}`
            : `${Math.round(pagadoPct)}% amortizado · pagado ${formatCOP(d.monto_inicial_o_cupo - d.saldo_actual)}`}
        </p>
      </div>

      {!saldada && (d.dia_corte || d.dia_pago) && (
        <div className="mt-3 flex gap-2">
          {d.dia_corte && <FechaChip label="Corte" dia={d.dia_corte} icon={<Scissors className="size-3" />} alertar={false} />}
          {d.dia_pago && <FechaChip label="Pago" dia={d.dia_pago} icon={<CalendarClock className="size-3" />} alertar={d.saldo_actual > 0} />}
        </div>
      )}

      <div className="mt-3 space-y-2">
        <div className="grid grid-cols-[1fr_auto] gap-2">
          {saldada && !esTarjeta ? (
            <button className="btn-ghost text-xs" onClick={() => setHistorial((h) => !h)}>
              <History className="size-4" /> {historial ? 'Ocultar historial de pagos' : `Ver historial (${propios.length} pagos)`}
            </button>
          ) : (
            <button className="btn-primary" onClick={onPagar} disabled={saldada}>
              <HandCoins className="size-4" /> Registrar Pago / Abono a Capital
            </button>
          )}
          <button className="btn-ghost px-3" onClick={() => setHistorial((h) => !h)} aria-expanded={historial} aria-label="Historial de abonos">
            <span className="num text-xs">{propios.length}</span>
            <ChevronDown className={`size-4 transition ${historial ? 'rotate-180' : ''}`} />
          </button>
        </div>
        {!esTarjeta && !saldada && onSaldar && (
          <button
            type="button"
            onClick={onSaldar}
            className="btn-ghost min-h-9 w-full py-1.5 text-xs text-emerald-700 hover:border-emerald-500/50 hover:bg-emerald-500/10 dark:text-emerald-300"
          >
            <CheckCircle2 className="size-3.5" /> Marcar como pagada totalmente
          </button>
        )}
      </div>

      {historial && (
        <div className="animate-in mt-3 rounded-xl border border-slate-200 dark:border-white/10">
          {propios.length === 0 ? (
            <p className="p-3 text-center text-xs text-slate-500">Aún no hay pagos registrados.</p>
          ) : (
            <ul className="divide-y divide-slate-200 text-sm dark:divide-white/5">
              {propios.map((a) => (
                <li key={a.id} className="flex items-center gap-2 px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="num font-semibold">{formatCOP(a.monto)}</p>
                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {formatFecha(a.fecha)} · {a.tipo_abono}
                      {a.notas && ` · ${a.notas}`}
                    </p>
                  </div>
                  <button
                    className="rounded-lg p-2 text-slate-400 hover:text-rose-500"
                    aria-label="Eliminar abono"
                    onClick={async () => {
                      if (
                        await confirm({
                          title: 'Eliminar abono',
                          message: `Se eliminará el abono de ${formatCOP(a.monto)} y se restaurará el saldo.`,
                          confirmText: 'Eliminar',
                          danger: true,
                        })
                      )
                        await removeAbono(a);
                    }}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function PagoForm({ deuda, onClose }: { deuda: DeudaTarjeta; onClose: () => void }) {
  const { pagarDeuda } = useData();
  const [tipo, setTipo] = useState<TipoAbono>('Cuota ordinaria');
  const [monto, setMonto] = useState(Math.min(deuda.cuota_mensual || deuda.saldo_actual, deuda.saldo_actual));
  const [fecha, setFecha] = useState(todayBogota());
  const [notas, setNotas] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const cambiarTipo = (t: TipoAbono) => {
    setTipo(t);
    setMonto(t === 'Cuota ordinaria' ? Math.min(deuda.cuota_mensual || deuda.saldo_actual, deuda.saldo_actual) : 0);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (monto <= 0) return setError('El monto debe ser mayor a $0.');
    if (monto > deuda.saldo_actual) return setError(`El monto supera el saldo (${formatCOP(deuda.saldo_actual)}).`);
    setBusy(true);
    const ok = await pagarDeuda(deuda, { deuda_id: deuda.id, fecha, monto, tipo_abono: tipo, notas: notas.trim() });
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <Modal title="Registrar pago / abono" onClose={onClose}>
      <p className="mb-4 text-sm text-slate-500 dark:text-slate-400">
        {deuda.nombre} · saldo <b className="num text-slate-800 dark:text-slate-100">{formatCOP(deuda.saldo_actual)}</b>
      </p>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          {TIPOS_ABONO.map((t) => (
            <button type="button" key={t} onClick={() => cambiarTipo(t)} className={`chip h-auto rounded-xl py-2.5 ${tipo === t ? 'chip-on' : ''}`}>
              {t}
            </button>
          ))}
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {tipo === 'Cuota ordinaria'
            ? 'Descuenta del saldo y reduce en 1 las cuotas restantes.'
            : 'Descuenta del saldo sin reducir cuotas: úsalo para abonos a capital con reducción de plazo.'}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Monto" htmlFor="monto">
            <MoneyInput id="monto" value={monto} onChange={setMonto} autoFocus={tipo !== 'Cuota ordinaria'} />
          </Field>
          <Field label="Fecha" htmlFor="fecha-pago">
            <input id="fecha-pago" type="date" className="input px-2 text-sm" value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </Field>
        </div>
        <Field label="Notas" htmlFor="notas-pago">
          <input id="notas-pago" className="input" value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Opcional" />
        </Field>
        {monto > 0 && monto <= deuda.saldo_actual && (
          <p className="num rounded-xl bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-300">
            Nuevo saldo: <b>{formatCOP(deuda.saldo_actual - monto)}</b>
            {tipo === 'Cuota ordinaria' && <> · {Math.max(0, deuda.cuotas_restantes - 1)} cuotas restantes</>}
          </p>
        )}
        {error && <p className="text-sm text-rose-500">{error}</p>}
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy && <Spinner className="size-4" />} Registrar
          </button>
        </div>
      </form>
    </Modal>
  );
}

function DeudaForm({ deuda, onClose }: { deuda: DeudaTarjeta | null; onClose: () => void }) {
  const { addDeuda, editDeuda } = useData();
  const [nombre, setNombre] = useState(deuda?.nombre ?? '');
  const [tipo, setTipo] = useState<TipoDeuda>(deuda?.tipo ?? 'Crédito');
  const [inicial, setInicial] = useState(deuda?.monto_inicial_o_cupo ?? 0);
  const [saldo, setSaldo] = useState(deuda?.saldo_actual ?? 0);
  const [cuota, setCuota] = useState(deuda?.cuota_mensual ?? 0);
  const [cuotas, setCuotas] = useState(String(deuda?.cuotas_restantes ?? 1));
  const [corte, setCorte] = useState(deuda?.dia_corte ? String(deuda.dia_corte) : '');
  const [pago, setPago] = useState(deuda?.dia_pago ? String(deuda.dia_pago) : '');
  const [notas, setNotas] = useState(deuda?.notas ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const dia = (s: string) => {
    const n = parseInt(s, 10);
    return Number.isFinite(n) && n >= 1 && n <= 31 ? n : null;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) return setError('Escribe un nombre.');
    if (inicial <= 0) return setError(tipo === 'Tarjeta' ? 'Indica el cupo de la tarjeta.' : 'Indica el monto inicial.');
    if ((corte && !dia(corte)) || (pago && !dia(pago))) return setError('Los días de corte/pago deben estar entre 1 y 31.');
    setBusy(true);
    const datos = {
      nombre: nombre.trim(),
      tipo,
      monto_inicial_o_cupo: inicial,
      saldo_actual: saldo,
      cuota_mensual: cuota,
      cuotas_restantes: Math.max(0, parseInt(cuotas, 10) || 0),
      dia_corte: dia(corte),
      dia_pago: dia(pago),
      notas: notas.trim(),
    };
    const ok = deuda ? await editDeuda(deuda.id, datos) : await addDeuda(datos);
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <Modal title={deuda ? 'Editar deuda / tarjeta' : 'Agregar deuda / tarjeta'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          {(['Crédito', 'Tarjeta'] as TipoDeuda[]).map((t) => (
            <button type="button" key={t} onClick={() => setTipo(t)} className={`chip rounded-xl ${tipo === t ? 'chip-on' : ''}`}>
              {t === 'Tarjeta' ? <CreditCard className="mr-1.5 size-4" /> : <Landmark className="mr-1.5 size-4" />}
              {t}
            </button>
          ))}
        </div>
        <Field label="Nombre" htmlFor="nombre">
          <input
            id="nombre"
            className="input"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder={tipo === 'Tarjeta' ? 'Ej. Tarjeta Crédito NU' : 'Ej. Préstamo moto'}
          />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label={tipo === 'Tarjeta' ? 'Cupo total' : 'Monto inicial'}>
            <MoneyInput value={inicial} onChange={setInicial} />
          </Field>
          <Field label="Saldo actual">
            <MoneyInput value={saldo} onChange={setSaldo} />
          </Field>
          <Field label="Cuota mensual">
            <MoneyInput value={cuota} onChange={setCuota} />
          </Field>
          <Field label="Cuotas restantes" htmlFor="cuotas">
            <input id="cuotas" className="input num text-right" inputMode="numeric" value={cuotas} onChange={(e) => setCuotas(e.target.value.replace(/\D/g, ''))} />
          </Field>
          <Field label="Día de corte" htmlFor="corte">
            <input id="corte" className="input num text-right" inputMode="numeric" placeholder="—" value={corte} onChange={(e) => setCorte(e.target.value.replace(/\D/g, '').slice(0, 2))} />
          </Field>
          <Field label="Día de pago" htmlFor="pago">
            <input id="pago" className="input num text-right" inputMode="numeric" placeholder="—" value={pago} onChange={(e) => setPago(e.target.value.replace(/\D/g, '').slice(0, 2))} />
          </Field>
        </div>
        <Field label="Notas" htmlFor="notas-deuda">
          <textarea id="notas-deuda" rows={2} className="input" value={notas} onChange={(e) => setNotas(e.target.value)} />
        </Field>
        {tipo === 'Tarjeta' && (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Tip: incluye “NU” o “Guama” en el nombre para vincular los consumos del Control Diario a esta tarjeta.
          </p>
        )}
        {error && <p className="text-sm text-rose-500">{error}</p>}
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy && <Spinner className="size-4" />} Guardar
          </button>
        </div>
      </form>
    </Modal>
  );
}

// ------------------------------------------------------------------ Simulador

/** Número de cuotas (fraccional) para amortizar P con cuota A a tasa r mensual. */
function nper(P: number, r: number, A: number): number {
  if (P <= 0) return 0;
  if (A <= 0) return Infinity;
  if (r === 0) return P / A;
  if (A <= P * r) return Infinity;
  return -Math.log(1 - (r * P) / A) / Math.log(1 + r);
}

function Simulador() {
  const { deudas } = useData();
  const creditos = deudas.filter((d) => d.tipo === 'Crédito' && d.saldo_actual > 0);
  const defecto = creditos.find((d) => /6m|amigo|6\.000\.000/i.test(d.nombre)) ?? creditos[0];
  const [id, setId] = useState(defecto?.id ?? '');
  const [abono, setAbono] = useState(500_000);
  const [tasaTxt, setTasaTxt] = useState('2,09');
  const d = creditos.find((x) => x.id === id) ?? defecto;
  const r = (parseFloat(tasaTxt.replace(',', '.')) || 0) / 100;

  const res = useMemo(() => {
    if (!d) return null;
    const P = d.saldo_actual;
    const A = d.cuota_mensual;
    const n0 = nper(P, r, A);
    const P1 = Math.max(0, P - abono);
    const n1 = nper(P1, r, A);
    const interes0 = Number.isFinite(n0) ? n0 * A - P : Infinity;
    const interes1 = Number.isFinite(n1) ? n1 * A - P1 : Infinity;
    return {
      n0: Math.ceil(n0 - 1e-9),
      n1: Math.ceil(n1 - 1e-9),
      ahorroMeses: Math.ceil(n0 - 1e-9) - Math.ceil(n1 - 1e-9),
      ahorroInteres: Math.max(0, interes0 - interes1),
      interes0,
      P1,
      infinito: !Number.isFinite(n0),
    };
  }, [d, r, abono]);

  if (!d || !res) return null;

  return (
    <section className="card p-4">
      <SectionTitle>
        <span className="flex items-center gap-2">
          <Calculator className="size-4 text-emerald-500" /> Simulador de abono extraordinario
        </span>
      </SectionTitle>
      <div className="grid gap-3 md:grid-cols-3">
        <Field label="Crédito" htmlFor="sim-deuda">
          <select id="sim-deuda" className="input" value={d.id} onChange={(e) => setId(e.target.value)}>
            {creditos.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Abono a capital" htmlFor="sim-abono">
          <MoneyInput id="sim-abono" value={abono} onChange={setAbono} />
        </Field>
        <Field label="Tasa mensual de referencia (%)" htmlFor="sim-tasa">
          <input id="sim-tasa" className="input num text-right" inputMode="decimal" value={tasaTxt} onChange={(e) => setTasaTxt(e.target.value.replace(/[^\d,.]/g, ''))} />
        </Field>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {[200_000, 500_000, 1_000_000, 2_000_000].map((v) => (
          <button key={v} className={`chip text-xs ${abono === v ? 'chip-on' : ''}`} onClick={() => setAbono(v)}>
            +${formatMiles(v)}
          </button>
        ))}
      </div>

      {res.infinito ? (
        <p className="mt-4 rounded-xl bg-rose-500/10 p-3 text-sm text-rose-600 dark:text-rose-300">
          Con esa tasa la cuota de {formatCOP(d.cuota_mensual)} no alcanza a cubrir los intereses: revisa la tasa o la cuota.
        </p>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Plazo actual" value={`${res.n0} meses`} sub={`Saldo ${formatCOP(d.saldo_actual)}`} />
          <Stat label="Plazo con abono" value={`${res.n1} meses`} sub={`Saldo ${formatCOP(res.P1)}`} />
          <Stat label="Meses ahorrados" value={`${res.ahorroMeses}`} tone="emerald" sub="Reduciendo plazo" />
          <Stat label="Intereses ahorrados" value={formatCOP(res.ahorroInteres)} tone="emerald" sub={`de ~${formatCOP(res.interes0)}`} />
        </div>
      )}
      <p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">
        Estimación con amortización francesa (cuota fija {formatCOP(d.cuota_mensual)}). Al abonar, pide que se aplique a capital con reducción de plazo.
      </p>
    </section>
  );
}

function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: 'emerald' }) {
  return (
    <div className={`rounded-xl p-3 ${tone ? 'bg-emerald-500/10' : 'bg-slate-100 dark:bg-white/5'}`}>
      <p className="text-[11px] font-semibold text-slate-500 uppercase dark:text-slate-400">{label}</p>
      <p className={`num text-lg font-extrabold ${tone ? 'text-emerald-600 dark:text-emerald-400' : ''}`}>{value}</p>
      {sub && <p className="num text-[11px] text-slate-500 dark:text-slate-400">{sub}</p>}
    </div>
  );
}

function SaldarModal({ deuda, onClose }: { deuda: DeudaTarjeta; onClose: () => void }) {
  const { saldarDeuda } = useData();
  const [fecha, setFecha] = useState(todayBogota());
  const [registrarAbono, setRegistrarAbono] = useState(true);
  const [notas, setNotas] = useState('');
  const [busy, setBusy] = useState(false);

  const confirmar = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const ok = await saldarDeuda(deuda, fecha, registrarAbono, notas);
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <Modal title="Marcar deuda como pagada" onClose={onClose}>
      <p className="mb-4 text-sm text-slate-600 dark:text-slate-300">
        <b>{deuda.nombre}</b> pasará al <b>Histórico de deudas pagadas</b> con saldo $0 y dejará de copiarse automáticamente al clonar los próximos meses.
      </p>
      <form onSubmit={confirmar} className="space-y-4">
        <Field label="Fecha en que se pagó totalmente" htmlFor="fecha-saldado">
          <input
            id="fecha-saldado"
            type="date"
            className="input"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            required
          />
        </Field>
        {deuda.saldo_actual > 0 && (
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3 text-sm dark:border-white/10">
            <input
              type="checkbox"
              className="mt-0.5 size-5 accent-emerald-500"
              checked={registrarAbono}
              onChange={(e) => setRegistrarAbono(e.target.checked)}
            />
            <span>
              <span className="block font-semibold">Registrar abono final por {formatCOP(deuda.saldo_actual)}</span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Guarda el pago de cierre en el historial de abonos de esta deuda.
              </span>
            </span>
          </label>
        )}
        <Field label="Notas (opcional)" htmlFor="notas-saldado">
          <input
            id="notas-saldado"
            className="input"
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            placeholder="Ej. Liquidado con prima / ahorro"
          />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? <Spinner className="size-4" /> : <CheckCircle2 className="size-4" />}
            Confirmar pago total
          </button>
        </div>
      </form>
    </Modal>
  );
}
