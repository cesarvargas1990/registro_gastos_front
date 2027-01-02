// Papel de cada categoría. Cada usuario tiene sus propios ids, por eso se usa el
// código; los ids solo respaldan respuestas antiguas sin "codigo_categoria".
const PAPEL_POR_ID = { 2: 'gasto', 4: 'retiro_ahorro', 12: 'viaje' };
const PAPELES_GASTO = ['gasto', 'viaje'];
const RETIRO = 'retiro_ahorro';

const papelDe = (mov) =>
  mov.codigo_categoria !== undefined
    ? mov.codigo_categoria
    : PAPEL_POR_ID[Number(mov.categoria_id)];

// Ordenados de menor a mayor: cada dia toma el primer nivel cuyo tope no supera.
export const NIVELES = [
  { id: 'sin-gasto', hasta: 0, label: 'Sin gasto', rango: '$0', color: 'bg-emerald-500' },
  { id: 'bajo', hasta: 50000, label: 'Bajo', rango: '$1 a $50.000', color: 'bg-blue-500' },
  {
    id: 'moderado',
    hasta: 100000,
    label: 'Moderado',
    rango: '$50.001 a $100.000',
    color: 'bg-yellow-400',
  },
  {
    id: 'alto',
    hasta: 1000000,
    label: 'Alto',
    rango: '$100.001 a $1.000.000',
    color: 'bg-orange-500',
  },
  {
    id: 'muy-alto',
    hasta: Infinity,
    label: 'Muy alto',
    rango: 'Más de $1.000.000',
    color: 'bg-red-600',
  },
];

export const nivelDeGasto = (total) => NIVELES.find((nivel) => total <= nivel.hasta);

const dos = (n) => String(n).padStart(2, '0');

export const rangoDelMes = (anio, mes) => ({
  fecha_inicio: `${anio}-${dos(mes)}-01`,
  fecha_fin: `${anio}-${dos(mes)}-${dos(new Date(anio, mes, 0).getDate())}`,
});

// "Gasto desde bolsillo" guarda dos movimientos iguales: el retiro y el gasto.
const claveMovimiento = (mov, dia) =>
  `${dia}|${Number(mov.valor)}|${(mov.descripcion || '').trim().toLowerCase()}`;

export const calcularGastoDiario = (movimientos, anio, mes) => {
  const dias = Array.from({ length: new Date(anio, mes, 0).getDate() }, (_, i) => ({
    dia: i + 1,
    total: 0,
    movimientos: [],
  }));

  const delMes = movimientos.flatMap((mov) => {
    const categoria = papelDe(mov);
    if (!PAPELES_GASTO.includes(categoria) && categoria !== RETIRO) {
      return [];
    }
    // La API envia fechas sin hora a medianoche GMT.
    const fecha = new Date(mov.fecha);
    if (fecha.getUTCFullYear() !== anio || fecha.getUTCMonth() + 1 !== mes) return [];
    return [{ mov, categoria, dia: fecha.getUTCDate() }];
  });

  const gastosPorEmparejar = new Map();
  delMes.forEach(({ mov, categoria, dia }) => {
    if (categoria === RETIRO) return;
    const clave = claveMovimiento(mov, dia);
    gastosPorEmparejar.set(clave, (gastosPorEmparejar.get(clave) || 0) + 1);
  });

  delMes.forEach(({ mov, categoria, dia }) => {
    let yaContado = false;
    if (categoria === RETIRO) {
      const clave = claveMovimiento(mov, dia);
      const pendientes = gastosPorEmparejar.get(clave) || 0;
      if (pendientes > 0) {
        yaContado = true;
        gastosPorEmparejar.set(clave, pendientes - 1);
      }
    }
    const destino = dias[dia - 1];
    destino.movimientos.push({ ...mov, yaContado });
    if (!yaContado) destino.total += Number(mov.valor) || 0;
  });

  return dias;
};
