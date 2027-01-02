import { useCallback, useEffect, useMemo, useState } from 'react';
import { getJson, postJson } from '../utils/api.js';
import { aplicarSaldoAcumuladoTrasMeta, hasFiniteNumber } from '../utils/format.js';
import { MESES } from '../utils/meses.js';

const baseResumenCategoriasOrder = [
  'Ingreso',
  'Ingreso Bolsillo Objetivo25y26',
  'Retiro Bolsillo Objetivo25y26',
  'Gasto fijo',
  'Gasto',
  'Gastos viaje 2026',
  // Nombres de las categorías de los usuarios nuevos.
  'Guardar en ahorro',
  'Sacar del ahorro',
  'Gastos de viaje',
  'total_mes',
];

const calculatedResumenCategoriasOrder = [
  'Meta Ahorro',
  'Ingreso Neto Est',
  'Ingreso Real',
  'Diff Ingreso',
  'Meta Ahorro Est',
  'Ahorro Real',
  'Diff Ahorro',
  'Gastos Fijos Est',
  'Gastos Fijos Real',
  'Diff Gastos Fijos',
  'Gastos Adicionales',
  'Disponible Estimado',
  'Disponible Real',
];

const orderResumenCategoriasColumns = (columnas) => {
  const columnasSinMes = columnas.filter((col) => col !== 'Mes');
  const usedColumns = new Set();
  const takeKnownColumns = (orderedColumns) =>
    orderedColumns.filter((col) => {
      const exists = columnasSinMes.includes(col);
      if (exists) usedColumns.add(col);
      return exists;
    });

  const baseColumns = takeKnownColumns(baseResumenCategoriasOrder);
  const calculatedColumns = takeKnownColumns(calculatedResumenCategoriasOrder);
  const extraColumns = columnasSinMes.filter((col) => !usedColumns.has(col));

  return ['Mes', ...baseColumns, ...extraColumns, ...calculatedColumns];
};

const ordenarResumenCategorias = (data) => {
  if (!data.length) {
    return { datosOrdenados: [], columnasFinal: [] };
  }

  const datosOrdenados = [...data].sort((a, b) => MESES.indexOf(a.Mes) - MESES.indexOf(b.Mes));
  const columnasDinamicas = Object.keys(data[0]);
  const columnasFinal = orderResumenCategoriasColumns(columnasDinamicas);

  return { datosOrdenados, columnasFinal };
};

const toFiniteNumber = (value, fallback = 0) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
};

export default function useDashboardData() {
  const [resumenMensual, setResumenMensual] = useState([]);
  const [resumenGastos, setResumenGastos] = useState([]);
  const [resumenTabla, setResumenTabla] = useState([]);
  const [indicadores, setIndicadores] = useState([]);
  const [resumenRealVsEstimado, setResumenRealVsEstimado] = useState([]);
  const [totalesCategoria, setTotalesCategoria] = useState([]);
  const [datos, setDatos] = useState([]);
  const [columnas, setColumnas] = useState([]);

  const handleResumenCategoriasData = useCallback((data) => {
    const { datosOrdenados, columnasFinal } = ordenarResumenCategorias(data);
    if (datosOrdenados.length) {
      setDatos(datosOrdenados);
      setColumnas(columnasFinal);
    }
  }, []);

  const fetchDashboardData = useCallback(() => {
    getJson('/resumen-mensual').then(setResumenMensual);
    getJson('/resumen-gastos').then(setResumenGastos);
    getJson('/resumen-gastos-mensual').then(setResumenTabla);
    getJson('/dashboard-dinamico').then(setIndicadores);
    getJson('/resumen_estimado_vs_real').then(setResumenRealVsEstimado);

    getJson('/totales-por-categoria')
      .then(setTotalesCategoria)
      .catch((err) => {
        console.error('Error al obtener totales por categoría', err);
      });

    getJson('/resumen-categorias-mensual')
      .then(handleResumenCategoriasData)
      .catch((err) => console.error('Error al cargar datos:', err));
  }, [handleResumenCategoriasData]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const resumenRealVsEstimadoAjustado = useMemo(() => {
    return aplicarSaldoAcumuladoTrasMeta(resumenRealVsEstimado);
  }, [resumenRealVsEstimado]);

  const saldoTrasMetaActual = useMemo(() => {
    const mesActual = MESES[new Date().getMonth()];
    const filaMesActual = resumenRealVsEstimadoAjustado.find((r) => r.mes === mesActual);
    return filaMesActual && hasFiniteNumber(filaMesActual.disp_desp_cump_meta)
      ? filaMesActual.disp_desp_cump_meta
      : null;
  }, [resumenRealVsEstimadoAjustado]);

  const indicadoresDerivados = useMemo(() => {
    return indicadores.length
      ? (() => {
          const actualMenosAhorroReal =
            toFiniteNumber(indicadores[0].actual_en_cuenta_ahorros) -
            toFiniteNumber(indicadores[0].ahorro_real);

          return [
            {
              actual_menos_ahorro_real: actualMenosAhorroReal,
              ...indicadores[0],
              disp_desp_cump_meta_actual: saldoTrasMetaActual,
            },
          ];
        })()
      : [];
  }, [indicadores, saldoTrasMetaActual]);

  const handleGastoFijoToggle = useCallback(
    (item, mes) => {
      if (!item[mes]) {
        const data = {
          descripcion: item.Descripción,
          valor: item.Valor,
          gasto_fijo_id: item.id,
          fecha: `${new Date().getFullYear()}-${MESES.indexOf(mes) + 1}-01`,
          categoria_id: item.categoria_id,
        };

        postJson('/movimientos', data)
          .then(() => {
            fetchDashboardData();
          })
          .catch(() => {
            alert('Error al registrar el movimiento');
          });
      } else {
        alert('Ya fue registrado este gasto');
      }
    },
    [fetchDashboardData]
  );

  return {
    MESES,
    resumenMensual,
    resumenGastos,
    resumenTabla,
    indicadoresDerivados,
    resumenRealVsEstimado: resumenRealVsEstimadoAjustado,
    totalesCategoria,
    datos,
    columnas,
    fetchDashboardData,
    handleGastoFijoToggle,
  };
}
