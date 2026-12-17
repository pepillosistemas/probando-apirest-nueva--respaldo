'use client';
import React, { useState, useEffect } from 'react';
import { useDireccionController } from '../../controllers/useDireccionController';
import PedidosAutomaticosModal from '../../components/PedidosAutomaticosModal';
import RecibosHistorialModal from '../../components/RecibosHistorialModal';


export default function DireccionView() {
  const [isMounted, setIsMounted] = useState(false);
  const [isMonitorOpen, setIsMonitorOpen] = useState(false);
  const [showPersonalModal, setShowPersonalModal] = useState(false);
  const [mostrarBorrarPedido, setMostrarBorrarPedido] = useState(false);
  const [folioABorrar, setFolioABorrar] = useState('')
  const [showPedidosModal, setShowPedidosModal] = useState(false);
  const [showRecibosModal, setShowRecibosModal] = useState(false);
  
  // --- PEGA AQUÍ EL BLOQUE A ---
  const PIN_MAESTRO = '2026'; // Cambia este número por tu PIN secreto
  const [accesoDireccion, setAccesoDireccion] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [errorPin, setErrorPin] = useState('');

  const handleValidarPin = (e) => {
    e.preventDefault();
    if (pinInput === PIN_MAESTRO) {
      sessionStorage.setItem('tcp_dir_auth', 'ok');
      setAccesoDireccion(true);
      setErrorPin('');
    } else {
      setErrorPin('PIN Maestro incorrecto.');
      setPinInput('');
    }
  };

  const handleConfirmarBorrarPedido = () => {
    if (!folioABorrar) return;
    const confirmado = window.confirm(
      `⚠️ ¿Estás seguro de borrar el pedido ${folioABorrar}?\n\nEsta acción eliminará todos sus productos y liberará el folio para volverlo a usar.`
    );
    if (!confirmado) return;

    eliminarPedidoPorFolio(folioABorrar);
    setFolioABorrar('');
    setMostrarBorrarPedido(false);
  };

  const {
    productos, pedidosCompletados, tasaIncidencias, mejorSurtidor,
    incidenciasTop = [], tiempoPromedio, surtidoresActivos, auditoresActivos,

    surtidores = [], nuevoSurtidor, nuevoPinSurtidor, setNuevoSurtidor, setNuevoPinSurtidor, handleAgregarSurtidor, eliminarSurtidor,
    auditores = [], nuevoAuditor, nuevoPinAuditor, setNuevoAuditor, setNuevoPinAuditor, handleAgregarAuditor, eliminarAuditor,
    choferes = [], nuevoChofer, nuevoPinChofer, setNuevoChofer, setNuevoPinChofer, handleAgregarChofer, eliminarChofer,

    foliosCount = 0, foliosActivos = [], folioSeleccionado, setFolioSeleccionado, surtidorSeleccionado, setSurtidorSeleccionado,
    asignarPedidoASurtidor, desasignarPedido, dispersarPedidoAutomatico, estadoAsignaciones = [],
    eliminarPedidoPorFolio
  } = useDireccionController();

  useEffect(() => {
    setIsMounted(true);
    if (typeof window !== 'undefined' && sessionStorage.getItem('tcp_dir_auth') === 'ok') {
      setAccesoDireccion(true);
    }
  }, []);

  if (!isMounted) return <div className="flex-1 bg-[#0b0f19] h-screen"></div>;

  if (!accesoDireccion) {
    return (
      <div className="flex-1 flex flex-col bg-[#0b0f19] min-h-screen items-center justify-center p-4">
        <form
          onSubmit={handleValidarPin}
          className="bg-[#131b2c] border border-cyan-500/40 rounded-2xl p-8 max-w-sm w-full shadow-2xl text-center"
        >
          <div className="text-5xl mb-3">🔐</div>
          <h2 className="text-2xl font-black text-white mb-1">Panel Dirección</h2>
          <p className="text-xs text-slate-400 mb-6">
            Acceso restringido. Ingresa el PIN Maestro para continuar.
          </p>

          <input
            type="password"
            inputMode="numeric"
            maxLength={8}
            autoFocus
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
            placeholder="••••"
            className="w-full bg-[#0b0f19] border-2 border-slate-700 rounded-xl p-4 text-white font-mono text-2xl text-center tracking-widest focus:outline-none focus:border-cyan-400 mb-4"
          />

          {errorPin && (
            <div className="mb-4 text-rose-400 font-bold text-xs bg-rose-600/20 p-2 rounded animate-pulse">
              {errorPin}
            </div>
          )}

          <button
            type="submit"
            disabled={pinInput.length === 0}
            className="w-full bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-700 disabled:text-slate-500 text-slate-950 font-black rounded-xl p-4 transition shadow-lg"
          >
            DESBLOQUEAR PANEL
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col h-screen overflow-hidden bg-[#0b0f19] font-sans text-white relative">

      {/* HEADER SUPERIOR */}
      <div className="bg-[#131b2c] p-3 flex justify-between items-center shrink-0 border-b border-[#1e293b] shadow-md z-10 relative">
        <div className="flex items-center space-x-2">
          <div className="bg-cyan-500/20 p-2 rounded-lg"><span className="text-xl">📊</span></div>
          <div>
            <h1 className="font-black text-white text-sm">PANEL DIRECCIÓN</h1>
            <span className="text-[10px] text-cyan-400 font-bold tracking-widest uppercase">Métricas en Tiempo Real</span>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={() => setShowPedidosModal(true)}
            className="bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black p-2.5 rounded-xl transition shadow flex items-center"
          >
            <span className="text-lg mr-2">🤖</span>
            <span className="text-[10px] uppercase tracking-wider hidden sm:inline">Pedidos Automáticos</span>
          </button>

          <button
            onClick={() => setShowPersonalModal(true)}
            className="bg-slate-800 hover:bg-slate-700 text-white font-bold p-2.5 rounded-xl transition shadow flex items-center border border-slate-700"
          >
            <span className="text-lg mr-2">⚙️</span>
            <span className="text-[10px] uppercase tracking-wider hidden sm:inline">Centro de Control</span>
          </button>

          <button
            onClick={() => setShowRecibosModal(true)}
            className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold p-2.5 rounded-xl transition shadow flex items-center border border-emerald-500/50"
          >
            <span className="text-lg mr-2">🏪</span>
            <span className="text-[10px] uppercase tracking-wider hidden sm:inline">Recibos e Historial</span>
          </button>
        </div>
      </div>

      <main className="flex-1 overflow-y-auto p-3 max-w-7xl mx-auto w-full flex flex-col gap-3">

        {/* KPI'S SUPERIORES */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 shrink-0">
          <div className="bg-[#131b2c] border border-[#1e293b] rounded-2xl p-4 shadow-lg flex flex-col justify-center relative overflow-hidden group hover:border-[#00f0b5] transition-colors">
            <div className="absolute -right-4 -top-4 text-6xl opacity-5 group-hover:opacity-10 transition-opacity">📦</div>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mb-1 relative z-10">Pedidos Listos</span>
            <div className="text-3xl font-black text-white font-mono relative z-10">{pedidosCompletados}</div>
          </div>

          <div className="bg-[#131b2c] border border-[#1e293b] rounded-2xl p-4 shadow-lg flex flex-col justify-center relative overflow-hidden group hover:border-rose-500 transition-colors">
            <div className="absolute -right-4 -top-4 text-6xl opacity-5 group-hover:opacity-10 transition-opacity">⚠️</div>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mb-1 relative z-10">Incidencias</span>
            <div className="flex items-baseline space-x-2 relative z-10">
              <span className="text-3xl font-black text-white font-mono">{tasaIncidencias}%</span>
              <span className="text-xs font-bold text-rose-400">Total: {incidenciasTop?.length || 0}</span>
            </div>
          </div>

          <div className="bg-[#131b2c] border border-[#1e293b] rounded-2xl p-4 shadow-lg flex flex-col justify-center relative overflow-hidden group hover:border-[#00f0b5] transition-colors">
            <div className="absolute -right-4 -top-4 text-6xl opacity-5 group-hover:opacity-10 transition-opacity">⚡</div>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mb-1 relative z-10">Tiempo Promedio</span>
            <div className="text-3xl font-black text-white font-mono relative z-10">{tiempoPromedio} <span className="text-sm text-slate-500">min/ped</span></div>
          </div>

          <div className="bg-[#131b2c] border border-[#1e293b] rounded-2xl p-4 shadow-lg flex flex-col justify-center relative overflow-hidden group hover:border-amber-400 transition-colors">
            <div className="absolute -right-4 -top-4 text-6xl opacity-5 group-hover:opacity-10 transition-opacity">🏆</div>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mb-1 relative z-10">Mejor Surtidor</span>
            <div className="text-xl font-black text-amber-400 truncate relative z-10 mt-1">{mejorSurtidor || 'N/A'}</div>
          </div>
        </div>

        {/* GRAFICAS (SIMULADAS) Y ESTADO DEL PERSONAL */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 shrink-0">
          <div className="md:col-span-2 bg-[#131b2c] border border-[#1e293b] rounded-2xl p-4 shadow-lg flex flex-col min-h-[220px]">
            <h3 className="text-xs font-black text-white uppercase mb-4 tracking-widest">Rendimiento por Surtidor (Últimas 24h)</h3>
            <div className="flex-1 flex items-end justify-between space-x-2 px-2 pb-2">
              <div className="w-1/6 bg-cyan-900/40 rounded-t-lg relative group"><div className="absolute -top-6 w-full text-center text-[10px] font-bold text-cyan-400 opacity-0 group-hover:opacity-100 transition-opacity">92%</div><div className="h-[92%] bg-cyan-500 rounded-t-lg shadow-[0_0_10px_rgba(6,182,212,0.3)] w-full transition-all duration-1000 ease-out"></div></div>
              <div className="w-1/6 bg-[#00f0b5]/10 rounded-t-lg relative group"><div className="absolute -top-6 w-full text-center text-[10px] font-bold text-[#00f0b5] opacity-0 group-hover:opacity-100 transition-opacity">100%</div><div className="h-full bg-[#00f0b5] rounded-t-lg shadow-[0_0_10px_rgba(0,240,181,0.3)] w-full transition-all duration-1000 ease-out"></div></div>
              <div className="w-1/6 bg-blue-900/40 rounded-t-lg relative group"><div className="absolute -top-6 w-full text-center text-[10px] font-bold text-blue-400 opacity-0 group-hover:opacity-100 transition-opacity">65%</div><div className="h-[65%] bg-blue-500 rounded-t-lg shadow-[0_0_10px_rgba(59,130,246,0.3)] w-full transition-all duration-1000 ease-out"></div></div>
              <div className="w-1/6 bg-emerald-900/40 rounded-t-lg relative group"><div className="absolute -top-6 w-full text-center text-[10px] font-bold text-emerald-400 opacity-0 group-hover:opacity-100 transition-opacity">80%</div><div className="h-[80%] bg-emerald-500 rounded-t-lg shadow-[0_0_10px_rgba(16,185,129,0.3)] w-full transition-all duration-1000 ease-out"></div></div>
              <div className="w-1/6 bg-amber-900/40 rounded-t-lg relative group"><div className="absolute -top-6 w-full text-center text-[10px] font-bold text-amber-400 opacity-0 group-hover:opacity-100 transition-opacity">45%</div><div className="h-[45%] bg-amber-500 rounded-t-lg shadow-[0_0_10px_rgba(245,158,11,0.3)] w-full transition-all duration-1000 ease-out"></div></div>
            </div>
            <div className="flex justify-between text-[8px] text-slate-500 font-bold uppercase px-2 mt-2"><span>Surt 1</span><span>Surt 2</span><span>Surt 3</span><span>Surt 4</span><span>Surt 5</span></div>
          </div>

          <div className="bg-[#131b2c] border border-[#1e293b] rounded-2xl p-4 shadow-lg flex flex-col">
            <h3 className="text-xs font-black text-white uppercase mb-4 tracking-widest border-b border-[#1e293b] pb-2">Personal Activo Hoy</h3>
            <div className="flex-1 flex flex-col justify-center space-y-4">
              <div className="flex justify-between items-center p-3 bg-[#0b0f19] rounded-xl border border-[#1e293b]">
                <div className="flex items-center"><span className="text-2xl mr-3">🛒</span><span className="text-xs font-bold text-slate-300">Surtidores en Piso</span></div>
                <div className="text-2xl font-black text-[#00f0b5] font-mono">{surtidoresActivos}</div>
              </div>
              <div className="flex justify-between items-center p-3 bg-[#0b0f19] rounded-xl border border-[#1e293b]">
                <div className="flex items-center"><span className="text-2xl mr-3">🛡️</span><span className="text-xs font-bold text-slate-300">Auditores en Filtro</span></div>
                <div className="text-2xl font-black text-amber-400 font-mono">{auditoresActivos}</div>
              </div>
            </div>
          </div>
        </div>

        {/* 📡 BOTÓN DE TRAZABILIDAD TOTAL (VISTA RESUMIDA) */}
        <div className="bg-[#131b2c] border border-[#1e293b] rounded-2xl p-6 shadow-xl mt-2 shrink-0 flex flex-col md:flex-row items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-black text-white uppercase flex items-center"><span className="text-cyan-400 mr-2 text-2xl">📡</span> Trazabilidad Total en Vivo</h3>
            <p className="text-sm text-slate-400 font-bold mt-1">Rastreo unificado de todas las unidades agrupadas por pedido (Folio).</p>
          </div>
          <button
            onClick={() => setIsMonitorOpen(true)}
            className="bg-cyan-600/20 hover:bg-cyan-500/40 text-cyan-400 border border-cyan-500/40 px-8 py-4 rounded-xl font-black transition-all shadow-lg flex items-center w-full md:w-auto justify-center"
          >
            <span className="text-2xl mr-3">🖥️</span> ABRIR MONITOR MAESTRO
          </button>
        </div>

      </main>

      {/* 🛰️ PANTALLA COMPLETA: CENTRO DE RASTREO MAESTRO GLOBAL */}
      {isMonitorOpen && (
        <div className="fixed inset-0 bg-black/95 flex flex-col z-50 animate-in fade-in zoom-in-95 duration-200 backdrop-blur-sm">
          <div className="p-5 border-b border-[#1e293b] flex justify-between items-center bg-[#0b0f19] shrink-0 shadow-2xl">
            <div>
              <h2 className="text-2xl font-black text-cyan-400 flex items-center uppercase tracking-widest"><span className="text-4xl mr-3">🛰️</span> Centro de Rastreo Maestro</h2>
              <p className="text-slate-400 text-sm font-bold mt-1 tracking-wider">Monitoreo global en tiempo real de <span className="text-white">TODOS</span> los pedidos activos.</p>
            </div>
            <button onClick={() => setIsMonitorOpen(false)} className="bg-rose-600/20 hover:bg-rose-600/40 text-rose-400 border border-rose-500/40 px-6 py-3 rounded-xl font-black transition-all shadow-lg text-sm flex items-center">
              <span className="text-lg mr-2">✕</span> CERRAR MONITOR
            </button>
          </div>

          <div className="flex-1 overflow-auto p-6">
            <div className="bg-[#131b2c] rounded-2xl border border-[#1e293b] shadow-2xl overflow-hidden pb-10">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-900 text-slate-400 uppercase font-black sticky top-0 shadow-xl border-b-2 border-slate-700 z-10">
                  <tr>
                    <th className="p-5">Código / Producto</th>
                    <th className="p-5 text-center text-white border-l border-[#1e293b] bg-slate-800/50">Meta (Req)</th>
                    <th className="p-5 text-center text-[#00f0b5]">Surtidor 🛒</th>
                    <th className="p-5 text-center text-emerald-400 border-l border-[#1e293b] bg-emerald-950/10">Auditor 1 🛡️</th>
                    <th className="p-5 text-center text-blue-400">Auditor 2 🚚</th>
                    <th className="p-5 text-center text-violet-400 border-l border-[#1e293b] bg-violet-950/10">Chofer Tienda 🏪</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1e293b]">
                  {Array.from(new Set(productos?.filter(p => p.folio).map(p => p.folio))).map(folio => {
                    const itemsDelFolio = productos.filter(p => p.folio === folio);
                    return (
                      <React.Fragment key={folio}>
                        <tr className="bg-cyan-950/40 border-y-2 border-cyan-500/30">
                          <td colSpan="6" className="p-3 pl-5 font-black text-cyan-400 tracking-widest uppercase text-lg shadow-inner">
                            📦 FOLIO: <span className="text-white ml-2 mr-4">{folio}</span>
                            <span className="text-xs text-cyan-200 bg-cyan-800/80 px-3 py-1 rounded-lg border border-cyan-500/50">
                              {itemsDelFolio[0]?.sucursal || 'TCP MATRIZ'}
                            </span>
                          </td>
                        </tr>
                        {itemsDelFolio.map((p, idx) => (
                          <tr key={`${folio}-${idx}`} className="hover:bg-slate-800/60 transition bg-[#0b0f19]">
                            <td className="p-5">
                              <span className="block font-mono text-cyan-400 font-black text-lg">{p.clave}</span>
                              <span className="text-xs text-slate-300 font-bold block mt-1">{p.desc}</span>
                            </td>
                            <td className="p-5 text-center font-black text-white text-xl border-l border-[#1e293b] bg-slate-900/30">{p.cantSolicitada}</td>
                            <td className="p-5 text-center font-black text-[#00f0b5] text-xl">
                              {p.estatus === 'SURTIDO' || p.estatus === 'AUDITADO' ? p.cantSurtidaReal || p.cantSolicitada : (p.estatus === 'EN_PROCESO' ? <span className="text-slate-600 text-xs">EN FILA</span> : <span className="text-rose-400 text-xs bg-rose-900/30 px-3 py-1.5 rounded-lg border border-rose-500/30 uppercase tracking-widest">{p.estatus}</span>)}
                            </td>
                            <td className="p-5 text-center font-black text-emerald-400 border-l border-[#1e293b] text-xl bg-emerald-900/5">{p.cantAuditoria || 0}</td>
                            <td className="p-5 text-center font-black text-blue-400 text-xl">{p.cantEmbarque || 0}</td>
                            <td className="p-5 text-center font-black text-violet-400 border-l border-[#1e293b] text-xl bg-violet-900/5">
                              {p.cantEntrega || 0} {(p.cantEntrega || 0) > 0 && (p.cantEntrega || 0) >= (p.cantEmbarque || 0) && <span className="ml-2 text-2xl animate-pulse">🏪</span>}
                            </td>
                          </tr>
                        ))}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 🤖 MODAL DE PEDIDOS AUTOMÁTICOS (EXISTENCIAS + CARGA + DISPERSIÓN POR UBICACIÓN) */}
      <PedidosAutomaticosModal
        isOpen={showPedidosModal}
        onClose={() => setShowPedidosModal(false)}
        surtidores={surtidores}
        foliosCount={foliosCount}
        onDispersar={dispersarPedidoAutomatico}
      />
      <RecibosHistorialModal
        isOpen={showRecibosModal}
        onClose={() => setShowRecibosModal(false)}
        productos={productos}
      />

      {/* MODAL PERSONAL (CON 3 COLUMNAS: SURTIDORES, AUDITORES Y CHOFERES) */}
      {showPersonalModal && (
        <div className="fixed inset-0 bg-black/85 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
          <div className="bg-[#131b2c] border border-cyan-500/50 w-full max-w-5xl rounded-2xl p-6 shadow-2xl relative max-h-[90vh] flex flex-col">
            <div className="flex justify-between items-center border-b border-[#1e293b] pb-3 mb-4 shrink-0">
              <h3 className="text-base font-black text-white uppercase flex items-center"><span className="text-xl mr-2">⚙️</span> Centro de Control Operativo</h3>
              <button onClick={() => setShowPersonalModal(false)} className="text-slate-400 hover:text-white text-xl transition">✕</button>
            </div>

            <div className="overflow-y-auto space-y-4 pr-2">
              {/* MESA DE ASIGNACIÓN */}
              <div className="bg-[#0b0f19] p-4 rounded-xl border-2 border-[#00f0b5]/30 space-y-4 shadow-lg shadow-[#00f0b5]/5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-black text-[#00f0b5] uppercase tracking-wide flex items-center">
                    <span className="text-lg mr-2">📦</span> Mesa de Control (Asignación)
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      setMostrarBorrarPedido((prev) => !prev);
                      setFolioABorrar('');
                    }}
                    className="bg-rose-500/15 hover:bg-rose-500/30 text-rose-400 border border-rose-500/40 px-2.5 py-1 rounded-lg text-[10px] font-black transition flex items-center gap-1"
                  >
                    🗑️ Borrar Pedido
                  </button>
                </div>

                {mostrarBorrarPedido && (
                  <div className="bg-rose-950/30 border border-rose-500/40 rounded-xl p-3 flex flex-col sm:flex-row items-center gap-2">
                    <select
                      value={folioABorrar}
                      onChange={(e) => setFolioABorrar(e.target.value)}
                      className="flex-1 w-full bg-[#131b2c] border border-rose-500/40 rounded-lg p-2 text-xs text-white font-mono focus:outline-none focus:border-rose-400"
                    >
                      <option value="">Selecciona el folio a borrar...</option>
                      {foliosActivos.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!folioABorrar}
                      onClick={handleConfirmarBorrarPedido}
                      className="w-full sm:w-auto bg-rose-600 hover:bg-rose-500 disabled:bg-slate-700 disabled:text-slate-500 text-white font-black px-4 py-2 rounded-lg text-xs transition"
                    >
                      Borrar
                    </button>
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                  <div className="sm:col-span-2">
                    <select value={folioSeleccionado} onChange={(e) => setFolioSeleccionado(e.target.value)} className="w-full bg-[#131b2c] border border-slate-700 rounded-lg p-2.5 text-xs text-white font-mono focus:outline-none focus:border-[#00f0b5] transition">
                      <option value="">Selecciona Pedido...</option>{foliosActivos.map(f => <option key={f} value={f}>{f}</option>)}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <select value={surtidorSeleccionado} onChange={(e) => setSurtidorSeleccionado(e.target.value)} className="w-full bg-[#131b2c] border border-slate-700 rounded-lg p-2.5 text-xs text-white focus:outline-none focus:border-[#00f0b5] transition">
                      <option value="">Selecciona Surtidor...</option>
                      {surtidores.map((s, index) => (
                        <option key={index} value={s.nombre ? s.nombre : s}>{s.nombre ? s.nombre : s}</option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-1">
                    <button onClick={asignarPedidoASurtidor} className="w-full h-full bg-[#00f0b5] hover:bg-[#00d69f] text-slate-900 font-black rounded-lg text-xs transition shadow-md">Asignar</button>
                  </div>
                </div>

                <div className="pt-2">
                  <span className="text-[10px] text-slate-400 font-bold uppercase mb-1 block">Estado actual de la cola de trabajo:</span>
                  <div className="max-h-32 overflow-y-auto border border-[#1e293b] rounded-lg">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-900 text-slate-400 uppercase font-bold sticky top-0"><tr><th className="p-2">Pedido (Folio)</th><th className="p-2 text-center">Avance</th><th className="p-2">Asignado A</th></tr></thead>
                      <tbody className="divide-y divide-[#1e293b]">
                        {estadoAsignaciones.length === 0 ? <tr><td colSpan="3" className="p-3 text-center text-slate-500">No hay pedidos en proceso.</td></tr> : null}
                        {estadoAsignaciones.map((est, idx) => (
                          <tr key={idx} className="hover:bg-slate-800/40">
                            <td className="p-2 font-mono text-white font-bold">{est.folio}</td>
                            <td className="p-2 text-center text-amber-400 font-bold">{est.pendientes} / {est.totalLineas}</td>
                            <td className="p-2 font-bold flex items-center justify-between">
                              <span className="text-cyan-400">{est.surtidores}</span>
                              {est.surtidores !== 'Libre (Sin asignar)' && (
                                <button onClick={() => desasignarPedido(est.folio)} className="ml-2 bg-rose-500/20 hover:bg-rose-500/40 border border-rose-500/40 text-rose-400 px-2 py-1 rounded text-[9px] transition">Quitar</button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* COLUMNAS DE ALTA DE PERSONAL (3 COLUMNAS) */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

                {/* 1. SURTIDORES */}
                <div className="bg-[#0b0f19] p-4 rounded-xl border border-[#1e293b] space-y-3">
                  <h4 className="text-[10px] font-black text-slate-300 uppercase tracking-widest">🛒 Altas (Surtidores)</h4>
                  <div className="flex space-x-2">
                    <input type="text" value={nuevoSurtidor} onChange={(e) => setNuevoSurtidor(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleAgregarSurtidor()} placeholder="Nombre..." className="flex-1 w-full bg-[#131b2c] border border-slate-700 rounded-lg p-2 text-xs text-white focus:outline-none focus:border-slate-500 transition" />
                    <input type="password" maxLength={4} value={nuevoPinSurtidor} onChange={(e) => setNuevoPinSurtidor(e.target.value.replace(/\D/g, ''))} onKeyDown={(e) => e.key === 'Enter' && handleAgregarSurtidor()} placeholder="PIN" className="w-12 sm:w-16 bg-[#131b2c] border border-slate-700 rounded-lg p-2 text-xs text-white text-center focus:outline-none focus:border-[#00f0b5] transition" />
                    <button onClick={handleAgregarSurtidor} className="bg-slate-700 hover:bg-slate-600 text-white font-bold px-3 py-2 rounded-lg text-[10px] transition">+</button>
                  </div>
                  <div className="max-h-24 overflow-y-auto space-y-1.5 pt-1">
                    {surtidores.map((s, index) => (
                      <div key={index} className="flex justify-between items-center text-xs p-1.5 bg-[#131b2c] border border-[#1e293b] rounded-lg">
                        <span className="text-white truncate max-w-[120px]">👤 {s.nombre ? s.nombre : s}</span>
                        <button onClick={() => eliminarSurtidor(index)} className="text-rose-500 hover:text-rose-400 text-[10px] font-bold shrink-0">Quitar</button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 2. AUDITORES */}
                <div className="bg-[#0b0f19] p-4 rounded-xl border border-[#1e293b] space-y-3">
                  <h4 className="text-[10px] font-black text-slate-300 uppercase tracking-widest">📋 Altas (Auditores)</h4>
                  <div className="flex space-x-2">
                    <input type="text" value={nuevoAuditor} onChange={(e) => setNuevoAuditor(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleAgregarAuditor()} placeholder="Nombre..." className="flex-1 w-full bg-[#131b2c] border border-slate-700 rounded-lg p-2 text-xs text-white focus:outline-none focus:border-slate-500 transition" />
                    <input type="password" maxLength={4} value={nuevoPinAuditor} onChange={(e) => setNuevoPinAuditor(e.target.value.replace(/\D/g, ''))} onKeyDown={(e) => e.key === 'Enter' && handleAgregarAuditor()} placeholder="PIN" className="w-12 sm:w-16 bg-[#131b2c] border border-slate-700 rounded-lg p-2 text-xs text-white text-center focus:outline-none focus:border-[#00f0b5] transition" />
                    <button onClick={handleAgregarAuditor} className="bg-slate-700 hover:bg-slate-600 text-white font-bold px-3 py-2 rounded-lg text-[10px] transition">+</button>
                  </div>
                  <div className="max-h-24 overflow-y-auto space-y-1.5 pt-1">
                    {auditores.map((a, index) => (
                      <div key={index} className="flex justify-between items-center text-xs p-1.5 bg-[#131b2c] border border-[#1e293b] rounded-lg">
                        <span className="text-white truncate max-w-[120px]">🛡️ {a.nombre ? a.nombre : a}</span>
                        <button onClick={() => eliminarAuditor(index)} className="text-rose-500 hover:text-rose-400 text-[10px] font-bold shrink-0">Quitar</button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 3. CHOFERES */}
                <div className="bg-[#0b0f19] p-4 rounded-xl border border-violet-500/30 space-y-3 shadow-[0_0_10px_rgba(139,92,246,0.05)]">
                  <h4 className="text-[10px] font-black text-violet-400 uppercase tracking-widest">🚐 Altas (Choferes)</h4>
                  <div className="flex space-x-2">
                    <input type="text" value={nuevoChofer} onChange={(e) => setNuevoChofer(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleAgregarChofer()} placeholder="Nombre..." className="flex-1 w-full bg-[#131b2c] border border-slate-700 rounded-lg p-2 text-xs text-white focus:outline-none focus:border-violet-500 transition" />
                    <input type="password" maxLength={4} value={nuevoPinChofer} onChange={(e) => setNuevoPinChofer(e.target.value.replace(/\D/g, ''))} onKeyDown={(e) => e.key === 'Enter' && handleAgregarChofer()} placeholder="PIN" className="w-12 sm:w-16 bg-[#131b2c] border border-slate-700 rounded-lg p-2 text-xs text-white text-center focus:outline-none focus:border-violet-500 transition" />
                    <button onClick={handleAgregarChofer} className="bg-violet-700 hover:bg-violet-600 text-white font-bold px-3 py-2 rounded-lg text-[10px] transition">+</button>
                  </div>
                  <div className="max-h-24 overflow-y-auto space-y-1.5 pt-1">
                    {choferes.map((c, index) => (
                      <div key={index} className="flex justify-between items-center text-xs p-1.5 bg-[#131b2c] border border-[#1e293b] rounded-lg">
                        <span className="text-white truncate max-w-[120px]">🚐 {c.nombre ? c.nombre : c}</span>
                        <button onClick={() => eliminarChofer(index)} className="text-rose-500 hover:text-rose-400 text-[10px] font-bold shrink-0">Quitar</button>
                      </div>
                    ))}
                  </div>
                </div>

              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-[#1e293b] shrink-0">
              <button onClick={() => setShowPersonalModal(false)} className="w-full bg-slate-800 hover:bg-slate-700 text-white font-bold py-3 rounded-xl transition text-xs shadow-lg border border-slate-700">Cerrar Centro de Control</button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}