import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import NuevaCategoria from '../src/components/NuevaCategoria.jsx';

jest.mock('axios', () => ({
  get: jest.fn(),
  post: jest.fn(),
  defaults: {},
  interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } },
}));

const escribir = (valor) =>
  fireEvent.change(screen.getByLabelText('Nombre de la categoría'), { target: { value: valor } });

describe('NuevaCategoria', () => {
  it('sin categorías ofrece crear la primera y la usa', async () => {
    axios.post.mockResolvedValue({ data: { categoria_id: 7 } });
    const onCreada = jest.fn();
    render(<NuevaCategoria sinCategorias onCreada={onCreada} />);

    expect(screen.getByText(/Aún no tienes categorías/)).toBeInTheDocument();
    fireEvent.click(screen.getByText('Crear y usar'));
    expect(screen.getByText('Escribe el nombre de la categoría.')).toBeInTheDocument();

    escribir(' Mercado ');
    fireEvent.change(screen.getByLabelText('Cómo se suma'), { target: { value: 'ingreso' } });
    fireEvent.keyDown(screen.getByLabelText('Nombre de la categoría'), { key: 'Enter' });

    await waitFor(() => expect(onCreada).toHaveBeenCalledWith(7));
    expect(axios.post).toHaveBeenCalledWith(expect.stringContaining('/categorias'), {
      nombre: 'Mercado',
      tipo: 'ingreso',
    });
  });

  it('muestra el error del servidor', async () => {
    axios.post.mockRejectedValue({ response: { data: { error: 'Ya existe' } } });
    render(<NuevaCategoria onCreada={jest.fn()} />);

    fireEvent.click(screen.getByText('+ Crear categoría'));
    escribir('Gasto');
    fireEvent.click(screen.getByText('Crear y usar'));

    expect(await screen.findByText('Ya existe')).toBeInTheDocument();
  });
});
