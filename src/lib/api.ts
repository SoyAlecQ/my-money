import { db } from './supabase';
import type {
  AbonoDeuda,
  Backup,
  DeudaTarjeta,
  GastoDiario,
  Ingreso,
  Medio,
  Movimiento,
  NewAbono,
  NewDeuda,
  NewGasto,
  NewMovimiento,
} from './types';
import { esMedioEfectivo, esMedioTarjeta } from './types';
import { nombreMesCorto } from './format';

function check<T>(res: { data: T; error: unknown }): T {
  if (res.error) throw res.error;
  return res.data;
}

// ---------------------------------------------------------------- Lecturas

export async function fetchMeses(): Promise<string[]> {
  const [a, b] = await Promise.all([
    db().from('ingresos').select('mes'),
    db().from('movimientos').select('mes'),
  ]);
  const set = new Set<string>();
  for (const r of check(a) as { mes: string }[]) set.add(r.mes);
  for (const r of check(b) as { mes: string }[]) set.add(r.mes);
  return [...set].sort();
}

export async function fetchMes(mes: string) {
  const [ing, mov, gas] = await Promise.all([
    db().from('ingresos').select('*').eq('mes', mes).maybeSingle(),
    db().from('movimientos').select('*').eq('mes', mes).order('orden', { ascending: true }),
    db()
      .from('gastos_diarios')
      .select('*')
      .eq('mes', mes)
      .order('fecha', { ascending: false })
      .order('created_at', { ascending: false }),
  ]);
  return {
    ingreso: check(ing) as Ingreso | null,
    movimientos: (check(mov) as Movimiento[]) ?? [],
    gastos: (check(gas) as GastoDiario[]) ?? [],
  };
}

export async function fetchDeudas(): Promise<DeudaTarjeta[]> {
  return check(await db().from('deudas_tarjetas').select('*').order('created_at', { ascending: true })) as DeudaTarjeta[];
}

export async function fetchAbonos(): Promise<AbonoDeuda[]> {
  return check(await db().from('abonos_deudas').select('*').order('fecha', { ascending: false })) as AbonoDeuda[];
}

/** Consumos con tarjeta en un rango de fechas (para el ciclo de corte vigente). */
export async function fetchGastosTarjeta(desde: string, hasta: string): Promise<GastoDiario[]> {
  return check(
    await db()
      .from('gastos_diarios')
      .select('*')
      .in('medio', ['Tarjeta NU', 'Tarjeta Guama'])
      .gte('fecha', desde)
      .lte('fecha', hasta),
  ) as GastoDiario[];
}

export async function isDbVacia(): Promise<boolean> {
  const tablas = ['ingresos', 'movimientos', 'deudas_tarjetas', 'gastos_diarios'];
  const counts = await Promise.all(
    tablas.map((t) => db().from(t).select('id', { count: 'exact', head: true })),
  );
  for (const c of counts) if (c.error) throw c.error;
  return counts.every((c) => (c.count ?? 0) === 0);
}

// ---------------------------------------------------------------- Ingresos

export async function upsertIngreso(mes: string, base: number, extra: number): Promise<Ingreso> {
  return check(
    await db()
      .from('ingresos')
      .upsert({ mes, base, extra }, { onConflict: 'user_id,mes' })
      .select()
      .single(),
  ) as Ingreso;
}

// ---------------------------------------------------------------- Movimientos

export async function insertMovimiento(m: NewMovimiento): Promise<Movimiento> {
  return check(await db().from('movimientos').insert(m).select().single()) as Movimiento;
}

export async function updateMovimiento(id: string, patch: Partial<Movimiento>): Promise<Movimiento> {
  const { id: _i, user_id: _u, created_at: _c, ...clean } = patch;
  return check(await db().from('movimientos').update(clean).eq('id', id).select().single()) as Movimiento;
}

export async function deleteMovimiento(id: string): Promise<void> {
  check(await db().from('movimientos').delete().eq('id', id));
}

// ---------------------------------------------------------------- Deudas / tarjetas

export function deudaDeMedio(deudas: DeudaTarjeta[], medio: Medio | string): DeudaTarjeta | undefined {
  const tarjetas = deudas.filter((d) => d.tipo === 'Tarjeta');
  if (medio === 'Tarjeta NU') return tarjetas.find((d) => /\bnu\b/i.test(d.nombre));
  if (medio === 'Tarjeta Guama') return tarjetas.find((d) => /guama/i.test(d.nombre));
  return undefined;
}

export async function insertDeuda(d: NewDeuda): Promise<DeudaTarjeta> {
  return check(await db().from('deudas_tarjetas').insert(d).select().single()) as DeudaTarjeta;
}

export async function updateDeuda(id: string, patch: Partial<DeudaTarjeta>): Promise<DeudaTarjeta> {
  const { id: _i, user_id: _u, created_at: _c, ...clean } = patch;
  return check(await db().from('deudas_tarjetas').update(clean).eq('id', id).select().single()) as DeudaTarjeta;
}

export async function deleteDeuda(id: string): Promise<void> {
  check(await db().from('deudas_tarjetas').delete().eq('id', id));
}

export function esCreditoSaldado(d: DeudaTarjeta): boolean {
  return d.tipo === 'Crédito' && (d.saldo_actual <= 0 || Boolean(d.fecha_saldado));
}

function normalizarTxt(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/** Detecta si un movimiento de categoría Crédito corresponde a un crédito ya saldado. */
export function movimientoEsDeCreditoSaldado(m: Movimiento, deudas: DeudaTarjeta[]): DeudaTarjeta | null {
  if (m.categoria !== 'Crédito') return null;
  const saldados = deudas.filter(esCreditoSaldado);
  if (!saldados.length) return null;
  const txt = normalizarTxt(m.concepto);

  if (txt.includes('xiaomi') || txt.includes('celular')) {
    const d = saldados.find((x) => /xiaomi|celular/.test(normalizarTxt(x.nombre)));
    if (d) return d;
  }
  if (txt.includes('amigo') || txt.includes('6m') || txt.includes('prestamo')) {
    const d = saldados.find((x) => /amigo|6m|prestamo/.test(normalizarTxt(x.nombre)));
    if (d) return d;
  }

  const palabras = txt
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4 && !['cuota', 'pago', 'credito', 'mensual', 'meses'].includes(w));
  if (!palabras.length) return null;
  return saldados.find((d) => palabras.some((w) => normalizarTxt(d.nombre).includes(w))) ?? null;
}

/** Inserta el abono y descuenta del saldo (y de las cuotas si es cuota ordinaria). */
export async function registrarAbono(
  deuda: DeudaTarjeta,
  abono: NewAbono,
): Promise<{ abono: AbonoDeuda; deuda: DeudaTarjeta }> {
  const nuevo = check(await db().from('abonos_deudas').insert(abono).select().single()) as AbonoDeuda;
  const nuevoSaldo = Math.max(0, deuda.saldo_actual - abono.monto);
  const patch: Partial<DeudaTarjeta> = { saldo_actual: nuevoSaldo };
  if (abono.tipo_abono === 'Cuota ordinaria') patch.cuotas_restantes = Math.max(0, deuda.cuotas_restantes - 1);
  if (deuda.tipo === 'Crédito' && nuevoSaldo === 0) {
    patch.cuotas_restantes = 0;
    patch.fecha_saldado = abono.fecha;
  }
  const actualizada = await updateDeuda(deuda.id, patch);
  return { abono: nuevo, deuda: actualizada };
}

/** Marca un crédito como pagado totalmente con fecha, registrando opcionalmente el abono final por el saldo restante. */
export async function saldarDeuda(
  deuda: DeudaTarjeta,
  fecha: string,
  registrarAbonoFinal: boolean,
  notas = '',
): Promise<{ abono: AbonoDeuda | null; deuda: DeudaTarjeta }> {
  let abono: AbonoDeuda | null = null;
  if (registrarAbonoFinal && deuda.saldo_actual > 0) {
    abono = check(
      await db()
        .from('abonos_deudas')
        .insert({
          deuda_id: deuda.id,
          fecha,
          monto: deuda.saldo_actual,
          tipo_abono: 'Abono extraordinario a capital',
          notas: notas.trim() || 'Pago total de la deuda',
        })
        .select()
        .single(),
    ) as AbonoDeuda;
  }
  const actualizada = await updateDeuda(deuda.id, {
    saldo_actual: 0,
    cuotas_restantes: 0,
    fecha_saldado: fecha,
  });
  return { abono, deuda: actualizada };
}

/** Elimina un abono y revierte su efecto sobre la deuda. */
export async function eliminarAbono(deuda: DeudaTarjeta | undefined, abono: AbonoDeuda): Promise<DeudaTarjeta | null> {
  check(await db().from('abonos_deudas').delete().eq('id', abono.id));
  if (!deuda) return null;
  const nuevoSaldo = deuda.saldo_actual + abono.monto;
  const patch: Partial<DeudaTarjeta> = { saldo_actual: nuevoSaldo };
  if (abono.tipo_abono === 'Cuota ordinaria') patch.cuotas_restantes = deuda.cuotas_restantes + 1;
  if (nuevoSaldo > 0 && deuda.fecha_saldado) patch.fecha_saldado = null;
  return updateDeuda(deuda.id, patch);
}

/** Suma (o resta) un consumo al saldo de la tarjeta vinculada al medio de pago. */
async function ajustarTarjeta(
  deudas: DeudaTarjeta[],
  medio: string,
  delta: number,
): Promise<DeudaTarjeta | null> {
  if (!esMedioTarjeta(medio) || delta === 0) return null;
  const d = deudaDeMedio(deudas, medio);
  if (!d) return null;
  const saldo = Math.max(0, d.saldo_actual + delta);
  const patch: Partial<DeudaTarjeta> = { saldo_actual: saldo };
  if (saldo > 0 && d.cuotas_restantes === 0) patch.cuotas_restantes = 1;
  return updateDeuda(d.id, patch);
}

// ---------------------------------------------------------------- Gastos diarios

export async function insertGasto(
  g: NewGasto,
  deudas: DeudaTarjeta[],
): Promise<{ gasto: GastoDiario; tarjeta: DeudaTarjeta | null }> {
  const gasto = check(await db().from('gastos_diarios').insert(g).select().single()) as GastoDiario;
  const tarjeta = await ajustarTarjeta(deudas, g.medio, g.valor);
  return { gasto, tarjeta };
}

export async function updateGasto(
  anterior: GastoDiario,
  patch: NewGasto,
  deudas: DeudaTarjeta[],
): Promise<{ gasto: GastoDiario; tarjetas: DeudaTarjeta[] }> {
  const gasto = check(
    await db().from('gastos_diarios').update(patch).eq('id', anterior.id).select().single(),
  ) as GastoDiario;
  const tarjetas: DeudaTarjeta[] = [];
  let lista = deudas;
  if (anterior.medio === patch.medio) {
    const t = await ajustarTarjeta(lista, patch.medio, patch.valor - anterior.valor);
    if (t) tarjetas.push(t);
  } else {
    const t1 = await ajustarTarjeta(lista, anterior.medio, -anterior.valor);
    if (t1) {
      tarjetas.push(t1);
      lista = lista.map((d) => (d.id === t1.id ? t1 : d));
    }
    const t2 = await ajustarTarjeta(lista, patch.medio, patch.valor);
    if (t2) tarjetas.push(t2);
  }
  return { gasto, tarjetas };
}

export async function deleteGasto(g: GastoDiario, deudas: DeudaTarjeta[]): Promise<DeudaTarjeta | null> {
  check(await db().from('gastos_diarios').delete().eq('id', g.id));
  return ajustarTarjeta(deudas, g.medio, -g.valor);
}

// ---------------------------------------------------------------- Clonar mes

export interface ResultadoClon {
  movimientos: number;
  tarjetas: number;
  omitidosSaldados: number;
}

export async function existeMes(mes: string): Promise<boolean> {
  const [a, b] = await Promise.all([
    db().from('ingresos').select('id', { count: 'exact', head: true }).eq('mes', mes),
    db().from('movimientos').select('id', { count: 'exact', head: true }).eq('mes', mes),
  ]);
  if (a.error) throw a.error;
  if (b.error) throw b.error;
  return (a.count ?? 0) + (b.count ?? 0) > 0;
}

/**
 * Copia el ingreso base (extra = 0) y SOLO los movimientos recurrentes (en 'Pendiente'),
 * omitiendo automáticamente créditos ya saldados totalmente.
 * Opcional: convierte los consumos con Tarjeta NU / Guama del mes origen en pagos de 1 cuota.
 */
export async function clonarMes(
  origen: string,
  destino: string,
  traerTarjetas: boolean,
  deudas: DeudaTarjeta[],
): Promise<ResultadoClon> {
  const { ingreso, movimientos, gastos } = await fetchMes(origen);

  check(
    await db()
      .from('ingresos')
      .upsert({ mes: destino, base: ingreso?.base ?? 0, extra: 0 }, { onConflict: 'user_id,mes' }),
  );

  const todosRecurrentes = movimientos.filter((m) => m.recurrente);
  const recurrentes = todosRecurrentes.filter((m) => !movimientoEsDeCreditoSaldado(m, deudas));
  const omitidosSaldados = todosRecurrentes.length - recurrentes.length;

  const nuevos: NewMovimiento[] = recurrentes.map((m, i) => ({
    mes: destino,
    orden: i + 1,
    concepto: m.concepto,
    categoria: m.categoria,
    valor: m.valor,
    valor_total: m.valor_total ?? null,
    dia_limite: m.dia_limite ?? null,
    numero_cuenta: m.numero_cuenta ?? '',
    estado: 'Pendiente',
    recurrente: true,
    notas: m.notas ?? '',
  }));

  let tarjetas = 0;
  if (traerTarjetas) {
    for (const medio of ['Tarjeta NU', 'Tarjeta Guama'] as const) {
      const total = gastos.filter((g) => g.medio === medio).reduce((s, g) => s + g.valor, 0);
      if (total <= 0) continue;
      const d = deudaDeMedio(deudas, medio);
      const corte = d?.dia_corte ? `Corte día ${d.dia_corte}` : '';
      const pago = d?.dia_pago ? `Pago límite día ${d.dia_pago}` : '';
      nuevos.push({
        mes: destino,
        orden: nuevos.length + 1,
        concepto: `${medio} (consumos ${origen} - 1 cuota)`,
        categoria: 'Tarjeta',
        valor: total,
        dia_limite: d?.dia_pago ?? null,
        estado: 'Pendiente',
        recurrente: false,
        notas: [corte, pago].filter(Boolean).join(' - ') || 'Traído desde el control diario',
      });
      tarjetas++;
    }
  }

  if (nuevos.length) check(await db().from('movimientos').insert(nuevos));
  return { movimientos: recurrentes.length, tarjetas, omitidosSaldados };
}

// ---------------------------------------------------------------- Comparativo mensual

export interface ResumenMensual {
  mes: string;
  label: string;
  ingresos: number;
  compromisos: number;
  gastosEfectivo: number;
  dineroLibre: number;
}

/** Resume todos los meses disponibles (últimos 12) para el gráfico comparativo mes a mes. */
export async function fetchHistoricoMensual(): Promise<ResumenMensual[]> {
  const [ing, mov, gas] = await Promise.all([
    db().from('ingresos').select('mes,base,extra'),
    db().from('movimientos').select('mes,valor'),
    db().from('gastos_diarios').select('mes,medio,valor'),
  ]);

  const map = new Map<string, { ingresos: number; compromisos: number; gastosEfectivo: number }>();
  const ensure = (m: string) => {
    let row = map.get(m);
    if (!row) {
      row = { ingresos: 0, compromisos: 0, gastosEfectivo: 0 };
      map.set(m, row);
    }
    return row;
  };

  for (const r of (check(ing) as { mes: string; base: number; extra: number }[]) ?? []) {
    ensure(r.mes).ingresos += (r.base || 0) + (r.extra || 0);
  }
  for (const r of (check(mov) as { mes: string; valor: number }[]) ?? []) {
    ensure(r.mes).compromisos += r.valor || 0;
  }
  for (const r of (check(gas) as { mes: string; medio: string; valor: number }[]) ?? []) {
    if (esMedioEfectivo(r.medio)) ensure(r.mes).gastosEfectivo += r.valor || 0;
  }

  return [...map.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-12)
    .map(([mes, v]) => ({
      mes,
      label: nombreMesCorto(mes),
      ingresos: v.ingresos,
      compromisos: v.compromisos,
      gastosEfectivo: v.gastosEfectivo,
      dineroLibre: v.ingresos - v.compromisos - v.gastosEfectivo,
    }));
}

// ---------------------------------------------------------------- Respaldo

export async function exportarTodo(): Promise<Backup> {
  const [ing, mov, gas, deu, abo] = await Promise.all([
    db().from('ingresos').select('*').order('mes'),
    db().from('movimientos').select('*').order('mes').order('orden'),
    db().from('gastos_diarios').select('*').order('fecha'),
    db().from('deudas_tarjetas').select('*').order('created_at'),
    db().from('abonos_deudas').select('*').order('fecha'),
  ]);
  return {
    app: 'My Money',
    version: 1,
    exportado_en: new Date().toISOString(),
    data: {
      ingresos: check(ing) as Ingreso[],
      movimientos: check(mov) as Movimiento[],
      gastos_diarios: check(gas) as GastoDiario[],
      deudas_tarjetas: check(deu) as DeudaTarjeta[],
      abonos_deudas: check(abo) as AbonoDeuda[],
    },
  };
}

function sinUsuario<T extends { user_id?: string }>(rows: T[], userId: string): T[] {
  return rows.map((r) => ({ ...r, user_id: userId }));
}

/** Importa un respaldo JSON fusionando por id (los registros existentes con el mismo id se sobrescriben). */
export async function importarRespaldo(b: Backup, userId: string): Promise<number> {
  if (!b || typeof b !== 'object' || !b.data) throw new Error('El archivo no es un respaldo válido de My Money.');
  const d = b.data;
  let total = 0;

  if (d.ingresos?.length) {
    const rows = d.ingresos.map(({ mes, base, extra }) => ({ mes, base, extra, user_id: userId }));
    check(await db().from('ingresos').upsert(rows, { onConflict: 'user_id,mes' }));
    total += rows.length;
  }
  if (d.deudas_tarjetas?.length) {
    check(await db().from('deudas_tarjetas').upsert(sinUsuario(d.deudas_tarjetas, userId), { onConflict: 'id' }));
    total += d.deudas_tarjetas.length;
  }
  if (d.movimientos?.length) {
    check(await db().from('movimientos').upsert(sinUsuario(d.movimientos, userId), { onConflict: 'id' }));
    total += d.movimientos.length;
  }
  if (d.gastos_diarios?.length) {
    check(await db().from('gastos_diarios').upsert(sinUsuario(d.gastos_diarios, userId), { onConflict: 'id' }));
    total += d.gastos_diarios.length;
  }
  if (d.abonos_deudas?.length) {
    check(await db().from('abonos_deudas').upsert(sinUsuario(d.abonos_deudas, userId), { onConflict: 'id' }));
    total += d.abonos_deudas.length;
  }
  return total;
}
