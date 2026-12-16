'use client';
import { useState, useEffect, useMemo } from 'react';

export default function RecibosHistorialModal({ isOpen, onClose, productos = [] }) {
  const [tab, setTab] = useState('ENVIVO'); // 'ENVIVO' | 'HISTORIAL'
  const [historial, setHistorial] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [reciboDetalle, setReciboDetalle] = useState(null);

  const cargarHistorial = async () => {
    setCargando(true);
    try {
      const res = await fetch('/api/recibos', { cache: 'no-store' });
      const json = await res.json();
      if (json.ok) setHistorial(json.data || []);
    } catch (err) {
      console.error('Error cargando historial de recibos:', err);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      cargarHistorial();
    }
  }, [isOpen]);

  // 1. Agrupar folios que están en proceso de recibo en sucursal (EN VIVO)
  const recibosEnVivo = useMemo(() => {
    const mapa = new Map();

    for (const p of productos) {
      if (!p.folio || p.estatus === 'RECIBIDO_SUCURSAL') continue;
      // Solo mostrar folios donde la tienda ya empezó a escanear o reportar algo
      const tieneAvance =
        Number(p.cantRecibida || 0) > 0 ||
        Number(p.cantMerma || 0) > 0 ||
        Boolean(p.observacionRecibo);

      if (!mapa.has(p.folio)) {
        mapa.set(p.folio, {
          folio: p.folio,
          sucursal: p.sucursal || 'SIN SUCURSAL',
          items: [],
          tieneAvance: false,
          totalEnviado: 0,
          totalRecibido: 0,
          totalMerma: 0,
          totalFaltante: 0,
        });
      }

      const grupo = mapa.get(p.folio);
      if (tieneAvance) grupo.tieneAvance = true;

      const enviado = Number(p.cantSurtidaReal ?? p.cantSolicitada ?? 0);
      const recibido = Number(p.cantRecibida ?? 0);
      const merma = Number(p.cantMerma ?? 0);
      const faltante = Math.max(0, enviado - recibido - merma);

      grupo.totalEnviado += enviado;
      grupo.totalRecibido += recibido;
      grupo.totalMerma += merma;
      grupo.totalFaltante += faltante;
      grupo.items.push({ ...p, enviado, recibido, merma, faltante });
    }

    return Array.from(mapa.values()).filter((g) => g.tieneAvance);
  }, [productos]);

  // 2. Filtrar historial guardado en Supabase
  const historialFiltrado = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return historial;
    return historial.filter(
      (r) =>
        (r.folio || '').toLowerCase().includes(q) ||
        (r.sucursal || '').toLowerCase().includes(q) ||
        (r.recibio_nombre || '').toLowerCase().includes(q)
    );
  }, [historial, busqueda]);

  // 3. Exportar un recibo del historial a Excel (.csv)
  const exportarReciboExcel = (recibo) => {
    const detalles = Array.isArray(recibo.detalle_productos) ? recibo.detalle_productos : [];
    const encabezados = [
      'Folio',
      'Sucursal',
      'Recibio',
      'Clave',
      'Producto',
      'Enviado Matriz',
      'Recibido Tienda',
      'Merma',
      'Faltante',
      'Observacion',
    ];

    const filas = detalles.map((d) => [
      `"${recibo.folio}"`,
      `"${recibo.sucursal}"`,
      `"${recibo.recibio_nombre}"`,
      `="${d.clave}"`,
      `"${(d.desc || '').replace(/"/g, '""')}"`,
      d.cantEnviada ?? 0,
      d.cantRecibida ?? 0,
      d.cantMerma ?? 0,
      d.cantFaltante ?? 0,
      `"${(d.observacion || '').replace(/"/g, '""')}"`,
    ]);

    const contenido = '\uFEFF' + [encabezados.join(','), ...filas.map((f) => f.join(','))].join('\n');
    const blob = new Blob([contenido], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Recibo_${recibo.folio}_${recibo.sucursal.replace(/\s+/g, '_')}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/85 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
      <div className="bg-[#131b2c] border border-[#00f0b5]/40 w-full max-w-6xl rounded-2xl p-6 shadow-2xl max-h-[92vh] flex flex-col">
        {/* ENCABEZADO */}
        <div className="flex flex-wrap justify-between items-center gap-3 border-b border-[#1e293b] pb-3 mb-4 shrink-0">
          <div>
            <h3 className="text-base font-black text-white uppercase flex items-center gap-2">
              <span>🏪</span> Control de Recibos en Sucursal
            </h3>
            <p className="text-[11px] text-slate-400">
              Monitoreo en tiempo real de faltantes/mermas e historial oficial cerrado.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setTab('ENVIVO');
                setReciboDetalle(null);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-black transition ${
                tab === 'ENVIVO'
                  ? 'bg-[#00f0b5] text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              🔴 En Vivo ({recibosEnVivo.length})
            </button>
            <button
              onClick={() => {
                setTab('HISTORIAL');
                setReciboDetalle(null);
                cargarHistorial();
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-black transition ${
                tab === 'HISTORIAL'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              📜 Historial ({historial.length})
            </button>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white text-xl px-2 transition"
            >
              ✕
            </button>
          </div>
        </div>

        {/* PESTAÑA 1: RECIBOS EN VIVO */}
        {tab === 'ENVIVO' && (
          <div className="flex-1 overflow-y-auto space-y-4">
            {recibosEnVivo.length === 0 ? (
              <div className="py-16 text-center text-slate-400 text-xs border-2 border-dashed border-[#1e293b] rounded-xl">
                Ninguna sucursal está escaneando un recibo en este momento.
              </div>
            ) : (
              recibosEnVivo.map((grupo) => (
                <div
                  key={grupo.folio}
                  className="bg-[#0b0f19] border border-[#1e293b] rounded-xl overflow-hidden"
                >
                  <div className="p-3 bg-slate-900 flex flex-wrap justify-between items-center gap-2 border-b border-[#1e293b]">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-black text-cyan-400 text-xs">
                        {grupo.folio}
                      </span>
                      <span className="text-xs font-bold text-white">• {grupo.sucursal}</span>
                    </div>
                    <div className="flex items-center gap-3 text-xs font-mono font-bold">
                      <span className="text-slate-300">Env: {grupo.totalEnviado}</span>
                      <span className="text-[#00f0b5]">Rec: {grupo.totalRecibido}</span>
                      <span className={grupo.totalMerma > 0 ? 'text-amber-400' : 'text-slate-500'}>
                        Merma: {grupo.totalMerma}
                      </span>
                      <span
                        className={
                          grupo.totalFaltante > 0
                            ? 'bg-rose-500/20 text-rose-400 px-2 py-0.5 rounded animate-pulse'
                            : 'text-emerald-400'
                        }
                      >
                        Faltan: {grupo.totalFaltante}
                      </span>
                    </div>
                  </div>

                  <table className="w-full text-left text-xs">
                    <thead className="text-slate-400 uppercase text-[10px] border-b border-[#1e293b]">
                      <tr>
                        <th className="p-2.5">Producto</th>
                        <th className="p-2.5 text-center">Enviado</th>
                        <th className="p-2.5 text-center">Recibido</th>
                        <th className="p-2.5 text-center">Merma</th>
                        <th className="p-2.5 text-center">Faltante</th>
                        <th className="p-2.5">Observación</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1e293b]">
                      {grupo.items.map((item) => (
                        <tr
                          key={item.clave}
                          className={item.faltante > 0 || item.merma > 0 ? 'bg-rose-500/10' : ''}
                        >
                          <td className="p-2.5">
                            <span className="font-bold text-white block">{item.desc}</span>
                            <span className="text-[10px] font-mono text-slate-400">{item.clave}</span>
                          </td>
                          <td className="p-2.5 text-center font-mono">{item.enviado}</td>
                          <td className="p-2.5 text-center font-mono text-[#00f0b5] font-bold">
                            {item.recibido}
                          </td>
                          <td className="p-2.5 text-center font-mono text-amber-400 font-bold">
                            {item.merma}
                          </td>
                          <td className="p-2.5 text-center font-mono font-black">
                            <span className={item.faltante > 0 ? 'text-rose-400' : 'text-emerald-400'}>
                              {item.faltante}
                            </span>
                          </td>
                          <td className="p-2.5 text-slate-300">{item.observacionRecibo || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))
            )}
          </div>
        )}

        {/* PESTAÑA 2: HISTORIAL OFICIAL */}
        {tab === 'HISTORIAL' && !reciboDetalle && (
          <div className="flex-1 flex flex-col min-h-0 space-y-3">
            <div className="flex gap-2 shrink-0">
              <input
                type="text"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar por folio, sucursal o nombre de quien recibió..."
                className="flex-1 bg-[#0b0f19] border border-slate-700 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-cyan-400"
              />
              <button
                onClick={cargarHistorial}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-white"
              >
                🔄 Actualizar
              </button>
            </div>

            <div className="flex-1 overflow-auto border border-[#1e293b] rounded-xl bg-[#0b0f19]">
              {cargando ? (
                <div className="py-16 text-center text-xs text-cyan-400 animate-pulse">
                  Cargando historial desde Supabase...
                </div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-900 text-slate-400 uppercase font-bold sticky top-0">
                    <tr>
                      <th className="p-3">Fecha</th>
                      <th className="p-3">Folio</th>
                      <th className="p-3">Sucursal</th>
                      <th className="p-3">Recibió</th>
                      <th className="p-3 text-center">Env / Rec</th>
                      <th className="p-3 text-center">Falt / Merma</th>
                      <th className="p-3 text-center">Estatus</th>
                      <th className="p-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1e293b]">
                    {historialFiltrado.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="p-8 text-center text-slate-500">
                          No hay recibos guardados todavía.
                        </td>
                      </tr>
                    ) : (
                      historialFiltrado.map((r) => (
                        <tr key={r.id} className="hover:bg-slate-800/40">
                          <td className="p-3 font-mono text-slate-400 whitespace-nowrap">
                            {new Date(r.created_at).toLocaleString('es-MX')}
                          </td>
                          <td className="p-3 font-mono font-bold text-cyan-400">{r.folio}</td>
                          <td className="p-3 font-bold text-white">{r.sucursal}</td>
                          <td className="p-3 text-slate-300">{r.recibio_nombre}</td>
                          <td className="p-3 text-center font-mono">
                            {r.total_enviado} / <strong className="text-[#00f0b5]">{r.total_recibido}</strong>
                          </td>
                          <td className="p-3 text-center font-mono font-bold">
                            <span className={r.total_faltantes > 0 ? 'text-rose-400' : 'text-slate-500'}>
                              {r.total_faltantes}
                            </span>
                            {' / '}
                            <span className={r.total_mermas > 0 ? 'text-amber-400' : 'text-slate-500'}>
                              {r.total_mermas}
                            </span>
                          </td>
                          <td className="p-3 text-center">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-black ${
                                r.estatus_final === 'COMPLETO'
                                  ? 'bg-emerald-500/20 text-emerald-400'
                                  : 'bg-rose-500/20 text-rose-400'
                              }`}
                            >
                              {r.estatus_final}
                            </span>
                          </td>
                          <td className="p-3 text-right whitespace-nowrap space-x-2">
                            <button
                              onClick={() => setReciboDetalle(r)}
                              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 font-bold"
                            >
                              👁️ Ver
                            </button>
                            <button
                              onClick={() => exportarReciboExcel(r)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
                            >
                              📊 Excel
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* VISTA DE DETALLE DE UN RECIBO DEL HISTORIAL */}
        {tab === 'HISTORIAL' && reciboDetalle && (
          <div className="flex-1 flex flex-col min-h-0 space-y-3">
            <div className="flex justify-between items-center bg-[#0b0f19] p-3 rounded-xl border border-[#1e293b]">
              <div>
                <span className="font-mono font-black text-cyan-400 mr-2">
                  {reciboDetalle.folio}
                </span>
                <span className="font-bold text-white">{reciboDetalle.sucursal}</span>
                <span className="text-xs text-slate-400 ml-3">
                  Recibió: {reciboDetalle.recibio_nombre}
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => exportarReciboExcel(reciboDetalle)}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white"
                >
                  📊 Exportar Excel
                </button>
                <button
                  onClick={() => setReciboDetalle(null)}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-700 text-white"
                >
                  ← Volver a la lista
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto border border-[#1e293b] rounded-xl bg-[#0b0f19]">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-900 text-slate-400 uppercase font-bold sticky top-0">
                  <tr>
                    <th className="p-3">Clave / Producto</th>
                    <th className="p-3 text-center">Enviado</th>
                    <th className="p-3 text-center">Recibido</th>
                    <th className="p-3 text-center">Merma</th>
                    <th className="p-3 text-center">Faltante</th>
                    <th className="p-3">Observación</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1e293b]">
                  {(reciboDetalle.detalle_productos || []).map((d, idx) => (
                    <tr
                      key={idx}
                      className={d.cantFaltante > 0 || d.cantMerma > 0 ? 'bg-rose-500/10' : ''}
                    >
                      <td className="p-3">
                        <div className="font-bold text-white">{d.desc}</div>
                        <div className="text-[10px] font-mono text-slate-400">{d.clave}</div>
                      </td>
                      <td className="p-3 text-center font-mono">{d.cantEnviada}</td>
                      <td className="p-3 text-center font-mono text-[#00f0b5] font-bold">
                        {d.cantRecibida}
                      </td>
                      <td className="p-3 text-center font-mono text-amber-400 font-bold">
                        {d.cantMerma}
                      </td>
                      <td className="p-3 text-center font-mono font-black">
                        <span className={d.cantFaltante > 0 ? 'text-rose-400' : 'text-emerald-400'}>
                          {d.cantFaltante}
                        </span>
                      </td>
                      <td className="p-3 text-slate-300">{d.observacion || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}