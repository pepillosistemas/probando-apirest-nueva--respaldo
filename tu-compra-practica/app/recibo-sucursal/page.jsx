'use client';
import { useState, useEffect, useRef, useMemo } from 'react';
import { useProductosSync } from '../../hooks/useProductosSync';

const SUCURSALES = [
  { codigo: 'SK TAL', nombre: 'SK TAL - Tala' },
  { codigo: 'SK SIS', nombre: 'SK SIS - San Isidro' },
  { codigo: 'SK HGO', nombre: 'SK HGO - Hidalgo' },
  { codigo: 'SK JUA', nombre: 'SK JUA - Juárez' },
  { codigo: 'SK CUA', nombre: 'SK CUA - Cuauhtémoc' },
  { codigo: 'SK SMI', nombre: 'SK SMI - San Miguel' },
  { codigo: 'SK SUM', nombre: 'SK SUM - Sum' },
  { codigo: 'SK SSB', nombre: 'SK SSB - San Sebastián' },
];

const extraerClaves = (valor) => {
  if (!valor) return [];
  if (Array.isArray(valor)) {
    return valor.flatMap((v) =>
      typeof v === 'object' && v !== null
        ? [v.clave, v.codigo, v.codigo_barras, v.codigoBarras, v.ean, v.upc].filter(Boolean)
        : [v]
    );
  }
  if (typeof valor === 'string') {
    const texto = valor.trim();
    if (texto.startsWith('[') || texto.startsWith('{')) {
      try {
        return extraerClaves(JSON.parse(texto));
      } catch {}
    }
    return texto.split(/[\s,;|/]+/).filter(Boolean);
  }
  return [String(valor)];
};

export default function ReciboSucursalPage() {
  const { productos, updateProductos } = useProductosSync();

  const [sucursalActiva, setSucursalActiva] = useState('');
  const [nombreRecibe, setNombreRecibe] = useState('');
  const [sesionIniciada, setSesionIniciada] = useState(false);

  const [folioSeleccionado, setFolioSeleccionado] = useState('');
  const [mensajeScan, setMensajeScan] = useState({ tipo: '', texto: '' });
  const [guardando, setGuardando] = useState(false);

  const scanInputRef = useRef(null);

  // Folios disponibles para esta sucursal que aún no se han cerrado en recibo
  const foliosDisponibles = useMemo(() => {
    const setFolios = new Set(
      productos
        .filter((p) => p.sucursal === sucursalActiva && p.folio && p.estatus !== 'RECIBIDO_SUCURSAL')
        .map((p) => p.folio)
    );
    return Array.from(setFolios);
  }, [productos, sucursalActiva]);

  useEffect(() => {
    if (sesionIniciada && !folioSeleccionado && foliosDisponibles.length > 0) {
      setFolioSeleccionado(foliosDisponibles[0]);
    }
  }, [sesionIniciada, folioSeleccionado, foliosDisponibles]);

  useEffect(() => {
    if (sesionIniciada && folioSeleccionado) {
      setTimeout(() => scanInputRef.current?.focus(), 100);
    }
  }, [sesionIniciada, folioSeleccionado]);

  const itemsFolio = useMemo(
    () =>
      productos.filter(
        (p) => p.folio === folioSeleccionado && p.sucursal === sucursalActiva
      ),
    [productos, folioSeleccionado, sucursalActiva]
  );

  // Actualiza un producto en tiempo real (Dirección lo ve al instante)
  const actualizarItem = (clave, cambios) => {
    const nuevos = productos.map((p) => {
      if (p.folio === folioSeleccionado && p.clave === clave) {
        return { ...p, ...cambios };
      }
      return p;
    });
    updateProductos(nuevos);
  };

  // Escaneo con pistola de código de barras (suma +1 a cantRecibida)
  const handleScan = (e) => {
    if (e.key !== 'Enter') return;
    const codigo = String(e.target.value || '').trim().toUpperCase();
    e.target.value = '';
    if (!codigo) return;

    const encontrado = itemsFolio.find((item) => {
      const permitidas = [
        item.clave,
        ...extraerClaves(item.clavesAlternas || item.claves_alternas),
        ...extraerClaves(item.presentaciones),
      ]
        .filter(Boolean)
        .map((c) => String(c).trim().toUpperCase());
      return permitidas.includes(codigo);
    });

    if (!encontrado) {
      setMensajeScan({ tipo: 'error', texto: `Código ${codigo} no pertenece a este folio.` });
      return;
    }

    const nuevaCant = Number(encontrado.cantRecibida || 0) + 1;
    actualizarItem(encontrado.clave, { cantRecibida: nuevaCant });
    setMensajeScan({
      tipo: 'ok',
      texto: `✓ +1 a ${encontrado.desc} (Recibidas: ${nuevaCant})`,
    });
  };

  const finalizarRecibo = async () => {
    if (!folioSeleccionado || itemsFolio.length === 0) return;

    const confirmar = confirm(
      `¿Confirmas cerrar el recibo del folio ${folioSeleccionado} para ${sucursalActiva}? Se guardará en el historial oficial.`
    );
    if (!confirmar) return;

    setGuardando(true);
    try {
      let totalEnviado = 0;
      let totalRecibido = 0;
      let totalFaltantes = 0;
      let totalMermas = 0;

      const detalle = itemsFolio.map((item) => {
        const enviado = Number(item.cantSurtidaReal ?? item.cantSolicitada ?? 0);
        const recibido = Number(item.cantRecibida ?? 0);
        const merma = Number(item.cantMerma ?? 0);
        const faltante = Math.max(0, enviado - recibido - merma);

        totalEnviado += enviado;
        totalRecibido += recibido;
        totalFaltantes += faltante;
        totalMermas += merma;

        return {
          clave: item.clave,
          desc: item.desc,
          ubicacion: item.ubicacion,
          cantEnviada: enviado,
          cantRecibida: recibido,
          cantMerma: merma,
          cantFaltante: faltante,
          observacion: item.observacionRecibo || '',
        };
      });

      const estatusFinal =
        totalFaltantes > 0 || totalMermas > 0 ? 'CON_DIFERENCIAS' : 'COMPLETO';

      const res = await fetch('/api/recibos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          folio: folioSeleccionado,
          sucursal: sucursalActiva,
          recibio_nombre: nombreRecibe,
          total_enviado: totalEnviado,
          total_recibido: totalRecibido,
          total_faltantes: totalFaltantes,
          total_mermas: totalMermas,
          estatus_final: estatusFinal,
          detalle_productos: detalle,
        }),
      });

      const json = await res.json();
      if (!json.ok) throw new Error(json.error || 'Error al guardar en Supabase');

      // Marcar folio como recibido en tiempo real
      const nuevos = productos.map((p) =>
        p.folio === folioSeleccionado && p.sucursal === sucursalActiva
          ? { ...p, estatus: 'RECIBIDO_SUCURSAL' }
          : p
      );
      updateProductos(nuevos);
      setFolioSeleccionado('');
      setMensajeScan({ tipo: 'ok', texto: `Folio ${folioSeleccionado} cerrado y guardado en historial.` });
    } catch (err) {
      alert(`Error al finalizar recibo: ${err.message}`);
    } finally {
      setGuardando(false);
    }
  };

  // PANTALLA DE ACCESO POR SUCURSAL
  if (!sesionIniciada) {
    return (
      <div className="flex-1 flex flex-col bg-[#0b0f19] min-h-screen items-center justify-center p-4">
        <div className="bg-[#131b2c] border border-[#1e293b] rounded-2xl p-8 max-w-sm w-full shadow-2xl text-center">
          <div className="text-5xl mb-3">🏪</div>
          <h2 className="text-2xl font-black text-white mb-1">Recibo Sucursal</h2>
          <p className="text-xs text-slate-400 mb-6">
            Selecciona tu tienda y escribe quién recibe el pedido.
          </p>

          <select
            value={sucursalActiva}
            onChange={(e) => setSucursalActiva(e.target.value)}
            className="w-full bg-[#0b0f19] border-2 border-slate-700 rounded-xl p-3.5 text-white font-bold mb-4 focus:outline-none focus:border-[#00f0b5]"
          >
            <option value="">-- Selecciona tu sucursal --</option>
            {SUCURSALES.map((s) => (
              <option key={s.codigo} value={s.codigo}>
                {s.nombre}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={nombreRecibe}
            onChange={(e) => setNombreRecibe(e.target.value)}
            placeholder="Nombre de quien recibe"
            className="w-full bg-[#0b0f19] border-2 border-slate-700 rounded-xl p-3.5 text-white font-bold mb-6 focus:outline-none focus:border-[#00f0b5]"
          />

          <button
            onClick={() => setSesionIniciada(true)}
            disabled={!sucursalActiva || !nombreRecibe.trim()}
            className="w-full bg-[#00f0b5] hover:bg-[#00d69f] disabled:bg-slate-700 disabled:text-slate-500 text-slate-900 font-black rounded-xl p-4 transition"
          >
            ENTRAR A RECIBO
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-[#0b0f19] min-h-screen text-white p-3 max-w-5xl mx-auto w-full gap-3">
      {/* ENCABEZADO */}
      <div className="bg-[#131b2c] border border-[#1e293b] rounded-xl p-3 flex flex-wrap justify-between items-center gap-3">
        <div>
          <span className="text-[10px] uppercase font-bold text-slate-400 block">
            Recibo en Tienda • {nombreRecibe}
          </span>
          <h1 className="text-lg font-black text-[#00f0b5]">{sucursalActiva}</h1>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={folioSeleccionado}
            onChange={(e) => setFolioSeleccionado(e.target.value)}
            className="bg-[#0b0f19] border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono font-bold text-white"
          >
            {foliosDisponibles.length === 0 ? (
              <option value="">Sin pedidos pendientes</option>
            ) : (
              foliosDisponibles.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))
            )}
          </select>

          <button
            onClick={finalizarRecibo}
            disabled={!folioSeleccionado || guardando || itemsFolio.length === 0}
            className="bg-[#00f0b5] hover:bg-[#00d69f] disabled:opacity-40 text-slate-950 font-black text-xs px-4 py-2.5 rounded-lg transition"
          >
            {guardando ? 'Guardando...' : '✅ Finalizar y Guardar Recibo'}
          </button>
        </div>
      </div>

      {/* ESCÁNER DE PISTOLA */}
      <div className="bg-[#131b2c] border border-[#00f0b5]/40 rounded-xl p-3">
        <input
          ref={scanInputRef}
          type="text"
          onKeyDown={handleScan}
          disabled={!folioSeleccionado}
          placeholder="🔫 Escanea código de barras (pieza, caja o exhibidor) y presiona Enter..."
          className="w-full bg-[#0b0f19] border-2 border-[#00f0b5] rounded-xl p-3.5 text-white font-mono text-lg focus:outline-none"
          autoComplete="off"
        />
        {mensajeScan.texto && (
          <div
            className={`mt-2 text-xs font-bold p-2 rounded-lg text-center ${
              mensajeScan.tipo === 'error'
                ? 'bg-rose-500/20 text-rose-400'
                : 'bg-emerald-500/20 text-emerald-400'
            }`}
          >
            {mensajeScan.texto}
          </div>
        )}
      </div>

      {/* TABLA DE PRODUCTOS */}
      <div className="flex-1 overflow-auto bg-[#131b2c] border border-[#1e293b] rounded-xl">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-900 text-slate-400 uppercase font-bold sticky top-0">
            <tr>
              <th className="p-3">Producto</th>
              <th className="p-3 text-center">Enviado</th>
              <th className="p-3 text-center">Recibido</th>
              <th className="p-3 text-center">Merma</th>
              <th className="p-3 text-center">Faltante</th>
              <th className="p-3">Observación</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1e293b]">
            {itemsFolio.map((item) => {
              const enviado = Number(item.cantSurtidaReal ?? item.cantSolicitada ?? 0);
              const recibido = Number(item.cantRecibida ?? 0);
              const merma = Number(item.cantMerma ?? 0);
              const faltante = Math.max(0, enviado - recibido - merma);

              return (
                <tr key={item.clave} className={faltante > 0 || merma > 0 ? 'bg-rose-500/5' : ''}>
                  <td className="p-3">
                    <div className="font-bold text-white">{item.desc}</div>
                    <div className="text-[10px] font-mono text-slate-400">{item.clave}</div>
                  </td>
                  <td className="p-3 text-center font-mono font-bold text-cyan-300">{enviado}</td>
                  <td className="p-3 text-center">
                    <input
                      type="number"
                      min={0}
                      value={recibido}
                      onChange={(e) =>
                        actualizarItem(item.clave, { cantRecibida: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="w-16 text-center bg-[#0b0f19] border border-slate-700 rounded p-1 font-mono font-bold text-[#00f0b5]"
                    />
                  </td>
                  <td className="p-3 text-center">
                    <input
                      type="number"
                      min={0}
                      value={merma}
                      onChange={(e) =>
                        actualizarItem(item.clave, { cantMerma: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="w-16 text-center bg-[#0b0f19] border border-slate-700 rounded p-1 font-mono font-bold text-amber-400"
                    />
                  </td>
                  <td className="p-3 text-center font-mono font-black">
                    <span className={faltante > 0 ? 'text-rose-400' : 'text-emerald-400'}>
                      {faltante}
                    </span>
                  </td>
                  <td className="p-3">
                    <input
                      type="text"
                      value={item.observacionRecibo || ''}
                      onChange={(e) => actualizarItem(item.clave, { observacionRecibo: e.target.value })}
                      placeholder="Ej. Caja rota, faltó 1..."
                      className="w-full bg-[#0b0f19] border border-slate-700 rounded p-1.5 text-xs text-white"
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}