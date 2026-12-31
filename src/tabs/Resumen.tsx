import { useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CopyPlus, Download, FileSpreadsheet, FileUp, PieChart as PieIcon, Shield } from 'lucide-react';
import { useData } from '../lib/store';
import { exportarTodo } from '../lib/api';
import { csvUnico, descargar, hojasCSV, type HojaCSV } from '../lib/csv';
import { formatCOP, mensajeError, nombreMes, todayBogota } from '../lib/format';
import type { Backup } from '../lib/types';
import { COLOR_CATEGORIA } from './Cascada';
import { EmptyState, SectionTitle, Spinner, useUI } from '../components/ui';

const COLORES_TIPO = ['#34d399', '#38bdf8', '#fb923c', '#a78bfa', '#facc15', '#f472b6', '#94a3b8'];

export function Resumen({ onClonar }: { onClonar: () => void }) {
  const { mes, movimientos, gastos, importar } = useData();
  const { toast, confirm } = useUI();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<'json' | 'csv' | 'import' | null>(null);

  const porCategoria = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of movimientos) map.set(m.categoria, (map.get(m.categoria) ?? 0) + m.valor);
    return [...map.entries()]
      .map(([name, value]) => ({
        name,
        value,
        color: COLOR_CATEGORIA[name as keyof typeof COLOR_CATEGORIA] ?? '#94a3b8',
      }))
      .sort((a, b) => b.value - a.value);
  }, [movimientos]);

  const totalCat = porCategoria.reduce((s, x) => s + x.value, 0);

  const porTipo = useMemo(() => {
    const map = new Map<string, number>();
    for (const g of gastos) map.set(g.tipo, (map.get(g.tipo) ?? 0) + g.valor);
    return [...map.entries()]
      .map(([name, value], i) => ({ name, value, color: COLORES_TIPO[i % COLORES_TIPO.length] }))
      .sort((a, b) => b.value - a.value);
  }, [gastos]);

  const exportarJSON = async () => {
    setBusy('json');
    try {
      const b = await exportarTodo();
      descargar(`MyMoney_respaldo_${todayBogota()}.json`, JSON.stringify(b, null, 2), 'application/json;charset=utf-8');
      toast('Respaldo JSON descargado.');
    } catch (e) {
      toast(mensajeError(e), 'error');
    } finally {
      setBusy(null);
    }
  };

  const exportarCSV = async (modo: 'unico' | HojaCSV) => {
    setBusy('csv');
    try {
      const b = await exportarTodo();
      const fecha = todayBogota();
      if (modo === 'unico') {
        descargar(`Control_Financiero_DB_${fecha}.csv`, csvUnico(b), 'text/csv;charset=utf-8');
      } else {
        const hojas = hojasCSV(b);
        descargar(`Control_Financiero_DB_${modo}_${fecha}.csv`, hojas[modo], 'text/csv;charset=utf-8');
      }
      toast('Archivo CSV descargado.');
    } catch (e) {
      toast(mensajeError(e), 'error');
    } finally {
      setBusy(null);
    }
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as Backup;
      if (!parsed || typeof parsed !== 'object' || !parsed.data) {
        toast('El archivo no tiene el formato de respaldo de My Money.', 'error');
        return;
      }
      const d = parsed.data;
      const conteo =
        (d.ingresos?.length ?? 0) +
        (d.movimientos?.length ?? 0) +
        (d.gastos_diarios?.length ?? 0) +
        (d.deudas_tarjetas?.length ?? 0) +
        (d.abonos_deudas?.length ?? 0);

      const ok = await confirm({
        title: 'Importar respaldo JSON',
        message: `Se importarán ${conteo} registros desde "${file.name}". Los registros con el mismo ID se actualizarán.`,
        confirmText: 'Importar',
      });
      if (!ok) return;

      setBusy('import');
      await importar(parsed);
    } catch (err) {
      toast(mensajeError(err), 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Gráficos */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Dona: compromisos por categoría */}
        <div className="card p-4">
          <SectionTitle
            right={<span className="num text-xs font-semibold text-slate-500 dark:text-slate-400">{nombreMes(mes)}</span>}
          >
            Compromisos por categoría
          </SectionTitle>
          {porCategoria.length === 0 ? (
            <EmptyState
              icon={<PieIcon className="size-6" />}
              title="Sin compromisos en este mes"
              text="Cuando agregues compromisos en Flujo en Cascada aparecerán aquí."
            />
          ) : (
            <div className="grid items-center gap-4 sm:grid-cols-[minmax(0,14rem)_1fr]">
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={porCategoria}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={54}
                      outerRadius={84}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {porCategoria.map((c) => (
                        <Cell key={c.name} fill={c.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(v: number) => formatCOP(v)}
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        border: '1px solid rgba(255,255,255,0.1)',
                        borderRadius: '0.75rem',
                        color: '#f8fafc',
                        fontSize: '0.8rem',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="space-y-2 text-sm">
                {porCategoria.map((c) => (
                  <li key={c.name} className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="size-2.5 shrink-0 rounded-full" style={{ background: c.color }} />
                      <span className="truncate">{c.name}</span>
                    </span>
                    <span className="num shrink-0 font-semibold">
                      {formatCOP(c.value)}{' '}
                      <span className="text-xs font-normal text-slate-500">
                        ({totalCat ? Math.round((c.value / totalCat) * 100) : 0}%)
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Barras: gastos diarios por tipo */}
        <div className="card p-4">
          <SectionTitle
            right={<span className="num text-xs font-semibold text-slate-500 dark:text-slate-400">{nombreMes(mes)}</span>}
          >
            Gastos diarios por tipo
          </SectionTitle>
          {porTipo.length === 0 ? (
            <EmptyState
              icon={<PieIcon className="size-6" />}
              title="Sin gastos diarios aún"
              text="Anota gastos en Control Diario para comparar en qué se va tu plata."
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={porTipo} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" horizontal={false} />
                  <XAxis
                    type="number"
                    tickFormatter={(v: number) => (v >= 1_000_000 ? `${(v / 1_000_000).toFixed(1)}M` : `${Math.round(v / 1000)}k`)}
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={118}
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(v: number) => formatCOP(v)}
                    cursor={{ fill: 'rgba(148,163,184,0.08)' }}
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: '0.75rem',
                      color: '#f8fafc',
                      fontSize: '0.8rem',
                    }}
                  />
                  <Bar dataKey="value" radius={[0, 8, 8, 0]} maxBarSize={26}>
                    {porTipo.map((t) => (
                      <Cell key={t.name} fill={t.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Clonar mes + Respaldos */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card p-4">
          <SectionTitle>Preparar el siguiente mes</SectionTitle>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Clona tu ingreso base (con extras en $0) y solo tus compromisos recurrentes en estado <b>Pendiente</b>. También
            puedes traer los consumos de Tarjeta NU y Guama como pagos a 1 cuota.
          </p>
          <button className="btn-primary mt-4 w-full sm:w-auto" onClick={onClonar}>
            <CopyPlus className="size-4" /> Clonar mes desde {nombreMes(mes)}
          </button>
        </div>

        <div className="card p-4">
          <SectionTitle>
            <span className="flex items-center gap-2">
              <Shield className="size-4 text-emerald-500" /> Respaldo y Google Sheets
            </span>
          </SectionTitle>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Descarga una copia completa en JSON o exporta en CSV compatible con <code>Control_Financiero_DB</code>.
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            <button className="btn-primary" onClick={() => void exportarJSON()} disabled={busy !== null}>
              {busy === 'json' ? <Spinner className="size-4" /> : <Download className="size-4" />}
              Exportar JSON
            </button>
            <button className="btn-ghost" onClick={() => void exportarCSV('unico')} disabled={busy !== null}>
              {busy === 'csv' ? <Spinner className="size-4" /> : <FileSpreadsheet className="size-4" />}
              Exportar CSV completo
            </button>
            <button className="btn-ghost" onClick={() => fileRef.current?.click()} disabled={busy !== null}>
              {busy === 'import' ? <Spinner className="size-4" /> : <FileUp className="size-4" />}
              Importar JSON
            </button>
            <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={onFile} />
          </div>

          <div className="mt-4 border-t border-slate-200 pt-3 dark:border-white/5">
            <p className="mb-2 text-xs font-semibold text-slate-500 uppercase dark:text-slate-400">
              Exportar hoja individual para Google Sheets
            </p>
            <div className="flex flex-wrap gap-1.5">
              {(['Ingresos', 'Movimientos', 'Gastos_Diarios', 'Deudas_Tarjetas', 'Abonos_Deudas'] as HojaCSV[]).map((h) => (
                <button
                  key={h}
                  onClick={() => void exportarCSV(h)}
                  disabled={busy !== null}
                  className="chip text-xs hover:border-emerald-500"
                >
                  {h}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
