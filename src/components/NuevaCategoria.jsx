import React, { useState } from 'react';
import axios from 'axios';
import { API_BASE } from '../utils/api';
import { TIPOS_CATEGORIA } from '../utils/categorias';

const campo =
  'h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-900 outline-none focus:border-teal-400 focus:ring-4 focus:ring-teal-100';

export default function NuevaCategoria({ sinCategorias, onCreada }) {
  const [abierto, setAbierto] = useState(false);
  const [nombre, setNombre] = useState('');
  const [tipo, setTipo] = useState('gasto');
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const visible = abierto || sinCategorias;

  const crear = async () => {
    setError('');
    if (!nombre.trim()) {
      setError('Escribe el nombre de la categoría.');
      return;
    }
    setGuardando(true);
    try {
      const response = await axios.post(`${API_BASE}/categorias`, { nombre: nombre.trim(), tipo });
      setNombre('');
      setAbierto(false);
      await onCreada(response.data.categoria_id);
    } catch (err) {
      setError(err.response?.data?.error || 'Error al crear la categoría.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div>
      {sinCategorias ? (
        <p className="mb-2 text-sm font-semibold text-slate-600">
          Aún no tienes categorías. Crea la primera para registrar movimientos.
        </p>
      ) : (
        <button
          type="button"
          onClick={() => setAbierto((v) => !v)}
          aria-expanded={visible}
          className="text-sm font-bold text-teal-700 hover:underline"
        >
          {abierto ? 'Cancelar categoría nueva' : '+ Crear categoría'}
        </button>
      )}
      {visible && (
        <div className="mt-2 grid gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <input
            type="text"
            aria-label="Nombre de la categoría"
            placeholder="Nombre, por ejemplo Mercado"
            maxLength={50}
            className={campo}
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            // Enter crea la categoría, no envía el movimiento.
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void crear();
              }
            }}
          />
          <select
            aria-label="Cómo se suma"
            className={campo}
            value={tipo}
            onChange={(e) => setTipo(e.target.value)}
          >
            {TIPOS_CATEGORIA.map((item) => (
              <option key={item.codigo} value={item.codigo}>
                {item.label}
              </option>
            ))}
          </select>
          <p className="text-xs text-slate-500">
            {TIPOS_CATEGORIA.find((item) => item.codigo === tipo)?.ayuda}
          </p>
          {error && <p className="text-sm font-semibold text-red-700">{error}</p>}
          <button
            type="button"
            disabled={guardando}
            onClick={() => void crear()}
            className="h-10 rounded-xl bg-blue-50 text-sm font-bold text-blue-600 hover:bg-blue-100"
          >
            {guardando ? 'Creando...' : 'Crear y usar'}
          </button>
        </div>
      )}
    </div>
  );
}
