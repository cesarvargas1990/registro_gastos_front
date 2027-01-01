import React from 'react';
import { render, screen, within } from '@testing-library/react';
import EstimadoVsRealSection from '../src/components/dashboard/EstimadoVsRealSection.jsx';
import { formatCurrency } from '../src/utils/format.js';

const meses = [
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

describe('EstimadoVsRealSection', () => {
  it('renderiza filas, resalta el mes actual y marca en verde solo el ultimo disponible positivo', () => {
    const mesActualIndex = new Date().getMonth();
    const mesActual = meses[mesActualIndex];
    const mesSinDatos = meses[(mesActualIndex + 1) % meses.length];
    const mesUltimoDisponiblePositivo = meses[(mesActualIndex + 2) % meses.length];
    const resumenRealVsEstimado = [
      {
        mes: mesActual,
        ingreso_neto_est: 1000,
        ingreso_real: 900,
        dif_ingreso: -100,
        meta_ahorro_est: 300,
        ahorro_real: 200,
        dif_ahorro: -100,
        gastos_fijos_est: 600,
        gastos_fijos_real: 650,
        dif_gastos_fijo: 50,
        gastos_adicionales: 120,
        ingresos_extra: 0,
        disponible_estimado: 80,
        disponible_cuenta: 40,
        disp_desp_cump_meta: 111,
      },
      {
        mes: mesSinDatos,
        ingreso_neto_est: 0,
        ingreso_real: undefined,
        dif_ingreso: 0,
        meta_ahorro_est: 0,
        ahorro_real: 0,
        dif_ahorro: 0,
        gastos_fijos_est: 0,
        gastos_fijos_real: 0,
        dif_gastos_fijo: 0,
        gastos_adicionales: 0,
        ingresos_extra: 0,
        disponible_estimado: 0,
        disponible_cuenta: 0,
        disp_desp_cump_meta: -22,
      },
      {
        mes: mesUltimoDisponiblePositivo,
        ingreso_neto_est: 5000,
        ingreso_real: 5100,
        dif_ingreso: 100,
        meta_ahorro_est: 1000,
        ahorro_real: 1100,
        dif_ahorro: 100,
        gastos_fijos_est: 2500,
        gastos_fijos_real: 2400,
        dif_gastos_fijo: -100,
        gastos_adicionales: 500,
        ingresos_extra: 200,
        disponible_estimado: 1200,
        disponible_cuenta: 1400,
        disp_desp_cump_meta: 333,
      },
    ];

    render(<EstimadoVsRealSection resumenRealVsEstimado={resumenRealVsEstimado} meses={meses} />);

    expect(screen.getByText(/estimado vs real/i)).toBeInTheDocument();

    const filaMesActual = screen
      .getAllByText(mesActual)
      .map((cell) => cell.closest('tr'))
      .find((row) => row?.classList.contains('bg-gray-700/60'));
    expect(filaMesActual).toHaveClass('bg-gray-700/60');

    const filaMesActualCeldas = within(filaMesActual).getAllByRole('cell');
    expect(filaMesActualCeldas[12].textContent).toBe(formatCurrency(-120));
    expect(filaMesActualCeldas[13]).not.toHaveClass('text-green-400');
    expect(filaMesActualCeldas[5].textContent).toBe(formatCurrency(200));
    expect(filaMesActualCeldas[6].textContent).toBe(formatCurrency(-100));

    const filaUltimoDisponiblePositivo = screen
      .getByText(mesUltimoDisponiblePositivo)
      .closest('tr');
    const filaUltimoDisponiblePositivoCeldas = within(filaUltimoDisponiblePositivo).getAllByRole(
      'cell'
    );
    expect(filaUltimoDisponiblePositivoCeldas[12].textContent).toBe(formatCurrency(1100));
    expect(filaUltimoDisponiblePositivoCeldas[13]).toHaveClass('text-green-400');

    const filaSinDatos = screen.getByText(mesSinDatos).closest('tr');
    const filaSinDatosCeldas = within(filaSinDatos).getAllByRole('cell');
    expect(filaSinDatosCeldas[2].textContent).toBe(formatCurrency(0));
    expect(filaSinDatosCeldas[5].textContent).toBe('-');
    expect(filaSinDatosCeldas[6].textContent).toBe('-');
    expect(filaSinDatosCeldas[12].textContent).toBe(formatCurrency(0));
  });

  it('calcula y muestra los totales en el pie de tabla', () => {
    // Un mes sin fila, para que las columnas "solo mes actual" sumen 0.
    const getMonth = jest.spyOn(Date.prototype, 'getMonth').mockReturnValue(11);
    const resumenRealVsEstimado = [
      {
        mes: 'Enero',
        ingreso_neto_est: 1000,
        ingreso_real: 2000,
        dif_ingreso: 1000,
        meta_ahorro_est: 100,
        ahorro_real: 120,
        dif_ahorro: 20,
        gastos_fijos_est: 700,
        gastos_fijos_real: 680,
        dif_gastos_fijo: -20,
        gastos_adicionales: 80,
        ingresos_extra: 30,
        disponible_estimado: 250,
        disponible_cuenta: 260,
        disp_desp_cump_meta: 0,
      },
      {
        mes: 'Febrero',
        ingreso_neto_est: 3000,
        ingreso_real: 2500,
        dif_ingreso: -500,
        meta_ahorro_est: 200,
        ahorro_real: 150,
        dif_ahorro: -50,
        gastos_fijos_est: 900,
        gastos_fijos_real: 1000,
        dif_gastos_fijo: 100,
        gastos_adicionales: 120,
        ingresos_extra: 60,
        disponible_estimado: 400,
        disponible_cuenta: 350,
        disp_desp_cump_meta: -10,
      },
    ];

    render(<EstimadoVsRealSection resumenRealVsEstimado={resumenRealVsEstimado} meses={meses} />);

    const filaTotales = screen.getByText('Totales').closest('tr');
    const celdasTotales = within(filaTotales).getAllByRole('cell');

    expect(celdasTotales[1].textContent).toBe(formatCurrency(4000));
    expect(celdasTotales[2].textContent).toBe(formatCurrency(4500));
    expect(celdasTotales[5].textContent).toBe(formatCurrency(0));
    expect(celdasTotales[6].textContent).toBe(formatCurrency(0));
    expect(celdasTotales[11].textContent).toBe(formatCurrency(650));
    expect(celdasTotales[12].textContent).toBe(formatCurrency(2400));
    getMonth.mockRestore();
  });

  it('no resalta en verde cuando ningun disp_desp_cump_meta es positivo', () => {
    const resumenRealVsEstimado = [
      {
        mes: 'Enero',
        ingreso_neto_est: 1000,
        ingreso_real: 900,
        dif_ingreso: -100,
        meta_ahorro_est: 300,
        ahorro_real: 200,
        dif_ahorro: -100,
        gastos_fijos_est: 600,
        gastos_fijos_real: 650,
        dif_gastos_fijo: 50,
        gastos_adicionales: 120,
        ingresos_extra: 0,
        disponible_estimado: 80,
        disponible_cuenta: 40,
        disp_desp_cump_meta: 0,
      },
      {
        mes: 'Febrero',
        ingreso_neto_est: 1000,
        ingreso_real: 900,
        dif_ingreso: -100,
        meta_ahorro_est: 300,
        ahorro_real: 200,
        dif_ahorro: -100,
        gastos_fijos_est: 600,
        gastos_fijos_real: 650,
        dif_gastos_fijo: 50,
        gastos_adicionales: 120,
        ingresos_extra: 0,
        disponible_estimado: 80,
        disponible_cuenta: 40,
        disp_desp_cump_meta: -10,
      },
    ];

    render(<EstimadoVsRealSection resumenRealVsEstimado={resumenRealVsEstimado} meses={meses} />);

    const filas = screen.getAllByRole('row').slice(1, 3);
    filas.forEach((fila) => {
      const celdas = within(fila).getAllByRole('cell');
      expect(celdas[13]).not.toHaveClass('text-green-400');
    });
  });
});
