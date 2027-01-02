import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ChartsSection from '../src/components/dashboard/ChartsSection.jsx';
import { getJson } from '../src/utils/api.js';

jest.mock('../src/utils/api.js', () => ({ getJson: jest.fn() }));
jest.mock('react-chartjs-2', () => ({
  Bar: () => null,
  Line: ({ data }) => <div data-testid="meses">{data.labels.join(',')}</div>,
}));

describe('ChartsSection selector de año', () => {
  const actual = new Date().getFullYear();

  it('muestra el año actual y consulta el que se escoja', async () => {
    getJson.mockImplementation((url) =>
      Promise.resolve(
        url === '/anios-movimientos' ? [{ anio: actual - 1 }] : [{ mes: 'Diciembre' }]
      )
    );
    render(<ChartsSection resumenMensual={[]} resumenGastos={[{ mes: 'Enero' }]} />);
    const selector = screen.getByLabelText('Año de ahorros y estimaciones');

    expect(selector.value).toBe(String(actual));
    expect(screen.getByTestId('meses').textContent).toBe('Enero');
    await screen.findByRole('option', { name: String(actual - 1) });

    fireEvent.change(selector, { target: { value: String(actual - 1) } });
    await waitFor(() => expect(screen.getByTestId('meses').textContent).toBe('Diciembre'));
    expect(getJson).toHaveBeenCalledWith('/resumen-gastos', { params: { anio: actual - 1 } });

    fireEvent.change(selector, { target: { value: String(actual) } });
    expect(screen.getByTestId('meses').textContent).toBe('Enero');
  });
});
