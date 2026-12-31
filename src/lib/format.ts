// Utilidades de formato para Colombia: COP sin decimales, fechas dd/MM/yyyy, zona America/Bogota.

export const TZ = 'America/Bogota';

/** $3.250.262  |  -$45.000 */
export function formatCOP(value: number | null | undefined): string {
  const n = Math.round(Number(value) || 0);
  const abs = Math.abs(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${n < 0 ? '-' : ''}$${abs}`;
}

/** Separador de miles sin símbolo (para inputs): 3.250.262 */
export function formatMiles(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '';
  return Math.round(value)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Convierte "3.250.262" / "$ 3.250.262" / "3250262" en 3250262 */
export function parseCOP(text: string): number {
  const digits = (text || '').replace(/[^\d]/g, '');
  return digits ? parseInt(digits, 10) : 0;
}

/** yyyy-MM-dd de hoy en Bogotá */
export function todayBogota(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

/** yyyy-MM-dd -> dd/MM/yyyy */
export function formatFecha(iso: string | null | undefined): string {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

/** yyyy-MM-dd -> yyyy-MM */
export const mesDeFecha = (iso: string) => iso.slice(0, 7);

export const mesActualBogota = () => todayBogota().slice(0, 7);

const MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

/** 2027-01 -> Enero 2027 */
export function nombreMes(mes: string): string {
  const [y, m] = mes.split('-').map(Number);
  return `${MESES[(m || 1) - 1]} ${y}`;
}

export function nombreMesCorto(mes: string): string {
  const [y, m] = mes.split('-').map(Number);
  return `${MESES[(m || 1) - 1].slice(0, 3)} ${String(y).slice(2)}`;
}

/** Suma n meses a yyyy-MM */
export function sumarMes(mes: string, n: number): string {
  const [y, m] = mes.split('-').map(Number);
  const total = y * 12 + (m - 1) + n;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  return `${ny}-${String(nm).padStart(2, '0')}`;
}

export function diasEnMes(year: number, month1: number): number {
  return new Date(Date.UTC(year, month1, 0)).getUTCDate();
}

/** Crea yyyy-MM-dd ajustando el día al último día del mes si no existe (p. ej. 31 en febrero). */
export function fechaISO(year: number, month1: number, day: number): string {
  const d = Math.min(day, diasEnMes(year, month1));
  return `${year}-${String(month1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function isoToUTC(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function diffDias(desdeISO: string, hastaISO: string): number {
  return Math.round((isoToUTC(hastaISO) - isoToUTC(desdeISO)) / 86_400_000);
}

export function sumarDias(iso: string, n: number): string {
  const t = new Date(isoToUTC(iso) + n * 86_400_000);
  return t.toISOString().slice(0, 10);
}

/** Próxima fecha (hoy incluido) en que cae el día `dia` del mes. */
export function proximaFechaDia(dia: number, hoyISO = todayBogota()): string {
  const [y, m, d] = hoyISO.split('-').map(Number);
  const esteMes = fechaISO(y, m, dia);
  if (Math.min(dia, diasEnMes(y, m)) >= d) return esteMes;
  const sig = sumarMes(`${y}-${String(m).padStart(2, '0')}`, 1);
  const [ny, nm] = sig.split('-').map(Number);
  return fechaISO(ny, nm, dia);
}

/**
 * Ciclo de facturación vigente de una tarjeta con día de corte `corte`:
 * desde el día siguiente al último corte hasta el próximo corte (incluido).
 */
export function cicloTarjeta(corte: number, hoyISO = todayBogota()): { desde: string; hasta: string } {
  const hasta = proximaFechaDia(corte, hoyISO);
  const mesAnterior = sumarMes(hasta.slice(0, 7), -1);
  const [py, pm] = mesAnterior.split('-').map(Number);
  const corteAnterior = fechaISO(py, pm, corte);
  return { desde: sumarDias(corteAnterior, 1), hasta };
}

export function pct(part: number, total: number): number {
  if (!total) return 0;
  return Math.max(0, Math.min(100, (part / total) * 100));
}

export function mensajeError(err: unknown): string {
  const msg =
    (err && typeof err === 'object' && 'message' in err ? String((err as { message: unknown }).message) : String(err)) ||
    '';
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(msg))
    return 'Sin conexión con el servidor. Revisa tu internet e inténtalo de nuevo.';
  if (/invalid login credentials/i.test(msg)) return 'Correo o contraseña incorrectos.';
  if (/email not confirmed/i.test(msg)) return 'Debes confirmar tu correo antes de ingresar.';
  if (/signups not allowed|signup is disabled/i.test(msg)) return 'El registro público está desactivado.';
  if (/jwt|token/i.test(msg)) return 'Tu sesión expiró. Vuelve a iniciar sesión.';
  if (/row-level security|permission denied/i.test(msg)) return 'No tienes permiso para esta operación (RLS).';
  if (/relation .* does not exist|could not find the table/i.test(msg))
    return 'Las tablas no existen. Ejecuta supabase/schema.sql en tu proyecto.';
  if (/duplicate key/i.test(msg)) return 'Ese registro ya existe.';
  return msg || 'Ocurrió un error inesperado.';
}
