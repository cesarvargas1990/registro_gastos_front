import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { API_BASE } from '../../utils/api';
import { formateaMoneda } from '../../utils/format';
import { MESES } from '../../utils/meses';
import { NIVELES, calcularGastoDiario, nivelDeGasto, rangoDelMes } from '../../utils/gastoDiario';

const cargarMovimientos = async (rango) => {
  const items = [];
  let page = 1;
  let totalPages = 1;
  do {
    const response = await axios.get(`${API_BASE}/movimientos`, {
      params: { ...rango, page, per_page: 100 },
    });
    // La API sin paginacion ignora los filtros y devuelve la lista completa.
    if (Array.isArray(response.data)) return response.data;
    // Una respuesta desconocida no debe pintar el mes en verde.
    if (!Array.isArray(response.data?.items)) throw new Error('Respuesta de movimientos inválida');
    items.push(...response.data.items);
    totalPages = response.data?.total_pages || 0;
    page += 1;
  } while (page <= totalPages);
  return items;
};

export default function GastoDiario({ className = '', fecha }) {
  const [hoy] = useState(() => fecha || new Date());
  const anioActual = hoy.getFullYear();
  const mesActual = hoy.getMonth() + 1;
  const [vista, setVista] = useState({ anio: anioActual, mes: mesActual });
  const { anio, mes } = vista;
  const nombreMes = MESES[mes - 1];
  const esMesActual = anio === anioActual && mes === mesActual;

  const [dias, setDias] = useState(null);
  const [error, setError] = useState('');
  const [seleccionado, setSeleccionado] = useState(null);

  const irAMes = (delta) => {
    const indice = vista.anio * 12 + (vista.mes - 1) + delta;
    setVista({ anio: Math.floor(indice / 12), mes: (indice % 12) + 1 });
  };

  useEffect(() => {
    let activo = true;
    setDias(null);
    setError('');
    setSeleccionado(null);
    cargarMovimientos(rangoDelMes(anio, mes))
      .then((movimientos) => {
        if (activo) setDias(calcularGastoDiario(movimientos, anio, mes));
      })
      .catch((err) => {
        console.error('Error cargando gasto diario:', err);
        if (activo) setError('Error al cargar el gasto diario.');
      });
    return () => {
      activo = false;
    };
  }, [anio, mes]);

  const detalle = dias && seleccionado ? dias[seleccionado - 1] : null;

  return (
    <section className={className} aria-labelledby="gasto-diario-titulo">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id="gasto-diario-titulo" className="text-lg font-black text-[#061640]">
          Gasto día a día · {nombreMes} {anio}
        </h3>
        <nav aria-label="Cambiar de mes" className="flex items-center gap-1.5">
          {!esMesActual && (
            <button
              type="button"
              onClick={() => setVista({ anio: anioActual, mes: mesActual })}
              className="h-9 rounded-lg bg-teal-50 px-3 text-sm font-bold text-teal-700 transition hover:bg-teal-100"
            >
              Mes actual
            </button>
          )}
          <button
            type="button"
            aria-label="Mes anterior"
            onClick={() => irAMes(-1)}
            className="h-9 w-9 rounded-lg border border-slate-200 text-lg font-bold text-slate-600 transition hover:bg-slate-50"
          >
            ‹
          </button>
          <button
            type="button"
            aria-label="Mes siguiente"
            disabled={esMesActual}
            onClick={() => irAMes(1)}
            className="h-9 w-9 rounded-lg border border-slate-200 text-lg font-bold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            ›
          </button>
        </nav>
      </div>
      <p className="mt-1 text-sm font-medium text-slate-400">
        Toca un punto para ver en qué se gastó ese día.
      </p>

      {error && (
        <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-bold text-red-600">
          {error}
        </p>
      )}
      {!dias && !error && (
        <p className="mt-4 text-sm font-semibold text-slate-400">Cargando gasto diario...</p>
      )}

      {dias && (
        <>
          <ol className="mt-4 flex flex-wrap gap-y-2">
            {dias.map((d) => {
              const nivel = nivelDeGasto(d.total);
              const esHoy = esMesActual && d.dia === hoy.getDate();
              const texto = `${d.dia} de ${nombreMes}${esHoy ? ' (hoy)' : ''}: ${formateaMoneda(
                d.total
              )}, ${nivel.label}`;
              return (
                <li key={d.dia}>
                  <button
                    type="button"
                    aria-label={texto}
                    aria-pressed={seleccionado === d.dia}
                    aria-current={esHoy ? 'date' : undefined}
                    title={texto}
                    data-nivel={nivel.id}
                    onClick={() => setSeleccionado((prev) => (prev === d.dia ? null : d.dia))}
                    className={`flex w-8 flex-col items-center gap-1 rounded-lg py-1 transition hover:bg-slate-100 ${
                      seleccionado === d.dia ? 'bg-slate-100' : ''
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`h-5 w-5 rounded-full ${nivel.color} ${
                        esHoy ? 'ring-2 ring-[#061640] ring-offset-2' : ''
                      }`}
                    />
                    <span
                      className={`text-[11px] ${
                        esHoy ? 'font-black text-[#061640]' : 'font-semibold text-slate-400'
                      }`}
                    >
                      {d.dia}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          <ul
            aria-label="Significado de los colores"
            className="mt-4 flex flex-wrap gap-x-5 gap-y-2"
          >
            {NIVELES.map((n) => (
              <li key={n.id} className="flex items-center gap-2 text-xs text-slate-500">
                <span aria-hidden="true" className={`h-3 w-3 rounded-full ${n.color}`} />
                <span>
                  <strong className="text-slate-700">{n.label}:</strong> {n.rango}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      {detalle && (
        <div
          data-testid="detalle-dia"
          aria-live="polite"
          className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4"
        >
          <p className="flex flex-wrap items-center justify-between gap-2 font-black text-[#061640]">
            <span>
              {detalle.dia} de {nombreMes}
            </span>
            <span data-testid="detalle-total">{formateaMoneda(detalle.total)}</span>
          </p>
          {detalle.movimientos.length === 0 ? (
            <p className="mt-2 text-sm font-semibold text-slate-400">Sin gastos este día.</p>
          ) : (
            <ul className="mt-2 divide-y divide-slate-200">
              {detalle.movimientos.map((m) => (
                <li key={m.id} className="flex items-start justify-between gap-3 py-2 text-sm">
                  <div className="min-w-0">
                    <p className="break-words font-semibold text-slate-800">{m.descripcion}</p>
                    <p className="text-xs text-slate-400">
                      {m.nombre_categoria}
                      {m.yaContado ? ' · ya contado en el gasto' : ''}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 font-bold ${
                      m.yaContado ? 'text-slate-400 line-through' : 'text-slate-800'
                    }`}
                  >
                    {formateaMoneda(m.valor)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
