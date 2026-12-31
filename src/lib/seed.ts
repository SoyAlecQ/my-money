import { db } from './supabase';
import type { NewDeuda, NewMovimiento } from './types';

export const MES_SEED = '2027-01';

export const SEED_INGRESO = { mes: MES_SEED, base: 3_250_262, extra: 0 };

export const SEED_MOVIMIENTOS: NewMovimiento[] = [
  { orden: 1, concepto: 'Arriendo (parte compartida)', categoria: 'Vivienda', valor: 400000, valor_total: 800000, dia_limite: null, recurrente: true, notas: 'Total apto $800.000 (compartido)' },
  { orden: 2, concepto: 'Energía (Enerca)', categoria: 'Servicios', valor: 175000, valor_total: null, dia_limite: null, recurrente: true, notas: 'Meta bajando uso de aire acondicionado' },
  { orden: 3, concepto: 'Gas (Cusianagas)', categoria: 'Servicios', valor: 2521, valor_total: null, dia_limite: 3, recurrente: true, notas: 'Límite día 3 del mes' },
  { orden: 4, concepto: 'Internet hogar', categoria: 'Servicios', valor: 55000, valor_total: null, dia_limite: 4, recurrente: true, notas: 'Límite día 4 del mes' },
  { orden: 5, concepto: 'Celular Xiaomi 15T Pro (cuota)', categoria: 'Crédito', valor: 225918, valor_total: null, dia_limite: 17, recurrente: true, notas: 'Límite día 17 del mes' },
  { orden: 6, concepto: 'Préstamo amigo ($6M - 36 meses)', categoria: 'Crédito', valor: 239000, valor_total: null, dia_limite: 10, recurrente: true, notas: 'Inicia pago el 10 de enero 2027' },
  { orden: 7, concepto: 'Tarjeta NU (mercado dic - 1 cuota)', categoria: 'Tarjeta', valor: 230000, valor_total: null, dia_limite: 9, recurrente: false, notas: 'Corte día 20 - Pago límite día 9' },
  { orden: 8, concepto: 'Tarjeta Guama (mercado dic - 1 cuota)', categoria: 'Tarjeta', valor: 120000, valor_total: null, dia_limite: 11, recurrente: false, notas: 'Corte día 1 - Pago límite día 11' },
  { orden: 9, concepto: 'Gimnasio', categoria: 'Salud', valor: 100000, valor_total: null, dia_limite: null, recurrente: true, notas: 'Retomado en enero' },
  { orden: 10, concepto: 'Carnes (compartido)', categoria: 'Hogar', valor: 75000, valor_total: 150000, dia_limite: null, recurrente: true, notas: 'Gasto compartido apartamento' },
  { orden: 11, concepto: 'Agua potable (compartido)', categoria: 'Hogar', valor: 50000, valor_total: 100000, dia_limite: null, recurrente: true, notas: 'Gasto compartido apartamento' },
  { orden: 12, concepto: 'Comida y arena gatos (compartido)', categoria: 'Hogar', valor: 75000, valor_total: 150000, dia_limite: null, recurrente: true, notas: 'Gasto compartido apartamento' },
  { orden: 13, concepto: 'Peluquería', categoria: 'Personal', valor: 50000, valor_total: null, dia_limite: null, recurrente: true, notas: 'Cuidado personal' },
].map((m) => ({ ...m, mes: MES_SEED, estado: 'Pendiente' }) as NewMovimiento);

export const SEED_DEUDAS: NewDeuda[] = [
  {
    nombre: 'Préstamo amigo ($6M)',
    tipo: 'Crédito',
    monto_inicial_o_cupo: 6_000_000,
    saldo_actual: 6_000_000,
    cuota_mensual: 239_000,
    cuotas_restantes: 36,
    dia_corte: null,
    dia_pago: 10,
    notas: 'Inicia 10 de enero 2027 (~2,09% mensual). Priorizar abonos extraordinarios a capital con reducción de plazo.',
  },
  {
    nombre: 'Celular Xiaomi 15T Pro',
    tipo: 'Crédito',
    monto_inicial_o_cupo: 1_355_508,
    saldo_actual: 1_129_590,
    cuota_mensual: 225_918,
    cuotas_restantes: 5,
    dia_corte: null,
    dia_pago: 17,
    notas: 'Cuotas restantes tras diciembre 2026.',
  },
  {
    nombre: 'Tarjeta Crédito NU',
    tipo: 'Tarjeta',
    monto_inicial_o_cupo: 400_000,
    saldo_actual: 230_000,
    cuota_mensual: 230_000,
    cuotas_restantes: 1,
    dia_corte: 20,
    dia_pago: 9,
    notas: 'Cupo $400.000 - usar siempre a 1 cuota (0% interés).',
  },
  {
    nombre: 'Tarjeta Crédito Guama',
    tipo: 'Tarjeta',
    monto_inicial_o_cupo: 200_000,
    saldo_actual: 120_000,
    cuota_mensual: 120_000,
    cuotas_restantes: 1,
    dia_corte: 1,
    dia_pago: 11,
    notas: 'Cupo $200.000 - usar siempre a 1 cuota (0% interés).',
  },
];

/**
 * Carga el Plan Inicial de Enero 2027 para el usuario autenticado.
 * Idempotente: no duplica nada si se ejecuta varias veces.
 *  - Ingreso: upsert por (user_id, mes).
 *  - Movimientos: solo si el mes 2027-01 no tiene movimientos.
 *  - Deudas: solo las que no existan ya con el mismo nombre.
 */
export async function seedEnero2027(): Promise<{ ingreso: boolean; movimientos: number; deudas: number }> {
  const c = db();

  const ing = await c.from('ingresos').upsert(SEED_INGRESO, { onConflict: 'user_id,mes', ignoreDuplicates: true });
  if (ing.error) throw ing.error;

  const movExist = await c.from('movimientos').select('id', { count: 'exact', head: true }).eq('mes', MES_SEED);
  if (movExist.error) throw movExist.error;
  let movimientos = 0;
  if ((movExist.count ?? 0) === 0) {
    const r = await c.from('movimientos').insert(SEED_MOVIMIENTOS);
    if (r.error) throw r.error;
    movimientos = SEED_MOVIMIENTOS.length;
  }

  const deu = await c.from('deudas_tarjetas').select('nombre');
  if (deu.error) throw deu.error;
  const existentes = new Set((deu.data as { nombre: string }[]).map((d) => d.nombre));
  const faltantes = SEED_DEUDAS.filter((d) => !existentes.has(d.nombre));
  if (faltantes.length) {
    const r = await c.from('deudas_tarjetas').insert(faltantes);
    if (r.error) throw r.error;
  }

  return { ingreso: true, movimientos, deudas: faltantes.length };
}
