import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import axios from 'axios';
import GastoDiario from '../src/components/flujoCaja/GastoDiario.jsx';
import { calcularGastoDiario, nivelDeGasto, rangoDelMes } from '../src/utils/gastoDiario.js';

jest.mock('axios', () => ({
  get: jest.fn(),
  defaults: {},
  interceptors: { request: { use: jest.fn() } },
}));

const mov = (id, dia, valor, categoria_id, descripcion = `mov ${id}`) => ({
  id,
  descripcion,
  valor: String(valor),
  categoria_id,
  nombre_categoria: `cat ${categoria_id}`,
  fecha: new Date(Date.UTC(2026, 11, dia)).toUTCString(),
});

describe('gastoDiario (calculo)', () => {
  it('asigna el nivel en los limites de cada rango', () => {
    const ids = [0, 1, 50000, 50001, 100000, 100001, 1000000, 1000001].map(
      (v) => nivelDeGasto(v).id
    );
    expect(ids).toEqual([
      'sin-gasto',
      'bajo',
      'bajo',
      'moderado',
      'moderado',
      'alto',
      'alto',
      'muy-alto',
    ]);
  });

  it('arma el rango del mes completo', () => {
    expect(rangoDelMes(2026, 12)).toEqual({
      fecha_inicio: '2026-12-01',
      fecha_fin: '2026-12-31',
    });
    expect(rangoDelMes(2028, 2).fecha_fin).toBe('2028-02-29');
  });

  it('suma gasto, retiro y viaje, e ignora otras categorias y otros meses', () => {
    const dias = calcularGastoDiario(
      [
        mov(1, 3, 10000, 2),
        mov(2, 3, 20000, 4),
        mov(3, 3, 30000, 12),
        mov(4, 3, 999999, 1),
        mov(5, 3, 999999, 9),
        { ...mov(6, 3, 999999, 2), fecha: '2026-11-03' },
      ],
      2026,
      12
    );
    expect(dias).toHaveLength(31);
    expect(dias[2].total).toBe(60000);
    expect(dias[3].total).toBe(0);
  });

  it('cuenta una sola vez cada pareja retiro + gasto', () => {
    const dias = calcularGastoDiario(
      [
        mov(1, 5, 80000, 4, 'Mercado'),
        mov(2, 5, 80000, 2, 'mercado '),
        // Segundo retiro igual sin su propio gasto: si cuenta.
        mov(3, 5, 80000, 4, 'Mercado'),
        // Mismo valor y descripcion en otro dia: no se empareja.
        mov(4, 6, 80000, 4, 'Mercado'),
      ],
      2026,
      12
    );
    expect(dias[4].total).toBe(160000);
    expect(dias[4].movimientos.map((m) => m.yaContado)).toEqual([true, false, false]);
    expect(dias[5].total).toBe(80000);
  });
});

describe('GastoDiario (vista)', () => {
  const hoy = new Date(2026, 11, 2, 12);
  beforeEach(() => axios.get.mockReset());

  it('pinta todo el mes, junta las paginas y muestra el detalle al tocar', async () => {
    axios.get.mockImplementation((url, { params }) =>
      Promise.resolve({
        data: {
          total_pages: 2,
          items: params.page === 1 ? [mov(1, 1, 70000, 2, 'Mercado')] : [mov(2, 1, 40000, 12)],
        },
      })
    );
    render(<GastoDiario fecha={hoy} />);

    const dia1 = await screen.findByLabelText(/^1 de Diciembre: /);
    expect(dia1.getAttribute('data-nivel')).toBe('alto');
    expect(screen.getAllByRole('button', { name: /^\d+ de Diciembre/ })).toHaveLength(31);
    expect(screen.getByLabelText(/^31 de Diciembre: /).getAttribute('data-nivel')).toBe(
      'sin-gasto'
    );
    expect(screen.getByLabelText(/^2 de Diciembre \(hoy\)/).getAttribute('aria-current')).toBe(
      'date'
    );
    expect(axios.get).toHaveBeenCalledTimes(2);
    expect(axios.get.mock.calls[0][1].params).toEqual({
      fecha_inicio: '2026-12-01',
      fecha_fin: '2026-12-31',
      page: 1,
      per_page: 100,
    });

    fireEvent.click(dia1);
    expect(screen.getByTestId('detalle-total').textContent).toMatch(/110\.000/);
    expect(screen.getByText('Mercado')).toBeTruthy();

    fireEvent.click(screen.getByLabelText(/^31 de Diciembre: /));
    expect(screen.getByText('Sin gastos este día.')).toBeTruthy();

    fireEvent.click(screen.getByLabelText(/^31 de Diciembre: /));
    expect(screen.queryByTestId('detalle-dia')).toBeNull();
  });

  it('navega entre meses y vuelve al mes actual', async () => {
    axios.get.mockImplementation((url, { params }) =>
      Promise.resolve({
        data: {
          total_pages: 1,
          items:
            params.fecha_inicio === '2026-11-01'
              ? [{ ...mov(1, 5, 120000, 2), fecha: '2026-11-05' }]
              : [],
        },
      })
    );
    render(<GastoDiario fecha={hoy} />);
    await screen.findByLabelText(/^1 de Diciembre/);
    expect(screen.getByLabelText('Mes siguiente').disabled).toBe(true);
    expect(screen.queryByText('Mes actual')).toBeNull();

    fireEvent.click(screen.getByLabelText('Mes anterior'));
    const dia5 = await screen.findByLabelText(/^5 de Noviembre: /);
    expect(dia5.getAttribute('data-nivel')).toBe('alto');
    expect(screen.getAllByRole('button', { name: /de Noviembre/ })).toHaveLength(30);
    expect(screen.queryByLabelText(/\(hoy\)/)).toBeNull();
    expect(axios.get.mock.calls.at(-1)[1].params.fecha_fin).toBe('2026-11-30');
    expect(screen.getByLabelText('Mes siguiente').disabled).toBe(false);

    fireEvent.click(screen.getByText('Mes actual'));
    await screen.findByLabelText(/^2 de Diciembre \(hoy\)/);
    expect(screen.getByLabelText('Mes siguiente').disabled).toBe(true);
  });

  it('cruza el limite de anio hacia atras', async () => {
    axios.get.mockResolvedValue({ data: { total_pages: 1, items: [] } });
    render(<GastoDiario fecha={new Date(2027, 0, 10)} />);
    await screen.findByLabelText(/^1 de Enero/);
    fireEvent.click(screen.getByLabelText('Mes anterior'));
    await screen.findByLabelText(/^31 de Diciembre: /);
    expect(screen.getByText(/Diciembre 2026/)).toBeTruthy();
  });

  it('acepta la API sin paginacion y descarta otros meses', async () => {
    axios.get.mockResolvedValue({
      data: [mov(1, 1, 70000, 2), { ...mov(2, 1, 999999, 2), fecha: '2026-11-01' }],
    });
    render(<GastoDiario fecha={hoy} />);

    const dia1 = await screen.findByLabelText(/^1 de Diciembre: /);
    expect(dia1.getAttribute('data-nivel')).toBe('moderado');
    expect(axios.get).toHaveBeenCalledTimes(1);
  });

  it('no pinta dias en verde ante una respuesta desconocida', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    axios.get.mockResolvedValue({ data: '<html></html>' });
    render(<GastoDiario fecha={hoy} />);

    await screen.findByText('Error al cargar el gasto diario.');
    expect(screen.queryAllByRole('button', { name: /^\d+ de / })).toHaveLength(0);
    console.error.mockRestore();
  });

  it('no pinta dias en verde si falla la carga', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    axios.get.mockRejectedValue(new Error('sin red'));
    render(<GastoDiario fecha={hoy} />);

    await screen.findByText('Error al cargar el gasto diario.');
    expect(screen.queryAllByRole('button', { name: /^\d+ de / })).toHaveLength(0);
    console.error.mockRestore();
  });
});
