import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import axios from 'axios';
import TablaReportes from '../src/TablaReportes.jsx';

jest.mock('axios', () => ({
  get: jest.fn(),
  delete: jest.fn(),
  defaults: {},
  interceptors: {
    request: {
      use: jest.fn(),
    },
  },
}));

jest.mock('../src/FiltroCategorias.jsx', () => ({
  __esModule: true,
  default: ({ onChange }) => (
    <select data-testid="mock-filtro" onChange={(e) => onChange(e.target.value)}>
      <option value="">Todas</option>
      <option value="1">Ingreso</option>
      <option value="2">Gasto</option>
    </select>
  ),
}));

jest.mock('../src/GastosForm.jsx', () => ({
  __esModule: true,
  default: ({ onClose, onSuccess }) => (
    <div data-testid="mock-gastosform">
      <button onClick={onClose}>Cerrar</button>
      <button onClick={onSuccess}>GuardarEdicion</button>
    </div>
  ),
}));

// El reporte filtra por defecto el mes actual: las fechas de prueba deben caer en el.
const delMes = (dia) => {
  const hoy = new Date();
  const mes = String(hoy.getMonth() + 1).padStart(2, '0');
  return `${hoy.getFullYear()}-${mes}-${String(dia).padStart(2, '0')}`;
};

const getData = () => [
  {
    id: 1,
    descripcion: 'Ingreso A',
    valor: 500,
    fecha: delMes(1),
    nombre_categoria: 'Ingreso',
    nombre_tipo_movimiento: 'Ingresos',
    categoria_id: 1,
    tipo_movimiento_id: 10,
    fecha_final_pago: '2026-01-05',
  },
  {
    id: 2,
    descripcion: 'Gasto B',
    valor: 500,
    fecha: delMes(15),
    nombre_categoria: 'Gasto',
    nombre_tipo_movimiento: 'Alimentación',
    categoria_id: 2,
    tipo_movimiento_id: 20,
    fecha_final_pago: null,
  },
];

const getPaginatedData = () =>
  Array.from({ length: 25 }, (_, index) => ({
    id: index + 1,
    descripcion: `Movimiento ${index + 1}`,
    valor: index + 100,
    fecha: delMes(1),
    nombre_categoria: 'Ingreso',
    nombre_tipo_movimiento: 'Ingresos',
    categoria_id: 1,
    tipo_movimiento_id: 10,
    fecha_final_pago: null,
  }));

describe('TablaReportes more coverage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    axios.get.mockResolvedValue({ data: getData() });
    axios.delete.mockResolvedValue({});
  });

  it('maneja error en carga de movimientos', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    axios.get.mockRejectedValueOnce(new Error('load fail'));

    render(<TablaReportes />);

    await waitFor(() => {
      expect(errorSpy).toHaveBeenCalledWith('Error cargando movimientos:', expect.any(Error));
    });
    errorSpy.mockRestore();
  });

  it('aplica filtros de fecha, limpia filtros y alterna orden en misma columna', async () => {
    render(<TablaReportes />);
    expect(await screen.findByText('Ingreso A')).toBeInTheDocument();
    expect(screen.getByText('Gasto B')).toBeInTheDocument();
    expect(screen.getByText('Tipo Movimiento')).toBeInTheDocument();
    expect(screen.getAllByText('Alimentación').length).toBeGreaterThan(0);

    const dateInputs = document.querySelectorAll('input[type="date"]');
    fireEvent.change(dateInputs[0], { target: { value: delMes(10) } });
    fireEvent.change(dateInputs[1], { target: { value: delMes(28) } });

    await waitFor(() => {
      expect(screen.queryByText('Ingreso A')).not.toBeInTheDocument();
      expect(screen.getByText('Gasto B')).toBeInTheDocument();
    });

    const idHeader = screen.getByText(/id/i);
    fireEvent.click(idHeader);
    expect(screen.getByText(/id ↑/i)).toBeInTheDocument();
    fireEvent.click(idHeader);
    expect(screen.getByText(/id ↓/i)).toBeInTheDocument();

    fireEvent.click(screen.getByText('Limpiar filtros'));
    await waitFor(() => {
      expect(screen.getByText('Ingreso A')).toBeInTheDocument();
      expect(screen.getByText('Gasto B')).toBeInTheDocument();
    });
  });

  it('filtra por tipo de movimiento', async () => {
    render(<TablaReportes />);

    expect(await screen.findByText('Ingreso A')).toBeInTheDocument();
    expect(screen.getByText('Gasto B')).toBeInTheDocument();

    fireEvent.change(screen.getByDisplayValue('Selecciona un tipo de movimiento'), {
      target: { value: '20' },
    });

    await waitFor(() => {
      expect(screen.queryByText('Ingreso A')).not.toBeInTheDocument();
      expect(screen.getByText('Gasto B')).toBeInTheDocument();
    });
  });

  it('permite cancelar modal de eliminar y maneja error al eliminar', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    axios.delete.mockRejectedValueOnce(new Error('delete fail'));

    render(<TablaReportes />);
    const deleteBtns = await screen.findAllByTitle('Eliminar');

    fireEvent.click(deleteBtns[0]);
    expect(await screen.findByText('¿Eliminar este gasto?')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Cancelar'));
    expect(screen.queryByText('¿Eliminar este gasto?')).not.toBeInTheDocument();

    fireEvent.click(deleteBtns[0]);
    const confirmBtn = await screen.findByText('Eliminar');
    await act(async () => {
      fireEvent.click(confirmBtn);
    });

    await waitFor(() => {
      expect(errorSpy).toHaveBeenCalledWith('Error al eliminar:', expect.any(Error));
    });
    errorSpy.mockRestore();
  });

  it('no elimina cuando el id del movimiento no es válido', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    axios.get.mockResolvedValueOnce({
      data: [
        {
          ...getData()[0],
          id: '../1',
        },
      ],
    });

    render(<TablaReportes />);
    const deleteBtn = await screen.findByTitle('Eliminar');

    fireEvent.click(deleteBtn);
    const confirmBtn = await screen.findByText('Eliminar');
    await act(async () => {
      fireEvent.click(confirmBtn);
    });

    expect(axios.delete).not.toHaveBeenCalled();
    expect(errorSpy).toHaveBeenCalledWith('Id de movimiento inválido');
    errorSpy.mockRestore();
  });

  it('ejecuta onSuccess del modal de edición y recarga movimientos', async () => {
    render(<TablaReportes />);
    const editBtns = await screen.findAllByTitle('Editar');
    fireEvent.click(editBtns[0]);

    expect(await screen.findByTestId('mock-gastosform')).toBeInTheDocument();
    fireEvent.click(screen.getByText('GuardarEdicion'));

    await waitFor(() => {
      expect(screen.queryByTestId('mock-gastosform')).not.toBeInTheDocument();
    });
    const movimientosCalls = axios.get.mock.calls.filter(([url]) => url.includes('/movimientos'));
    const tiposMovimientoCalls = axios.get.mock.calls.filter(([url]) =>
      url.includes('/tipos-movimiento')
    );

    expect(movimientosCalls).toHaveLength(2);
    expect(tiposMovimientoCalls).toHaveLength(1);
  });

  it('permite cambiar de página cuando hay más resultados que el límite', async () => {
    axios.get.mockResolvedValueOnce({ data: getPaginatedData() });

    render(<TablaReportes />);

    expect(await screen.findByText('Movimiento 1')).toBeInTheDocument();
    expect(screen.getByText('Movimiento 20')).toBeInTheDocument();
    expect(screen.queryByText('Movimiento 21')).not.toBeInTheDocument();

    fireEvent.click(screen.getAllByText('2').find((element) => element.tagName === 'BUTTON'));

    expect(await screen.findByText('Movimiento 21')).toBeInTheDocument();
    expect(screen.queryByText('Movimiento 1')).not.toBeInTheDocument();
  });

  it('mantiene el orden cuando el campo ordenado tiene valores iguales', async () => {
    render(<TablaReportes />);

    expect(await screen.findByText('Ingreso A')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Valor'));

    const filas = screen.getAllByRole('row');
    expect(filas[1]).toHaveTextContent('Ingreso A');
    expect(filas[2]).toHaveTextContent('Gasto B');
  });

  it('ordena valor numericamente aunque llegue como texto', async () => {
    axios.get.mockResolvedValueOnce({
      data: [
        {
          id: 1,
          descripcion: 'Pagos varios',
          valor: '112000.00',
          fecha: delMes(16),
          nombre_categoria: 'Gasto',
          categoria_id: 2,
          fecha_final_pago: null,
        },
        {
          id: 2,
          descripcion: 'pago carro',
          valor: '12144.00',
          fecha: delMes(8),
          nombre_categoria: 'Gasto',
          categoria_id: 2,
          fecha_final_pago: null,
        },
        {
          id: 3,
          descripcion: 'Pagos',
          valor: '141010.00',
          fecha: delMes(18),
          nombre_categoria: 'Gasto',
          categoria_id: 2,
          fecha_final_pago: null,
        },
      ],
    });

    render(<TablaReportes />);

    expect(await screen.findByText('Pagos varios')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Valor'));

    let filas = screen.getAllByRole('row');
    expect(filas[1]).toHaveTextContent('pago carro');
    expect(filas[2]).toHaveTextContent('Pagos varios');
    expect(filas[3]).toHaveTextContent('Pagos');

    fireEvent.click(screen.getByText(/Valor ↑/));

    filas = screen.getAllByRole('row');
    expect(filas[1]).toHaveTextContent('Pagos');
    expect(filas[2]).toHaveTextContent('Pagos varios');
    expect(filas[3]).toHaveTextContent('pago carro');
  });
});
