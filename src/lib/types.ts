export const CATEGORIAS = [
  'Vivienda',
  'Servicios',
  'Crédito',
  'Tarjeta',
  'Salud',
  'Hogar',
  'Personal',
  'Otros',
] as const;
export type Categoria = (typeof CATEGORIAS)[number];

export const MEDIOS = ['Efectivo / Nequi', 'Débito', 'Tarjeta NU', 'Tarjeta Guama'] as const;
export type Medio = (typeof MEDIOS)[number];
export const MEDIOS_EFECTIVO: Medio[] = ['Efectivo / Nequi', 'Débito'];
export const MEDIOS_TARJETA: Medio[] = ['Tarjeta NU', 'Tarjeta Guama'];
export const esMedioEfectivo = (m: string) => (MEDIOS_EFECTIVO as string[]).includes(m);
export const esMedioTarjeta = (m: string) => (MEDIOS_TARJETA as string[]).includes(m);

export const TIPOS_GASTO = [
  'Mercado',
  'Alimentación',
  'Transporte / Moto',
  'Antojo / Domicilio',
  'Hogar',
  'Salud',
  'Otros',
] as const;
export type TipoGasto = (typeof TIPOS_GASTO)[number];

export type Estado = 'Pendiente' | 'Pagado';
export type TipoDeuda = 'Crédito' | 'Tarjeta';
export const TIPOS_ABONO = ['Cuota ordinaria', 'Abono extraordinario a capital'] as const;
export type TipoAbono = (typeof TIPOS_ABONO)[number];

export interface Ingreso {
  id: string;
  user_id?: string;
  mes: string;
  base: number;
  extra: number;
  created_at?: string;
}

export interface Movimiento {
  id: string;
  user_id?: string;
  mes: string;
  orden: number;
  concepto: string;
  categoria: Categoria;
  valor: number;
  valor_total?: number | null;
  dia_limite?: number | null;
  numero_cuenta?: string;
  estado: Estado;
  recurrente: boolean;
  notas: string;
  created_at?: string;
}

export interface GastoDiario {
  id: string;
  user_id?: string;
  mes: string;
  fecha: string; // yyyy-MM-dd
  descripcion: string;
  medio: Medio;
  tipo: TipoGasto;
  valor: number;
  valor_total?: number | null;
  created_at?: string;
}

export interface DeudaTarjeta {
  id: string;
  user_id?: string;
  nombre: string;
  tipo: TipoDeuda;
  monto_inicial_o_cupo: number;
  saldo_actual: number;
  cuota_mensual: number;
  cuotas_restantes: number;
  dia_corte: number | null;
  dia_pago: number | null;
  fecha_saldado?: string | null;
  notas: string;
  created_at?: string;
}

export interface AbonoDeuda {
  id: string;
  user_id?: string;
  deuda_id: string;
  fecha: string;
  monto: number;
  tipo_abono: TipoAbono;
  notas: string;
}

export type NewMovimiento = Omit<Movimiento, 'id' | 'user_id' | 'created_at'>;
export type NewGasto = Omit<GastoDiario, 'id' | 'user_id' | 'created_at'>;
export type NewDeuda = Omit<DeudaTarjeta, 'id' | 'user_id' | 'created_at'>;
export type NewAbono = Omit<AbonoDeuda, 'id' | 'user_id'>;

export interface Backup {
  app: 'My Money' | 'My M';
  version: 1;
  exportado_en: string;
  data: {
    ingresos: Ingreso[];
    movimientos: Movimiento[];
    gastos_diarios: GastoDiario[];
    deudas_tarjetas: DeudaTarjeta[];
    abonos_deudas: AbonoDeuda[];
  };
}
