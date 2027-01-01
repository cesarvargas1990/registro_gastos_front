import { renderHook, act, waitFor } from '@testing-library/react';
import useDashboardData from '../src/hooks/useDashboardData.js';
import { getJson, postJson } from '../src/utils/api.js';

jest.mock('../src/utils/api.js', () => ({
  getJson: jest.fn(),
  postJson: jest.fn(),
}));

const baseResponses = {
  '/resumen-mensual': [{ Mes: 'Enero', valor: 100 }],
  '/resumen-gastos': [{ Mes: 'Enero', valor: 200 }],
  '/resumen-gastos-mensual': [{ Mes: 'Enero', valor: 300 }],
  '/dashboard-dinamico': [{ actual_en_cuenta_ahorros: 1000, ahorro_real: 500 }],
  '/resumen_estimado_vs_real': [{ Mes: 'Enero', estimado: 100, real: 90 }],
  '/totales-por-categoria': [{ categoria: 'Test', total: 100 }],
  '/resumen-categorias-mensual': [{ Mes: 'Enero', Test: 100 }],
};

const setGetJsonImplementation = (overrides = {}) => {
  getJson.mockImplementation((url) => {
    const override = overrides[url];
    if (override) return override();
    return Promise.resolve(baseResponses[url] ?? []);
  });
};

describe('useDashboardData coverage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setGetJsonImplementation();
    postJson.mockResolvedValue({});
    window.alert = jest.fn();
  });

  it('fetches dashboard data and exposes state', async () => {
    const { result } = renderHook(() => useDashboardData());

    await waitFor(() => {
      expect(result.current.resumenMensual[0].Mes).toBe('Enero');
    });

    expect(result.current.resumenGastos[0].valor).toBe(200);
    expect(result.current.resumenTabla[0].valor).toBe(300);
    expect(result.current.indicadoresDerivados[0].actual_menos_ahorro_real).toBe(500);
    // Test para disp_desp_cump_meta_actual
    expect(result.current.indicadoresDerivados[0].disp_desp_cump_meta_actual).toBeNull();
    expect(result.current.resumenRealVsEstimado[0].real).toBe(90);
    expect(result.current.totalesCategoria[0].total).toBe(100);
    expect(result.current.datos.length).toBeGreaterThan(0);
    expect(result.current.columnas.includes('Mes')).toBe(true);
  });

  it('deriva disp_desp_cump_meta_actual cuando existe el mes actual y maneja faltantes numericos', async () => {
    const mesActual = resultMesActual();
    setGetJsonImplementation({
      '/dashboard-dinamico': () =>
        Promise.resolve([{ actual_en_cuenta_ahorros: undefined, ahorro_real: undefined }]),
      '/resumen_estimado_vs_real': () =>
        Promise.resolve([{ mes: mesActual, disp_desp_cump_meta: 321 }]),
    });

    const { result } = renderHook(() => useDashboardData());

    await waitFor(() => {
      expect(result.current.indicadoresDerivados[0].disp_desp_cump_meta_actual).toBe(321);
    });

    expect(result.current.indicadoresDerivados[0].actual_menos_ahorro_real).toBe(0);
  });

  it('calcula saldo tras meta como acumulado de disponible gastos hasta el mes actual', async () => {
    // Mes fijo: el acumulado depende de los meses anteriores al actual.
    const getMonth = jest.spyOn(Date.prototype, 'getMonth').mockReturnValue(4);
    const mesActual = 'Mayo';
    const mesesPrevios = ['Enero', 'Febrero', 'Marzo', 'Abril'].filter((mes) => mes !== mesActual);
    setGetJsonImplementation({
      '/resumen-mensual': () => Promise.resolve([{ Mes: mesActual, Pendiente_gastoFijo: 379900 }]),
      '/dashboard-dinamico': () =>
        Promise.resolve([
          {
            actual_en_cuenta_ahorros: 8600000,
            ahorro_real: 3050354,
            faltante_meta_actual: 6255458,
          },
        ]),
      '/resumen_estimado_vs_real': () =>
        Promise.resolve([
          ...mesesPrevios.map((mes, index) => ({
            mes,
            disponible_gastos: [-1110100, 205527, -3625339.2, -1835119][index],
          })),
          { mes: mesActual, disponible_gastos: -159336 },
        ]),
    });

    const { result } = renderHook(() => useDashboardData());

    await waitFor(() => {
      expect(result.current.indicadoresDerivados[0].disp_desp_cump_meta_actual).toBeCloseTo(
        -6524367.2
      );
    });
    expect(
      result.current.resumenRealVsEstimado.find((row) => row.mes === mesActual).disp_desp_cump_meta
    ).toBeCloseTo(-6524367.2);
    getMonth.mockRestore();
  });

  it('expone indicadoresDerivados vacio si dashboard-dinamico no trae datos', async () => {
    setGetJsonImplementation({
      '/dashboard-dinamico': () => Promise.resolve([]),
    });

    const { result } = renderHook(() => useDashboardData());

    await waitFor(() => {
      expect(result.current.resumenMensual.length).toBe(1);
    });

    expect(result.current.indicadoresDerivados).toEqual([]);
  });

  it('keeps datos y columnas vacías si resumen categorias mensual llega vacío', async () => {
    setGetJsonImplementation({
      '/resumen-categorias-mensual': () => Promise.resolve([]),
    });

    const { result } = renderHook(() => useDashboardData());

    await waitFor(() => {
      expect(result.current.resumenMensual.length).toBe(1);
    });

    expect(result.current.datos).toEqual([]);
    expect(result.current.columnas).toEqual([]);
  });

  it('ordena columnas de resumen categorias con base primero y calculadas despues', async () => {
    setGetJsonImplementation({
      '/resumen-categorias-mensual': () =>
        Promise.resolve([
          {
            'Disponible Estimado': 837378,
            'Disponible Real': 1017741,
            'Diff Ingreso': 0,
            Gasto: 0,
            Ingreso: 5157015,
            Mes: 'Enero',
            'Ingreso Neto Est': 9657015,
            total_mes: 5337378,
            Nota: 'extra',
          },
        ]),
    });

    const { result } = renderHook(() => useDashboardData());

    await waitFor(() => {
      expect(result.current.columnas).toEqual([
        'Mes',
        'Ingreso',
        'Gasto',
        'total_mes',
        'Nota',
        'Ingreso Neto Est',
        'Diff Ingreso',
        'Disponible Estimado',
        'Disponible Real',
      ]);
    });
  });

  it('logs errores al obtener totales y resumen categorias', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    setGetJsonImplementation({
      '/totales-por-categoria': () => Promise.reject(new Error('totales fail')),
      '/resumen-categorias-mensual': () => Promise.reject(new Error('categorias fail')),
    });

    renderHook(() => useDashboardData());

    await waitFor(() => {
      expect(errorSpy).toHaveBeenCalledWith(
        'Error al obtener totales por categoría',
        expect.any(Error)
      );
      expect(errorSpy).toHaveBeenCalledWith('Error al cargar datos:', expect.any(Error));
    });

    errorSpy.mockRestore();
  });

  it('handleGastoFijoToggle registers movement y refresca data', async () => {
    const { result } = renderHook(() => useDashboardData());

    await waitFor(() => {
      expect(result.current.resumenMensual.length).toBe(1);
    });

    act(() => {
      result.current.handleGastoFijoToggle(
        {
          Descripción: 'Test',
          Valor: 100,
          id: 1,
          categoria_id: 2,
        },
        'Enero'
      );
    });

    await waitFor(() => {
      expect(postJson).toHaveBeenCalledWith('/movimientos', expect.any(Object));
    });
    expect(getJson).toHaveBeenCalledWith('/resumen-mensual');
  });

  it('handleGastoFijoToggle alerta si postJson falla', async () => {
    postJson.mockRejectedValueOnce(new Error('post fail'));
    const { result } = renderHook(() => useDashboardData());

    await waitFor(() => {
      expect(result.current.resumenMensual.length).toBe(1);
    });

    act(() => {
      result.current.handleGastoFijoToggle(
        {
          Descripción: 'Test',
          Valor: 100,
          id: 1,
          categoria_id: 2,
        },
        'Enero'
      );
    });

    await waitFor(() => {
      expect(window.alert).toHaveBeenCalledWith('Error al registrar el movimiento');
    });
  });

  it('handleGastoFijoToggle alerta si ya estaba registrado', async () => {
    const { result } = renderHook(() => useDashboardData());

    await waitFor(() => {
      expect(result.current.resumenMensual.length).toBe(1);
    });

    act(() => {
      result.current.handleGastoFijoToggle(
        {
          Descripción: 'Test',
          Valor: 100,
          id: 1,
          categoria_id: 2,
          Enero: 123,
        },
        'Enero'
      );
    });

    expect(window.alert).toHaveBeenCalledWith('Ya fue registrado este gasto');
  });
});

function resultMesActual() {
  return new Intl.DateTimeFormat('es-CO', { month: 'long' })
    .format(new Date())
    .replace(/^./, (char) => char.toUpperCase());
}
