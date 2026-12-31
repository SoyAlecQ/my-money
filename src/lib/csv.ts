import type { Backup } from './types';
import { formatFecha } from './format';

/** Escapa un valor para CSV (RFC 4180). */
function celda(v: unknown): string {
  if (v === null || v === undefined) return '';
  const s = typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function filas(headers: string[], rows: unknown[][]): string {
  return [headers.map(celda).join(','), ...rows.map((r) => r.map(celda).join(','))].join('\r\n');
}

export type HojaCSV = 'Ingresos' | 'Movimientos' | 'Gastos_Diarios' | 'Deudas_Tarjetas' | 'Abonos_Deudas';

/**
 * Genera las hojas en formato compatible con el Google Sheets "Control_Financiero_DB".
 * Valores monetarios como enteros (sin separadores) para que Sheets los trate como números,
 * y fechas en dd/MM/yyyy (configuración regional Colombia).
 */
export function hojasCSV(b: Backup): Record<HojaCSV, string> {
  const nombreDeuda = new Map(b.data.deudas_tarjetas.map((d) => [d.id, d.nombre]));
  return {
    Ingresos: filas(
      ['id', 'mes', 'base', 'extra', 'total'],
      b.data.ingresos.map((i) => [i.id, i.mes, i.base, i.extra, i.base + i.extra]),
    ),
    Movimientos: filas(
      ['id', 'mes', 'orden', 'concepto', 'categoria', 'valor', 'valor_total', 'dia_limite', 'numero_cuenta', 'estado', 'recurrente', 'notas'],
      b.data.movimientos.map((m) => [
        m.id, m.mes, m.orden, m.concepto, m.categoria, m.valor, m.valor_total ?? '', m.dia_limite ?? '', m.numero_cuenta ?? '', m.estado, m.recurrente, m.notas,
      ]),
    ),
    Gastos_Diarios: filas(
      ['id', 'mes', 'fecha', 'descripcion', 'medio', 'tipo', 'valor', 'valor_total'],
      b.data.gastos_diarios.map((g) => [g.id, g.mes, formatFecha(g.fecha), g.descripcion, g.medio, g.tipo, g.valor, g.valor_total ?? '']),
    ),
    Deudas_Tarjetas: filas(
      ['id', 'nombre', 'tipo', 'monto_inicial_o_cupo', 'saldo_actual', 'cuota_mensual', 'cuotas_restantes', 'dia_corte', 'dia_pago', 'fecha_saldado', 'notas'],
      b.data.deudas_tarjetas.map((d) => [
        d.id,
        d.nombre,
        d.tipo,
        d.monto_inicial_o_cupo,
        d.saldo_actual,
        d.cuota_mensual,
        d.cuotas_restantes,
        d.dia_corte,
        d.dia_pago,
        formatFecha(d.fecha_saldado),
        d.notas,
      ]),
    ),
    Abonos_Deudas: filas(
      ['id', 'deuda_id', 'deuda', 'fecha', 'monto', 'tipo_abono', 'notas'],
      b.data.abonos_deudas.map((a) => [a.id, a.deuda_id, nombreDeuda.get(a.deuda_id) ?? '', formatFecha(a.fecha), a.monto, a.tipo_abono, a.notas]),
    ),
  };
}

/** Un único CSV "largo" con una columna `tabla`, útil para pegar todo en una sola hoja. */
export function csvUnico(b: Backup): string {
  const headers = ['tabla', 'id', 'mes', 'fecha', 'concepto_o_nombre', 'categoria_o_tipo', 'medio', 'valor', 'estado', 'extra', 'notas'];
  const rows: unknown[][] = [];
  for (const i of b.data.ingresos) rows.push(['ingresos', i.id, i.mes, '', 'Ingreso base', '', '', i.base, '', i.extra, '']);
  for (const m of b.data.movimientos)
    rows.push(['movimientos', m.id, m.mes, '', m.concepto, m.categoria, '', m.valor, m.estado, m.recurrente ? 'recurrente' : '', m.notas]);
  for (const g of b.data.gastos_diarios)
    rows.push(['gastos_diarios', g.id, g.mes, formatFecha(g.fecha), g.descripcion, g.tipo, g.medio, g.valor, '', '', '']);
  for (const d of b.data.deudas_tarjetas)
    rows.push(['deudas_tarjetas', d.id, '', '', d.nombre, d.tipo, '', d.saldo_actual, `${d.cuotas_restantes} cuotas`, d.monto_inicial_o_cupo, d.notas]);
  for (const a of b.data.abonos_deudas)
    rows.push(['abonos_deudas', a.id, a.fecha.slice(0, 7), formatFecha(a.fecha), a.deuda_id, a.tipo_abono, '', a.monto, '', '', a.notas]);
  return filas(headers, rows);
}

export function descargar(nombre: string, contenido: string, tipo: string) {
  const bom = tipo.startsWith('text/csv') ? '\uFEFF' : '';
  const blob = new Blob([bom + contenido], { type: tipo });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
