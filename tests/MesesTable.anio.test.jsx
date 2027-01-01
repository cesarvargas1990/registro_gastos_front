import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import MesesTable from '../src/MesesTable.jsx';

jest.mock('axios', () => ({
  get: jest.fn(),
  post: jest.fn(),
  put: jest.fn(),
  defaults: {},
  interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } },
}));

const siguiente = new Date().getFullYear() + 1;

describe('MesesTable por año', () => {
  beforeEach(() => {
    axios.get.mockImplementation(() => Promise.resolve({ data: [] }));
    axios.post.mockImplementation(() => Promise.resolve({ data: { meses: 12, gastos_fijos: 3 } }));
  });

  it('cambia de año, clona y agrega un mes', async () => {
    render(<MesesTable />);

    fireEvent.change(screen.getByLabelText('Año'), { target: { value: String(siguiente) } });
    await waitFor(() =>
      expect(axios.get).toHaveBeenCalledWith(expect.stringContaining(`/meses?anio=${siguiente}`))
    );

    fireEvent.click(screen.getByText(`Clonar ${siguiente - 1} en ${siguiente}`));
    expect(await screen.findByText('Clonados 12 meses y 3 gastos fijos.')).toBeInTheDocument();
    expect(axios.post).toHaveBeenCalledWith(expect.stringContaining('/meses/clonar'), {
      anio_origen: siguiente - 1,
      anio_destino: siguiente,
    });

    fireEvent.click(screen.getByText('Nuevo mes'));
    fireEvent.change(screen.getByLabelText('Mes nuevo'), { target: { value: '3' } });
    fireEvent.change(screen.getByLabelText('Meta Ahorro nuevo'), { target: { value: '500' } });
    fireEvent.click(screen.getByText('Agregar mes'));
    expect(await screen.findByText('Mes agregado.')).toBeInTheDocument();
    expect(axios.post).toHaveBeenLastCalledWith(expect.stringContaining('/meses'), {
      anio: siguiente,
      numero_mes: 3,
      nombre: 'Marzo',
      meta_ahorro: 500,
      ingreso_neto: 0,
      estimado_gastos_fijos: 0,
    });
  });

  it('muestra el error del servidor al agregar', async () => {
    axios.post.mockImplementation(() =>
      Promise.reject({ response: { data: { error: 'Ese mes ya existe en el año' } } })
    );
    render(<MesesTable />);
    fireEvent.click(screen.getByText('Nuevo mes'));
    fireEvent.click(screen.getByText('Agregar mes'));
    expect(await screen.findByText('Ese mes ya existe en el año')).toBeInTheDocument();
  });
});
