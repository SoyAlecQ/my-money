-- =====================================================================
--  My Money — Esquema de base de datos para Supabase (PostgreSQL)
--  Script IDEMPOTENTE: se puede ejecutar varias veces en el SQL Editor
--  sin perder datos ni duplicar objetos.
--
--  Todas las tablas tienen Row Level Security (RLS): cada usuario solo
--  puede ver y modificar sus propias filas (auth.uid() = user_id).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. INGRESOS (uno por mes)
-- ---------------------------------------------------------------------
create table if not exists public.ingresos (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  mes         text not null check (mes ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  base        bigint not null default 0 check (base >= 0),
  extra       bigint not null default 0 check (extra >= 0),
  created_at  timestamptz default now(),
  constraint ingresos_user_mes_unique unique (user_id, mes)
);

-- ---------------------------------------------------------------------
-- 2. MOVIMIENTOS (flujo en cascada mensual)
-- ---------------------------------------------------------------------
create table if not exists public.movimientos (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  mes         text not null check (mes ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  orden       int not null,
  concepto    text not null,
  categoria   text not null check (categoria in
                ('Vivienda','Servicios','Crédito','Tarjeta','Salud','Hogar','Personal','Otros')),
  valor       bigint not null check (valor >= 0),
  valor_total bigint check (valor_total is null or valor_total >= 0),
  dia_limite  int check (dia_limite is null or dia_limite between 1 and 31),
  numero_cuenta text default '',
  estado      text not null default 'Pendiente' check (estado in ('Pendiente','Pagado')),
  recurrente  boolean not null default true,
  notas       text default '',
  created_at  timestamptz default now()
);

-- ---------------------------------------------------------------------
-- 3. GASTOS DIARIOS
-- ---------------------------------------------------------------------
create table if not exists public.gastos_diarios (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  mes         text not null check (mes ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  fecha       date not null,
  descripcion text not null,
  medio       text not null check (medio in
                ('Efectivo / Nequi','Débito','Tarjeta NU','Tarjeta Guama')),
  tipo        text not null check (tipo in
                ('Mercado','Alimentación','Transporte / Moto','Antojo / Domicilio','Hogar','Salud','Otros')),
  valor       bigint not null check (valor >= 0),
  valor_total bigint check (valor_total is null or valor_total >= 0),
  created_at  timestamptz default now()
);

-- Migraciones idempotentes para bases de datos ya creadas
alter table public.movimientos
  add column if not exists valor_total bigint check (valor_total is null or valor_total >= 0);
alter table public.movimientos
  add column if not exists dia_limite int check (dia_limite is null or dia_limite between 1 and 31);
alter table public.movimientos
  add column if not exists numero_cuenta text default '';
alter table public.gastos_diarios
  add column if not exists valor_total bigint check (valor_total is null or valor_total >= 0);

-- ---------------------------------------------------------------------
-- 4. DEUDAS Y TARJETAS
-- ---------------------------------------------------------------------
create table if not exists public.deudas_tarjetas (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nombre                text not null,
  tipo                  text not null check (tipo in ('Crédito','Tarjeta')),
  monto_inicial_o_cupo  bigint not null check (monto_inicial_o_cupo >= 0),
  saldo_actual          bigint not null check (saldo_actual >= 0),
  cuota_mensual         bigint not null default 0 check (cuota_mensual >= 0),
  cuotas_restantes      int not null default 1 check (cuotas_restantes >= 0),
  dia_corte             int check (dia_corte between 1 and 31),
  dia_pago              int check (dia_pago between 1 and 31),
  fecha_saldado         date,
  notas                 text default '',
  created_at            timestamptz default now()
);

alter table public.deudas_tarjetas
  add column if not exists fecha_saldado date;

-- ---------------------------------------------------------------------
-- 5. ABONOS A DEUDAS (historial de cuotas y abonos extraordinarios)
-- ---------------------------------------------------------------------
create table if not exists public.abonos_deudas (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  deuda_id    uuid not null references public.deudas_tarjetas (id) on delete cascade,
  fecha       date not null,
  monto       bigint not null check (monto > 0),
  tipo_abono  text not null check (tipo_abono in ('Cuota ordinaria','Abono extraordinario a capital')),
  notas       text default ''
);

-- ---------------------------------------------------------------------
-- Índices para las consultas más frecuentes
-- ---------------------------------------------------------------------
create index if not exists ingresos_user_mes_idx     on public.ingresos (user_id, mes);
create index if not exists movimientos_user_mes_idx  on public.movimientos (user_id, mes, orden);
create index if not exists gastos_user_mes_idx       on public.gastos_diarios (user_id, mes, fecha);
create index if not exists gastos_user_medio_idx     on public.gastos_diarios (user_id, medio, fecha);
create index if not exists deudas_user_idx           on public.deudas_tarjetas (user_id);
create index if not exists abonos_user_deuda_idx     on public.abonos_deudas (user_id, deuda_id, fecha);

-- ---------------------------------------------------------------------
-- Row Level Security: auth.uid() = user_id en SELECT/INSERT/UPDATE/DELETE
-- ---------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['ingresos','movimientos','gastos_diarios','deudas_tarjetas','abonos_deudas']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);

    execute format('drop policy if exists "%s_select_own" on public.%I', t, t);
    execute format('drop policy if exists "%s_insert_own" on public.%I', t, t);
    execute format('drop policy if exists "%s_update_own" on public.%I', t, t);
    execute format('drop policy if exists "%s_delete_own" on public.%I', t, t);

    execute format(
      'create policy "%s_select_own" on public.%I for select to authenticated using (auth.uid() = user_id)', t, t);
    execute format(
      'create policy "%s_insert_own" on public.%I for insert to authenticated with check (auth.uid() = user_id)', t, t);
    execute format(
      'create policy "%s_update_own" on public.%I for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id)', t, t);
    execute format(
      'create policy "%s_delete_own" on public.%I for delete to authenticated using (auth.uid() = user_id)', t, t);
  end loop;
end
$$;

-- Refuerzo: un abono solo puede apuntar a una deuda del mismo usuario.
drop policy if exists "abonos_deudas_insert_own" on public.abonos_deudas;
create policy "abonos_deudas_insert_own" on public.abonos_deudas
  for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.deudas_tarjetas d where d.id = deuda_id and d.user_id = auth.uid())
  );

-- Permisos de tabla para el rol autenticado (RLS sigue filtrando por fila).
grant select, insert, update, delete on
  public.ingresos, public.movimientos, public.gastos_diarios, public.deudas_tarjetas, public.abonos_deudas
  to authenticated;
revoke all on
  public.ingresos, public.movimientos, public.gastos_diarios, public.deudas_tarjetas, public.abonos_deudas
  from anon;
