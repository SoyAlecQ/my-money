import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as api from './api';
import { seedEnero2027 } from './seed';
import { cicloTarjeta, mensajeError, mesActualBogota, todayBogota } from './format';
import type {
  AbonoDeuda,
  Backup,
  DeudaTarjeta,
  Estado,
  GastoDiario,
  Ingreso,
  Movimiento,
  NewAbono,
  NewDeuda,
  NewGasto,
  NewMovimiento,
} from './types';
import { esMedioEfectivo } from './types';
import { useUI } from '../components/ui';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

interface Store {
  userId: string;
  meses: string[];
  mes: string;
  setMes: (m: string) => void;
  ingreso: Ingreso | null;
  movimientos: Movimiento[];
  gastos: GastoDiario[];
  deudas: DeudaTarjeta[];
  abonos: AbonoDeuda[];
  gastosCiclo: GastoDiario[];
  loading: boolean;
  loadingMes: boolean;
  loadError: string | null;
  dbVacia: boolean;
  saveStatus: SaveStatus;
  reload: () => Promise<void>;
  saveIngreso: (base: number, extra: number) => Promise<void>;
  addMovimiento: (m: Omit<NewMovimiento, 'mes' | 'orden'>) => Promise<void>;
  editMovimiento: (id: string, patch: Partial<Movimiento>) => Promise<void>;
  toggleEstado: (m: Movimiento) => Promise<void>;
  removeMovimiento: (id: string) => Promise<void>;
  moveMovimiento: (id: string, dir: -1 | 1) => Promise<void>;
  reorderMovimientos: (fromIdx: number, toIdx: number) => Promise<void>;
  addGasto: (g: NewGasto) => Promise<boolean>;
  editGasto: (anterior: GastoDiario, g: NewGasto) => Promise<boolean>;
  removeGasto: (g: GastoDiario) => Promise<void>;
  addDeuda: (d: NewDeuda) => Promise<boolean>;
  editDeuda: (id: string, patch: Partial<DeudaTarjeta>) => Promise<boolean>;
  removeDeuda: (id: string) => Promise<void>;
  pagarDeuda: (d: DeudaTarjeta, a: NewAbono) => Promise<boolean>;
  saldarDeuda: (d: DeudaTarjeta, fecha: string, registrarAbonoFinal: boolean, notas?: string) => Promise<boolean>;
  removeAbono: (a: AbonoDeuda) => Promise<void>;
  seed: () => Promise<void>;
  clonar: (destino: string, traerTarjetas: boolean) => Promise<boolean>;
  importar: (b: Backup) => Promise<boolean>;
  kpis: Kpis;
}

export interface Kpis {
  totalIngresos: number;
  totalCompromisos: number;
  pisoPendiente: number;
  pagado: number;
  gastosEfectivo: number;
  gastosTarjeta: number;
  dineroLibre: number;
}

const Ctx = createContext<Store | null>(null);

function elegirMesInicial(meses: string[]): string {
  const guardado = localStorage.getItem('mym-mes');
  if (guardado && /^\d{4}-\d{2}$/.test(guardado) && (meses.includes(guardado) || meses.length === 0)) return guardado;
  const actual = mesActualBogota();
  if (meses.includes(actual)) return actual;
  const futuro = meses.find((m) => m > actual);
  return futuro ?? meses[meses.length - 1] ?? actual;
}

export function DataProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const { toast } = useUI();
  const [meses, setMeses] = useState<string[]>([]);
  const [mes, setMesState] = useState<string>('');
  const [ingreso, setIngreso] = useState<Ingreso | null>(null);
  const [movimientos, setMovimientos] = useState<Movimiento[]>([]);
  const [gastos, setGastos] = useState<GastoDiario[]>([]);
  const [deudas, setDeudas] = useState<DeudaTarjeta[]>([]);
  const [abonos, setAbonos] = useState<AbonoDeuda[]>([]);
  const [gastosCiclo, setGastosCiclo] = useState<GastoDiario[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMes, setLoadingMes] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [dbVacia, setDbVacia] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const pending = useRef(0);
  const idleTimer = useRef<ReturnType<typeof setTimeout>>();
  const mesRef = useRef(mes);
  mesRef.current = mes;

  // Envuelve cualquier escritura: indicador "Guardando… / Guardado" + manejo de errores amigable.
  const track = useCallback(
    async <T,>(fn: () => Promise<T>, okMsg?: string): Promise<T | undefined> => {
      pending.current++;
      setSaveStatus('saving');
      clearTimeout(idleTimer.current);
      try {
        const r = await fn();
        pending.current--;
        if (pending.current === 0) {
          setSaveStatus('saved');
          idleTimer.current = setTimeout(() => setSaveStatus('idle'), 1800);
        }
        if (okMsg) toast(okMsg);
        return r;
      } catch (e) {
        pending.current--;
        setSaveStatus('error');
        idleTimer.current = setTimeout(() => setSaveStatus('idle'), 4000);
        toast(mensajeError(e), 'error');
        return undefined;
      }
    },
    [toast],
  );

  const cargarCiclo = useCallback(async (lista: DeudaTarjeta[]) => {
    const cortes = lista.filter((d) => d.tipo === 'Tarjeta' && d.dia_corte).map((d) => cicloTarjeta(d.dia_corte!));
    if (!cortes.length) return setGastosCiclo([]);
    const desde = cortes.map((c) => c.desde).sort()[0];
    const hasta = cortes.map((c) => c.hasta).sort().reverse()[0];
    try {
      setGastosCiclo(await api.fetchGastosTarjeta(desde, hasta));
    } catch {
      /* no crítico */
    }
  }, []);

  const cargarMes = useCallback(async (m: string) => {
    setLoadingMes(true);
    try {
      const r = await api.fetchMes(m);
      if (mesRef.current !== m) return;
      setIngreso(r.ingreso);
      setMovimientos(r.movimientos);
      setGastos(r.gastos);
    } catch (e) {
      toast(mensajeError(e), 'error');
    } finally {
      setLoadingMes(false);
    }
  }, [toast]);

  const reload = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [ms, ds, ab, vacia] = await Promise.all([api.fetchMeses(), api.fetchDeudas(), api.fetchAbonos(), api.isDbVacia()]);
      setMeses(ms);
      setDeudas(ds);
      setAbonos(ab);
      setDbVacia(vacia);
      const inicial = mesRef.current && (ms.includes(mesRef.current) || !ms.length) ? mesRef.current : elegirMesInicial(ms);
      mesRef.current = inicial;
      setMesState(inicial);
      await Promise.all([cargarMes(inicial), cargarCiclo(ds)]);
    } catch (e) {
      setLoadError(mensajeError(e));
    } finally {
      setLoading(false);
    }
  }, [cargarMes, cargarCiclo]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const setMes = useCallback(
    (m: string) => {
      if (!/^\d{4}-\d{2}$/.test(m)) return;
      localStorage.setItem('mym-mes', m);
      mesRef.current = m;
      setMesState(m);
      void cargarMes(m);
    },
    [cargarMes],
  );

  const registrarMes = (m: string) => setMeses((prev) => (prev.includes(m) ? prev : [...prev, m].sort()));
  const upsertDeudaLocal = (d: DeudaTarjeta | null | undefined) => {
    if (d) setDeudas((prev) => prev.map((x) => (x.id === d.id ? d : x)));
  };

  // ---------------------------------------------------------------- Ingresos
  const saveIngreso = async (base: number, extra: number) => {
    const prev = ingreso;
    setIngreso({ ...(prev ?? { id: 'tmp', mes }), mes, base, extra } as Ingreso);
    const r = await track(() => api.upsertIngreso(mes, base, extra));
    if (r) {
      setIngreso(r);
      registrarMes(mes);
      setDbVacia(false);
    } else setIngreso(prev);
  };

  // ---------------------------------------------------------------- Movimientos
  const addMovimiento = async (m: Omit<NewMovimiento, 'mes' | 'orden'>) => {
    const orden = (movimientos.reduce((mx, x) => Math.max(mx, x.orden), 0) || 0) + 1;
    const r = await track(() => api.insertMovimiento({ ...m, mes, orden }), 'Compromiso agregado');
    if (r) {
      setMovimientos((p) => [...p, r].sort((a, b) => a.orden - b.orden));
      registrarMes(mes);
      setDbVacia(false);
    }
  };

  const editMovimiento = async (id: string, patch: Partial<Movimiento>) => {
    const prev = movimientos;
    setMovimientos((p) => p.map((x) => (x.id === id ? { ...x, ...patch } : x)));
    const r = await track(() => api.updateMovimiento(id, patch));
    if (r) setMovimientos((p) => p.map((x) => (x.id === id ? r : x)));
    else setMovimientos(prev);
  };

  const toggleEstado = async (m: Movimiento) => {
    const estado: Estado = m.estado === 'Pagado' ? 'Pendiente' : 'Pagado';
    await editMovimiento(m.id, { estado });
  };

  const removeMovimiento = async (id: string) => {
    const prev = movimientos;
    setMovimientos((p) => p.filter((x) => x.id !== id));
    const ok = await track(() => api.deleteMovimiento(id).then(() => true), 'Compromiso eliminado');
    if (!ok) setMovimientos(prev);
  };

  const reorderMovimientos = async (fromIdx: number, toIdx: number) => {
    const lista = [...movimientos].sort((a, b) => a.orden - b.orden);
    if (fromIdx < 0 || toIdx < 0 || fromIdx >= lista.length || toIdx >= lista.length || fromIdx === toIdx) return;
    const nueva = [...lista];
    const [item] = nueva.splice(fromIdx, 1);
    nueva.splice(toIdx, 0, item);
    // Renumeramos todo para mantener un orden limpio 1..n
    const renum = nueva.map((x, k) => ({ ...x, orden: k + 1 }));
    const cambios = renum.filter((x) => lista.find((y) => y.id === x.id)?.orden !== x.orden);
    if (!cambios.length) return;
    const prev = movimientos;
    setMovimientos(renum);
    const ok = await track(() => Promise.all(cambios.map((c) => api.updateMovimiento(c.id, { orden: c.orden }))).then(() => true));
    if (!ok) setMovimientos(prev);
  };

  const moveMovimiento = async (id: string, dir: -1 | 1) => {
    const lista = [...movimientos].sort((a, b) => a.orden - b.orden);
    const i = lista.findIndex((x) => x.id === id);
    await reorderMovimientos(i, i + dir);
  };

  // ---------------------------------------------------------------- Gastos
  const addGasto = async (g: NewGasto) => {
    const r = await track(() => api.insertGasto(g, deudas), 'Gasto anotado');
    if (!r) return false;
    if (r.gasto.mes === mesRef.current)
      setGastos((p) => [r.gasto, ...p].sort((a, b) => b.fecha.localeCompare(a.fecha)));
    upsertDeudaLocal(r.tarjeta);
    setDbVacia(false);
    void cargarCiclo(r.tarjeta ? deudas.map((d) => (d.id === r.tarjeta!.id ? r.tarjeta! : d)) : deudas);
    return true;
  };

  const editGasto = async (anterior: GastoDiario, g: NewGasto) => {
    const r = await track(() => api.updateGasto(anterior, g, deudas), 'Gasto actualizado');
    if (!r) return false;
    setGastos((p) =>
      p
        .map((x) => (x.id === anterior.id ? r.gasto : x))
        .filter((x) => x.mes === mesRef.current)
        .sort((a, b) => b.fecha.localeCompare(a.fecha)),
    );
    let nd = deudas;
    for (const t of r.tarjetas) nd = nd.map((d) => (d.id === t.id ? t : d));
    setDeudas(nd);
    void cargarCiclo(nd);
    return true;
  };

  const removeGasto = async (g: GastoDiario) => {
    const prev = gastos;
    setGastos((p) => p.filter((x) => x.id !== g.id));
    const r = await track(() => api.deleteGasto(g, deudas).then((t) => ({ t })), 'Gasto eliminado');
    if (!r) return setGastos(prev);
    upsertDeudaLocal(r.t);
    setGastosCiclo((p) => p.filter((x) => x.id !== g.id));
  };

  // ---------------------------------------------------------------- Deudas
  const addDeuda = async (d: NewDeuda) => {
    const r = await track(() => api.insertDeuda(d), 'Deuda / tarjeta agregada');
    if (!r) return false;
    setDeudas((p) => [...p, r]);
    setDbVacia(false);
    return true;
  };

  const editDeuda = async (id: string, patch: Partial<DeudaTarjeta>) => {
    const r = await track(() => api.updateDeuda(id, patch), 'Cambios guardados');
    if (!r) return false;
    upsertDeudaLocal(r);
    return true;
  };

  const removeDeuda = async (id: string) => {
    const ok = await track(() => api.deleteDeuda(id).then(() => true), 'Deuda eliminada');
    if (ok) {
      setDeudas((p) => p.filter((x) => x.id !== id));
      setAbonos((p) => p.filter((x) => x.deuda_id !== id));
    }
  };

  const pagarDeuda = async (d: DeudaTarjeta, a: NewAbono) => {
    const r = await track(() => api.registrarAbono(d, a), 'Pago registrado');
    if (!r) return false;
    upsertDeudaLocal(r.deuda);
    setAbonos((p) => [r.abono, ...p].sort((x, y) => y.fecha.localeCompare(x.fecha)));
    return true;
  };

  const saldarDeuda = async (d: DeudaTarjeta, fecha: string, registrarAbonoFinal: boolean, notas = '') => {
    const r = await track(() => api.saldarDeuda(d, fecha, registrarAbonoFinal, notas), '¡Deuda marcada como pagada totalmente!');
    if (!r) return false;
    upsertDeudaLocal(r.deuda);
    if (r.abono) setAbonos((p) => [r.abono!, ...p].sort((x, y) => y.fecha.localeCompare(x.fecha)));
    return true;
  };

  const removeAbono = async (a: AbonoDeuda) => {
    const d = deudas.find((x) => x.id === a.deuda_id);
    const r = await track(() => api.eliminarAbono(d, a).then((deuda) => ({ deuda })), 'Abono eliminado y saldo restaurado');
    if (!r) return;
    upsertDeudaLocal(r.deuda);
    setAbonos((p) => p.filter((x) => x.id !== a.id));
  };

  // ---------------------------------------------------------------- Seed / clonar / importar
  const seed = async () => {
    const r = await track(() => seedEnero2027(), '¡Plan Inicial Enero 2027 cargado!');
    if (r) {
      mesRef.current = '2027-01';
      localStorage.setItem('mym-mes', '2027-01');
      await reload();
    }
  };

  const clonar = async (destino: string, traerTarjetas: boolean) => {
    const existe = await track(() => api.existeMes(destino));
    if (existe === undefined) return false;
    if (existe) {
      toast(`El mes ${destino} ya tiene datos. Elimínalos o selecciónalo directamente.`, 'error');
      return false;
    }
    const r = await track(() => api.clonarMes(mes, destino, traerTarjetas, deudas));
    if (!r) return false;
    toast(
      `Mes ${destino} creado: ${r.movimientos} compromisos recurrentes${r.tarjetas ? ` + ${r.tarjetas} pago(s) de tarjeta` : ''}${r.omitidosSaldados ? ` (${r.omitidosSaldados} crédito(s) saldado(s) omitido(s))` : ''}.`,
    );
    registrarMes(destino);
    setMes(destino);
    return true;
  };

  const importar = async (b: Backup) => {
    const n = await track(() => api.importarRespaldo(b, userId));
    if (n === undefined) return false;
    toast(`Respaldo importado: ${n} registros.`);
    await reload();
    return true;
  };

  // ---------------------------------------------------------------- KPIs
  const kpis = useMemo<Kpis>(() => {
    const totalIngresos = (ingreso?.base ?? 0) + (ingreso?.extra ?? 0);
    const totalCompromisos = movimientos.reduce((s, m) => s + m.valor, 0);
    const pisoPendiente = movimientos.filter((m) => m.estado === 'Pendiente').reduce((s, m) => s + m.valor, 0);
    const gastosEfectivo = gastos.filter((g) => esMedioEfectivo(g.medio)).reduce((s, g) => s + g.valor, 0);
    const gastosTarjeta = gastos.filter((g) => !esMedioEfectivo(g.medio)).reduce((s, g) => s + g.valor, 0);
    return {
      totalIngresos,
      totalCompromisos,
      pisoPendiente,
      pagado: totalCompromisos - pisoPendiente,
      gastosEfectivo,
      gastosTarjeta,
      dineroLibre: totalIngresos - totalCompromisos - gastosEfectivo,
    };
  }, [ingreso, movimientos, gastos]);

  const value: Store = {
    userId,
    meses,
    mes,
    setMes,
    ingreso,
    movimientos,
    gastos,
    deudas,
    abonos,
    gastosCiclo,
    loading,
    loadingMes,
    loadError,
    dbVacia,
    saveStatus,
    reload,
    saveIngreso,
    addMovimiento,
    editMovimiento,
    toggleEstado,
    removeMovimiento,
    moveMovimiento,
    reorderMovimientos,
    addGasto,
    editGasto,
    removeGasto,
    addDeuda,
    editDeuda,
    removeDeuda,
    pagarDeuda,
    saldarDeuda,
    removeAbono,
    seed,
    clonar,
    importar,
    kpis,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData(): Store {
  const c = useContext(Ctx);
  if (!c) throw new Error('useData fuera de DataProvider');
  return c;
}

export { todayBogota };
