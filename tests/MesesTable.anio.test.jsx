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
  });

  it('cambia de año sin ofrecer clonar ni crear meses', async () => {
    render(<MesesTable />);

    fireEvent.change(screen.getByLabelText('Año'), { target: { value: String(siguiente) } });
    await waitFor(() =>
      expect(axios.get).toHaveBeenCalledWith(expect.stringContaining(`/meses?anio=${siguiente}`))
    );

    expect(screen.getByText(`Meses del Año ${siguiente}`)).toBeInTheDocument();
    expect(screen.queryByText(/clonar|nuevo mes|agregar mes/i)).not.toBeInTheDocument();
  });
});
