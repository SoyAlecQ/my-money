import { useState } from 'react';
import { CheckCircle2, CopyPlus, CreditCard, Repeat } from 'lucide-react';
import { useData } from '../lib/store';
import { movimientoEsDeCreditoSaldado } from '../lib/api';
import { formatCOP, nombreMes, sumarMes } from '../lib/format';
import { Modal, Spinner } from './ui';

/**
 * Clonar Mes: crea el mes siguiente al activo con el ingreso base (extra = 0)
 * y solo los movimientos recurrentes en 'Pendiente' (omitiendo créditos saldados).
 */
export function ClonarMesModal({ onClose }: { onClose: () => void }) {
  const { mes, ingreso, movimientos, gastos, deudas, clonar } = useData();
  const destino = sumarMes(mes, 1);
  const [traer, setTraer] = useState(false);
  const [busy, setBusy] = useState(false);

  const todosRecurrentes = movimientos.filter((m) => m.recurrente);
  const saldadosOmitidos = todosRecurrentes.filter((m) => Boolean(movimientoEsDeCreditoSaldado(m, deudas)));
  const recurrentes = todosRecurrentes.filter((m) => !movimientoEsDeCreditoSaldado(m, deudas));
  const noRecurrentes = movimientos.length - todosRecurrentes.length;
  const nu = gastos.filter((g) => g.medio === 'Tarjeta NU').reduce((s, g) => s + g.valor, 0);
  const guama = gastos.filter((g) => g.medio === 'Tarjeta Guama').reduce((s, g) => s + g.valor, 0);

  const go = async () => {
    setBusy(true);
    const ok = await clonar(destino, traer);
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <Modal title="Clonar mes" onClose={onClose}>
      <div className="mb-4 flex items-center justify-center gap-3 rounded-2xl bg-slate-100 p-4 text-center dark:bg-white/5">
        <div>
          <p className="text-[11px] text-slate-500 uppercase">Desde</p>
          <p className="font-bold">{nombreMes(mes)}</p>
        </div>
        <CopyPlus className="size-5 text-emerald-500" />
        <div>
          <p className="text-[11px] text-slate-500 uppercase">Nuevo mes</p>
          <p className="font-bold text-emerald-600 dark:text-emerald-400">{nombreMes(destino)}</p>
        </div>
      </div>

      <ul className="space-y-2 text-sm">
        <li className="flex justify-between gap-2">
          <span className="text-slate-500 dark:text-slate-400">Ingreso base (extra = $0)</span>
          <span className="num font-semibold">{formatCOP(ingreso?.base ?? 0)}</span>
        </li>
        <li className="flex justify-between gap-2">
          <span className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
            <Repeat className="size-3.5" /> Compromisos recurrentes (en Pendiente)
          </span>
          <span className="num font-semibold">
            {recurrentes.length} · {formatCOP(recurrentes.reduce((s, m) => s + m.valor, 0))}
          </span>
        </li>
        {saldadosOmitidos.length > 0 && (
          <li className="flex items-start gap-1.5 rounded-xl bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" />
            <span>
              Se omitirán {saldadosOmitidos.length} crédito(s) ya pagado(s) totalmente:{' '}
              <b>{saldadosOmitidos.map((m) => m.concepto).join(', ')}</b>.
            </span>
          </li>
        )}
        {noRecurrentes > 0 && (
          <li className="text-xs text-slate-500 dark:text-slate-400">
            {noRecurrentes} compromiso(s) no recurrente(s) no se copiarán.
          </li>
        )}
      </ul>

      <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 p-4 dark:border-white/10">
        <input
          type="checkbox"
          className="mt-1 size-5 accent-emerald-500"
          checked={traer}
          onChange={(e) => setTraer(e.target.checked)}
        />
        <span className="text-sm">
          <span className="flex items-center gap-1.5 font-semibold">
            <CreditCard className="size-4 text-sky-500" /> Traer consumos de Tarjeta NU y Guama
          </span>
          <span className="mt-1 block text-slate-500 dark:text-slate-400">
            Traer consumos de Tarjeta NU y Guama del mes anterior como pagos de 1 cuota en el nuevo mes.
          </span>
          <span className="num mt-2 block text-xs text-slate-500 dark:text-slate-400">
            NU: {formatCOP(nu)} · Guama: {formatCOP(guama)}
          </span>
        </span>
      </label>

      <div className="mt-5 grid grid-cols-2 gap-2">
        <button className="btn-ghost" onClick={onClose}>
          Cancelar
        </button>
        <button className="btn-primary" onClick={go} disabled={busy}>
          {busy ? <Spinner className="size-4" /> : <CopyPlus className="size-4" />}
          Crear {destino}
        </button>
      </div>
    </Modal>
  );
}
