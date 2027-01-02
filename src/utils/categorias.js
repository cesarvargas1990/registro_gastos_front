// Papel de cada categoría en los reportes. La API lo envía en "codigo".
export const TIPOS_CATEGORIA = [
  { codigo: 'ingreso', label: 'Es un ingreso', ayuda: 'Dinero que recibes: sueldo, ventas.' },
  { codigo: 'gasto', label: 'Es un gasto', ayuda: 'Compras y pagos del día a día.' },
  {
    codigo: 'ahorro',
    label: 'Es guardar en ahorro',
    ayuda: 'Dinero que apartas para tu meta de ahorro.',
  },
  {
    codigo: 'retiro_ahorro',
    label: 'Es sacar del ahorro',
    ayuda: 'Dinero que retiras de lo que tenías guardado.',
  },
];

const AYUDA_EXTRA = { viaje: 'Gastos de un viaje, para verlos aparte.' };

export const ayudaCategoria = (codigo) =>
  TIPOS_CATEGORIA.find((tipo) => tipo.codigo === codigo)?.ayuda || AYUDA_EXTRA[codigo] || '';
