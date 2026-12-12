'use client';
import { useState, useRef, useEffect } from 'react';
import { useAuditoriaController } from '../../controllers/useAuditoriaController';
import { auditoresList } from '../../models/LogisticaModel';

export default function AuditoriaView() {
  const [isMounted, setIsMounted] = useState(false);

  // ==========================================
  // ESTADOS DE LOGIN (AUDITOR + PIN)
  // ==========================================
  const [auditorActual, setAuditorActual] = useState('');
  const [auditorSeleccionadoTemp, setAuditorSeleccionadoTemp] = useState('');
  const [pinIngresado, setPinIngresado] = useState('');
  const [errorLogin, setErrorLogin] = useState('');
  const [listaAuditores, setListaAuditores] = useState([]);

  useEffect(() => {
    setIsMounted(true);

    const cargarAuditores = async () => {
      try {
        const res = await fetch('/api/personal', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.auditores) && data.auditores.length > 0) {
            setListaAuditores(data.auditores);
            return;
          }
        }
        setListaAuditores(auditoresList);
      } catch (e) {
        console.error('Error cargando auditores desde Supabase:', e);
        setListaAuditores(auditoresList);
      }
    };

    cargarAuditores();
    const interval = setInterval(() => {
      if (!auditorActual) cargarAuditores();
    }, 3000);

    return () => clearInterval(interval);
  }, [auditorActual]);

  const handleLogin = (e) => {
    e.preventDefault();
    if (!auditorSeleccionadoTemp || !pinIngresado) {
      setErrorLogin('Selecciona tu usuario y escribe tu PIN');
      return;
    }

    const auditorEncontrado = listaAuditores.find(
      (a) => (typeof a === 'string' ? a : a.nombre) === auditorSeleccionadoTemp
    );

    const pinCorrecto =
      typeof auditorEncontrado === 'object' && auditorEncontrado?.pin
        ? auditorEncontrado.pin
        : '0000';

    if (pinIngresado === pinCorrecto) {
      setAuditorActual(auditorSeleccionadoTemp);
      setErrorLogin('');
    } else {
      setErrorLogin('PIN incorrecto. Intenta de nuevo.');
      setPinIngresado('');
    }
  };

  // ==========================================
  // ESTADOS DEL MÓDULO DE AUDITORÍA
  // ==========================================
  const [folioActivo, setFolioActivo] = useState('FOL-2026-001');
  const {
    foliosList,
    itemsActivos,
    auditadosCount,
    currentItem,
    duplicateError,
    activeTimer,
    surtidorTimerDisplay,
    auditorTimerDisplay,
    breakTimerDisplay,
    isBreakActive,
    breakCounts,
    startBreak,
    endBreak,
    cajaRoja,
    asignarCajaRoja,
    cerrarCajaRoja,
    iniciarAuditoriaFisica,
    detenerAmbosRelojes,
    handleScanCode,
    handleConfirmCantidad,
    incidenciasGlobales,
    auditadosActivos,
    revertirAuditoria,
  } = useAuditoriaController(folioActivo);

  const [inputCant, setInputCant] = useState('');
  const [showCajaModal, setShowCajaModal] = useState(false);
  const [activeTab, setActiveTab] = useState('AUDITORIA');
  const [showBreakModal, setShowBreakModal] = useState(false);
  const [pendingBreakType, setPendingBreakType] = useState('');
  const endBreakInputRef = useRef(null);

  const [detalleSurtidorModal, setDetalleSurtidorModal] = useState(null);
  const [ocultarAlerta, setOcultarAlerta] = useState(false);
  const [showModificarModal, setShowModificarModal] = useState(false);

  useEffect(() => {
    if (duplicateError) setOcultarAlerta(false);
  }, [duplicateError]);

  // EFECTO PARA ATAJOS DE TECLADO (F12 Y F7)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'F12') {
        e.preventDefault();
        setOcultarAlerta(true);
      }
      if (e.key === 'F7') {
        e.preventDefault();
        setShowModificarModal(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (isBreakActive && endBreakInputRef.current) endBreakInputRef.current.focus();
  }, [isBreakActive]);

  const handleRequestBreak = (type) => {
    if (type === 'BAÑO' && breakCounts.bano >= 3) return;
    if (type === 'COMIDA' && breakCounts.comida >= 1) return;
    setPendingBreakType(type);
    setShowBreakModal(true);
  };

  const confirmStartBreak = (e) => {
    if (e.key === 'Enter') {
      setShowBreakModal(false);
      startBreak(pendingBreakType);
    }
  };

  const confirmEndBreak = (e) => {
    if (e.key === 'Enter') {
      endBreak();
      e.target.value = '';
    }
  };

  const onScanCode = (e) => {
    if (e.key === 'Enter') {
      if (handleScanCode(e.target.value)) {
        e.target.value = '';
        setTimeout(() => document.getElementById('inputCantAuditor')?.focus(), 100);
      } else {
        e.target.value = '';
      }
    }
  };

  const onConfirmCant = (e) => {
    if (e.key === 'Enter') {
      if (handleConfirmCantidad(inputCant)) {
        setInputCant('');
        setTimeout(() => document.getElementById('inputScanAuditor')?.focus(), 100);
      }
    }
  };

  const handleScanCajaRoja = (e) => {
    if (e.key === 'Enter' && e.target.value.trim() !== '') {
      asignarCajaRoja(e.target.value.trim());
      setShowCajaModal(false);
      setTimeout(() => document.getElementById('inputScanAuditor')?.focus(), 100);
    }
  };

  const handleAprobarPedido = () => {
    if (cajaRoja) cerrarCajaRoja();
    detenerAmbosRelojes();
    alert('¡Pedido Aprobado Exitosamente! Se han detenido oficialmente los relojes.');
  };

  if (!isMounted) {
    return (
      <div className="flex-1 flex bg-[#0b0f19] h-screen items-center justify-center text-[#00f0b5] font-black animate-pulse">
        Cargando módulo de auditoría...
      </div>
    );
  }

  // ==========================================
  // PANTALLA DE LOGIN
  // ==========================================
  if (!auditorActual) {
    return (
      <div className="flex-1 flex flex-col bg-[#0b0f19] h-screen items-center justify-center p-4">
        <form
          onSubmit={handleLogin}
          className="bg-[#131b2c] border border-amber-500/50 rounded-2xl p-8 max-w-sm w-full shadow-2xl text-center"
        >
          <div className="text-6xl mb-4">🛡️</div>
          <h2 className="text-2xl font-black text-white mb-2">Acceso a Auditoría</h2>
          <p className="text-sm text-slate-400 mb-6">Identifícate para validar pedidos.</p>

          <select
            value={auditorSeleccionadoTemp}
            onChange={(e) => {
              setAuditorSeleccionadoTemp(e.target.value);
              setErrorLogin('');
            }}
            className="w-full bg-[#0b0f19] border-2 border-slate-700 rounded-xl p-4 text-white font-bold focus:outline-none focus:border-amber-400 transition appearance-none text-center cursor-pointer mb-4"
          >
            <option value="">-- Selecciona tu nombre --</option>
            {listaAuditores.map((a, idx) => (
              <option key={idx} value={typeof a === 'string' ? a : a.nombre}>
                {typeof a === 'string' ? a : a.nombre}
              </option>
            ))}
          </select>

          {auditorSeleccionadoTemp && (
            <div className="mb-6 animate-in fade-in zoom-in duration-300">
              <input
                type="password"
                maxLength={4}
                value={pinIngresado}
                onChange={(e) => setPinIngresado(e.target.value.replace(/\D/g, ''))}
                placeholder="Ingresa tu PIN"
                className="w-full bg-[#0b0f19] border-2 border-slate-700 rounded-xl p-4 text-white font-mono text-2xl text-center tracking-widest focus:outline-none focus:border-amber-400 transition shadow-inner"
              />
            </div>
          )}

          {errorLogin && (
            <div className="mb-4 text-rose-400 font-bold text-xs bg-rose-600/20 p-2 rounded animate-pulse">
              {errorLogin}
            </div>
          )}

          <button
            type="submit"
            disabled={!auditorSeleccionadoTemp || pinIngresado.length === 0}
            className="w-full bg-amber-500 hover:bg-amber-400 disabled:bg-slate-700 disabled:text-slate-500 text-slate-900 font-black rounded-xl p-4 transition shadow-lg"
          >
            INGRESAR AL MÓDULO
          </button>
        </form>
      </div>
    );
  }

  // ==========================================
  // PANTALLA PRINCIPAL
  // ==========================================
  const sucursalActiva =
    itemsActivos.length > 0 ? itemsActivos[0].sucursal || 'TCP MATRIZ' : 'TCP MATRIZ';

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-[#0b0f19] h-screen font-sans text-white relative">
      {duplicateError && !ocultarAlerta && (
        <div className="fixed inset-0 bg-rose-950/95 z-50 flex flex-col items-center justify-center p-8 text-center animate-in fade-in duration-200">
          <div className="text-9xl mb-6 animate-bounce">⚠️</div>
          <h1 className="text-5xl font-black text-white uppercase tracking-wider mb-4">
            ¡ALERTA CRÍTICA DE AUDITORÍA!
          </h1>
          <p className="text-3xl font-bold text-rose-300 max-w-4xl bg-rose-900/40 p-6 rounded-2xl border-4 border-rose-500 shadow-2xl mb-8">
            {duplicateError}
          </p>
          <div className="bg-slate-900 border-2 border-amber-400 px-8 py-4 rounded-xl text-amber-300 font-mono text-xl font-bold shadow-lg">
            Presiona la tecla{' '}
            <span className="text-white bg-slate-800 px-3 py-1 rounded border border-amber-500">
              F12
            </span>{' '}
            en tu teclado para cerrar esta alerta.
          </div>
        </div>
      )}

      <nav className="p-1 bg-[#0b0f19] shrink-0 border-b border-[#1e293b]">
        <div className="grid grid-cols-5 gap-1 max-w-6xl mx-auto">
          <button
            onClick={() => setActiveTab('AUDITORIA')}
            className={`rounded py-1 px-1 text-[8px] sm:text-[9px] font-black transition-all shadow flex flex-col items-center justify-center ${
              activeTab === 'AUDITORIA'
                ? 'bg-[#00d69f] text-[#020617]'
                : 'bg-[#131b2c] text-slate-400 border border-[#1e293b]'
            }`}
          >
            <span className="text-base sm:text-lg mb-0.5">📦</span> AUDITORÍA
          </button>
          <button
            onClick={() => setActiveTab('MONITOR')}
            className={`rounded py-1 px-1 text-[8px] sm:text-[9px] font-black transition-all shadow flex flex-col items-center justify-center ${
              activeTab === 'MONITOR'
                ? 'bg-[#00d69f] text-[#020617]'
                : 'bg-[#131b2c] text-slate-400 border border-[#1e293b]'
            }`}
          >
            <span className="text-base sm:text-lg mb-0.5">⏱️</span> SURTIDORES
          </button>
          <button
            onClick={() => setActiveTab('AUDITADOS')}
            className={`rounded py-1 px-1 text-[8px] sm:text-[9px] font-black transition-all shadow flex flex-col items-center justify-center ${
              activeTab === 'AUDITADOS'
                ? 'bg-[#00d69f] text-[#020617]'
                : 'bg-[#131b2c] text-slate-400 border border-[#1e293b]'
            }`}
          >
            <span className="text-base sm:text-lg mb-0.5">✔️</span> REVISADOS
          </button>
          <button
            onClick={() => setActiveTab('INCIDENCIAS')}
            className={`rounded py-1 px-1 text-[8px] sm:text-[9px] font-black transition-all shadow flex flex-col items-center justify-center ${
              activeTab === 'INCIDENCIAS'
                ? 'bg-[#00d69f] text-[#020617]'
                : 'bg-[#131b2c] text-slate-400 border border-[#1e293b]'
            }`}
          >
            <span className="text-base sm:text-lg mb-0.5">⚠️</span> INCIDENCIAS
          </button>
          <button
            onClick={() => setActiveTab('BREAK')}
            className={`rounded py-1 px-1 text-[8px] sm:text-[9px] font-black transition-all shadow flex flex-col items-center justify-center ${
              activeTab === 'BREAK'
                ? 'bg-amber-500 text-[#020617]'
                : 'bg-[#131b2c] text-amber-500 border border-[#1e293b]'
            }`}
          >
            <span className="text-base sm:text-lg mb-0.5">☕</span> BREAK
          </button>
        </div>
      </nav>

      <main className="flex-1 overflow-hidden relative p-4 max-w-6xl mx-auto w-full flex flex-col min-h-0 gap-4">
        {activeTab === 'AUDITORIA' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 h-full min-h-0 w-full">
            <div className="bg-[#131b2c] border border-[#1e293b] rounded-2xl p-4 flex flex-col shadow-xl min-h-0">
              <div className="flex justify-between items-center mb-3">
                <h3 className="text-sm font-black text-white uppercase flex items-center">
                  <span className="text-amber-400 mr-2 text-lg">📋</span> Pedidos por Surtidor
                </h3>
                <span className="text-xs bg-amber-500/20 text-amber-400 font-black px-2 py-0.5 rounded font-mono">
                  {foliosList.length}
                </span>
              </div>
              <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                {foliosList.map((f) => (
                  <div
                    key={f.folio}
                    onClick={() => {
                      setFolioActivo(f.folio);
                      iniciarAuditoriaFisica();
                      setDetalleSurtidorModal(f);
                    }}
                    className={`p-3 rounded-xl border transition cursor-pointer ${
                      folioActivo === f.folio
                        ? 'bg-amber-500/20 border-amber-500/60 shadow-lg shadow-amber-900/20'
                        : 'bg-[#0b0f19] border-[#1e293b] hover:border-slate-500'
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="font-mono font-black text-white text-xs block">
                          {f.folio}{' '}
                          <span className="text-[9px] font-bold text-cyan-400 ml-1 bg-cyan-900/40 px-1 rounded">
                            {f.sucursal}
                          </span>
                        </span>
                        <span className="text-[11px] text-amber-300 font-bold mt-1 block hover:underline">
                          👤 {f.surtidor} (Ver Detalle)
                        </span>
                      </div>
                      <div className="flex flex-col items-end">
                        <span
                          className={`text-[11px] px-2 py-1 rounded font-black flex items-center ${
                            f.surtidoCount === f.totalCount
                              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                              : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                          }`}
                        >
                          {f.surtidoCount} / {f.totalCount}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="md:col-span-2 bg-[#131b2c] border border-[#1e293b] rounded-2xl p-5 flex flex-col shadow-xl min-h-0 space-y-4">
              <div className="flex justify-between items-center border-b border-[#1e293b] pb-3 shrink-0">
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold">
                    Folio Seleccionado:
                  </span>
                  <h2 className="text-xl font-black text-white font-mono">
                    {folioActivo}{' '}
                    <span className="text-sm font-bold text-cyan-400 ml-2">({sucursalActiva})</span>
                  </h2>
                </div>

                <div className="flex space-x-6">
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 uppercase font-bold">
                      Tiempo Surtidor:
                    </span>
                    <div
                      className={`text-2xl font-black font-mono transition-colors ${
                        activeTimer === 'SURTIDOR'
                          ? 'text-rose-400 animate-pulse'
                          : 'text-slate-600'
                      }`}
                    >
                      {surtidorTimerDisplay}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 uppercase font-bold">
                      Tiempo Auditor:
                    </span>
                    <div
                      className={`text-2xl font-black font-mono transition-colors ${
                        activeTimer === 'AUDITOR'
                          ? 'text-emerald-400 animate-pulse'
                          : 'text-slate-600'
                      }`}
                    >
                      {auditorTimerDisplay}
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-[#0b0f19] p-4 rounded-xl border border-[#1e293b] shrink-0 space-y-3">
                <div className="mb-3 grid grid-cols-2 gap-3">
                  {cajaRoja ? (
                    <div className="bg-rose-600/20 border-2 border-rose-500 rounded-xl p-2 flex justify-between items-center shadow-[0_0_15px_rgba(225,29,72,0.3)]">
                      <div>
                        <span className="text-rose-400 font-black text-[9px] uppercase block">
                          🔴 Caja Roja:
                        </span>
                        <div className="text-white font-mono text-base font-bold truncate max-w-[120px]">
                          {cajaRoja}
                        </div>
                      </div>
                      <button
                        onClick={cerrarCajaRoja}
                        className="bg-rose-600 hover:bg-rose-500 text-white font-black px-3 py-1.5 rounded-lg text-xs transition shadow-lg"
                      >
                        Cerrar
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setShowCajaModal(true)}
                      className="border-2 border-rose-500/40 text-rose-400 hover:bg-rose-600/20 hover:border-rose-500 font-bold rounded-xl p-2.5 flex items-center justify-center space-x-2 transition text-xs"
                    >
                      <span className="text-lg">📦</span>
                      <span>CAJA PLASTICA</span>
                    </button>
                  )}

                  <button
                    onClick={() => setShowModificarModal(true)}
                    className="border-2 border-amber-500/40 text-amber-400 hover:bg-amber-500/20 hover:border-amber-500 font-bold rounded-xl p-2.5 flex items-center justify-center space-x-2 transition text-xs shadow-lg"
                  >
                    <span className="text-lg">✏️</span>
                    <span>Corregir (F7)</span>
                  </button>
                </div>

                <div className="flex justify-between items-center">
                  <label className="block text-xs font-bold text-slate-300">
                    Escaneo y Validación Auditor (Historial de Escaneados)
                  </label>
                  <span className="text-[10px] text-slate-400 font-bold">
                    {auditadosCount}/{itemsActivos.length} Renglones Auditados
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                  <div className="md:col-span-8 relative">
                    <span className="absolute left-3 top-3 text-[10px] font-bold text-slate-500">
                      1. CÓDIGO/CLAVE:
                    </span>
                    <input
                      id="inputScanAuditor"
                      type="text"
                      onKeyDown={onScanCode}
                      disabled={activeTimer === 'STOPPED'}
                      placeholder="Escanea producto..."
                      className={`w-full border-2 rounded-xl pl-32 pr-3 py-3 text-white font-mono text-lg focus:outline-none transition ${
                        activeTimer === 'STOPPED'
                          ? 'bg-slate-900 border-slate-700 opacity-50'
                          : 'bg-[#131b2c] border-slate-700 focus:border-[#00f0b5]'
                      }`}
                      autoComplete="off"
                    />
                  </div>
                  <div className="md:col-span-4 relative">
                    <span className="absolute left-3 top-3 text-[10px] font-bold text-slate-500">
                      2. CANTIDAD:
                    </span>
                    <input
                      id="inputCantAuditor"
                      type="number"
                      value={inputCant}
                      onChange={(e) => setInputCant(e.target.value)}
                      onKeyDown={onConfirmCant}
                      disabled={!currentItem || activeTimer === 'STOPPED'}
                      placeholder="0"
                      className={`w-full border-2 rounded-xl pl-28 pr-3 py-3 text-white font-mono text-lg focus:outline-none ${
                        !currentItem || activeTimer === 'STOPPED'
                          ? 'opacity-50 bg-slate-900 border-slate-700 cursor-not-allowed'
                          : 'bg-[#131b2c] border-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.3)]'
                      }`}
                    />
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto border border-[#1e293b] rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-900 text-slate-400 uppercase font-bold sticky top-0 border-b border-[#1e293b]">
                    <tr>
                      <th className="p-3">Código</th>
                      <th className="p-3">Descripción / Contenedor</th>
                      <th className="p-3 text-center">Req.</th>
                      <th className="p-3 text-center">Auditado</th>
                      <th className="p-3 text-center">Estatus</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1e293b]">
                    {(() => {
                      const renglonesAuditados = itemsActivos.filter(
                        (p) => (p.cantAuditoria || 0) > 0
                      );

                      if (renglonesAuditados.length === 0) {
                        return (
                          <tr>
                            <td colSpan="5" className="p-6 text-center text-slate-500 font-bold">
                              Empieza a escanear. Aquí aparecerán los productos que vayas auditando
                              para que sepas dónde te quedaste.
                            </td>
                          </tr>
                        );
                      }

                      return renglonesAuditados.map((p) => {
                        const cantReq = p.cantSolicitada || 0;
                        const cantAud = p.cantAuditoria || 0;

                        let rowColorClass = 'hover:bg-slate-800/40 transition';
                        let badgeColor = 'bg-slate-800 text-slate-400';
                        let badgeText = 'Pendiente';

                        if (cantAud >= cantReq) {
                          rowColorClass = 'bg-emerald-950/30 hover:bg-emerald-900/30 transition';
                          badgeColor =
                            'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30';
                          badgeText = '✔️ Completo';
                        } else if (cantAud > 0 && cantAud < cantReq) {
                          rowColorClass = 'bg-amber-950/30 hover:bg-amber-900/30 transition';
                          badgeColor = 'bg-amber-500/20 text-amber-400 border border-amber-500/30';
                          badgeText = '⚠️ Faltante';
                        }

                        return (
                          <tr
                            key={p.clave}
                            className={`${rowColorClass} ${
                              currentItem?.clave === p.clave
                                ? 'border-l-4 border-amber-400 bg-amber-900/20'
                                : ''
                            }`}
                          >
                            <td className="p-3 font-mono font-bold text-[#00f0b5] flex items-center space-x-1">
                              {p.cajaEmpaque && (
                                <span title="En Caja Roja" className="text-base">
                                  📦
                                </span>
                              )}
                              <span>{p.clave}</span>
                            </td>
                            <td className="p-3 text-slate-300 font-medium">
                              {p.desc}
                              {p.cajaEmpaque && (
                                <span className="ml-2 px-1.5 py-0.5 bg-rose-600/20 border border-rose-500/40 text-rose-400 text-[9px] rounded font-bold whitespace-nowrap">
                                  📦 {p.cajaEmpaque}
                                </span>
                              )}
                            </td>
                            <td className="p-3 text-center font-bold text-white text-sm">
                              {cantReq}
                            </td>
                            <td className="p-3 text-center font-bold text-cyan-400 text-sm">
                              {cantAud}
                            </td>
                            <td className="p-3 text-center">
                              <span
                                className={`px-2.5 py-1 rounded text-[10px] font-bold ${badgeColor}`}
                              >
                                {badgeText}
                              </span>
                            </td>
                          </tr>
                        );
                      });
                    })()}
                  </tbody>
                </table>
              </div>

              <div className="pt-2 flex justify-end shrink-0">
                <button
                  onClick={handleAprobarPedido}
                  className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black px-6 py-3.5 rounded-xl text-sm transition flex items-center space-x-2 shadow-lg"
                >
                  <span>🚀 Aprobar Pedido y Detener Relojes</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL DE DESGLOSE POR SURTIDOR (TORRE DE CONTROL EN VIVO) */}
        {detalleSurtidorModal && (
          <div className="fixed inset-0 bg-black/85 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
            <div className="bg-[#131b2c] border-2 border-cyan-500/50 w-full max-w-4xl rounded-2xl p-6 shadow-[0_0_30px_rgba(0,240,181,0.15)] relative max-h-[90vh] flex flex-col">
              <div className="flex justify-between items-start border-b border-[#1e293b] pb-4 mb-4 shrink-0">
                <div>
                  <h3 className="text-lg font-black text-cyan-400 uppercase flex items-center mb-1">
                    <span className="text-2xl mr-2">📡</span> Monitor en Vivo:{' '}
                    {detalleSurtidorModal.surtidor}
                  </h3>
                  <p className="text-xs text-slate-400 font-bold">
                    Rastreando progreso del folio{' '}
                    <span className="text-white font-mono">{detalleSurtidorModal.folio}</span>
                  </p>
                </div>

                <div className="flex items-center space-x-6">
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 uppercase font-bold block mb-1">
                      Tiempo de Surtido:
                    </span>
                    <span className="text-2xl font-black font-mono text-emerald-400 bg-emerald-900/20 px-3 py-1 rounded-lg border border-emerald-500/30 shadow-inner">
                      {surtidorTimerDisplay}
                    </span>
                  </div>
                  <button
                    onClick={() => setDetalleSurtidorModal(null)}
                    className="text-slate-400 hover:text-white text-2xl transition bg-slate-800 hover:bg-slate-700 w-10 h-10 rounded-full flex items-center justify-center"
                  >
                    ✕
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto pr-2 border border-[#1e293b] rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-900 text-slate-400 uppercase font-bold sticky top-0 border-b border-[#1e293b]">
                    <tr>
                      <th className="p-3">Ubicación</th>
                      <th className="p-3">Clave</th>
                      <th className="p-3">Descripción</th>
                      <th className="p-3 text-center">Req.</th>
                      <th className="p-3 text-right pr-4">Estatus del Surtidor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1e293b]">
                    {itemsActivos.map((prod, idx) => {
                      let rowColor = 'hover:bg-slate-800/40';
                      let badge = 'bg-slate-800 text-slate-400 border-slate-700';
                      let label = '⏳ ESPERANDO...';
                      let opacity = 'opacity-50';

                      if (prod.estatus === 'SURTIDO') {
                        rowColor = 'bg-emerald-950/20 hover:bg-emerald-900/30';
                        badge = 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
                        label = '✔️ RECOLECTADO';
                        opacity = 'opacity-100';
                      } else if (prod.estatus === 'NO_SURTIDO') {
                        rowColor = 'bg-rose-950/20 hover:bg-rose-900/30';
                        badge = 'bg-rose-500/20 text-rose-400 border-rose-500/30';
                        label = '❌ NO ENCONTRADO';
                        opacity = 'opacity-100';
                      } else if (prod.estatus === 'ENTARIMADO') {
                        rowColor = 'bg-blue-950/20 hover:bg-blue-900/30';
                        badge = 'bg-blue-500/20 text-blue-400 border-blue-500/30';
                        label = '🧊 ENTARIMADO';
                        opacity = 'opacity-100';
                      }

                      return (
                        <tr key={idx} className={`${rowColor} transition ${opacity}`}>
                          <td className="p-3 font-mono text-cyan-400 font-bold whitespace-nowrap">
                            📍 {prod.ubicacion}
                          </td>
                          <td className="p-3 font-mono text-white">{prod.clave}</td>
                          <td className="p-3 text-slate-300 font-medium">{prod.desc}</td>
                          <td className="p-3 text-center font-black text-white">
                            {prod.cantSolicitada}
                          </td>
                          <td className="p-3 text-right pr-4">
                            <span className={`px-2.5 py-1 rounded text-[10px] font-bold border ${badge}`}>
                              {label}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 pt-3 border-t border-[#1e293b] shrink-0 flex justify-end">
                <button
                  onClick={() => setDetalleSurtidorModal(null)}
                  className="bg-slate-800 hover:bg-slate-700 text-white font-bold py-2.5 px-6 rounded-xl transition text-xs shadow-lg border border-slate-700"
                >
                  Cerrar Monitor
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PESTAÑA MONITOR */}
        {activeTab === 'MONITOR' && (
          <div className="h-full flex flex-col bg-[#131b2c] border border-[#1e293b] rounded-xl overflow-hidden shadow-lg w-full">
            <div className="p-4 border-b border-[#1e293b] bg-slate-900">
              <h2 className="text-lg font-black text-white">Surtidores en Piso</h2>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-800 text-slate-400 uppercase font-bold">
                  <tr>
                    <th className="p-3">Surtidor</th>
                    <th className="p-3">Folio</th>
                    <th className="p-3 text-center">Progreso</th>
                    <th className="p-3 text-center">Tiempo Transcurrido</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1e293b]">
                  {foliosList.map((f) => (
                    <tr key={f.folio} className="hover:bg-slate-800/40">
                      <td className="p-3 font-bold text-white">👤 {f.surtidor}</td>
                      <td className="p-3 font-mono text-cyan-400">{f.folio}</td>
                      <td className="p-3 text-center font-bold text-slate-300">
                        {f.surtidoCount} / {f.totalCount}
                      </td>
                      <td className="p-3 text-center font-mono text-emerald-400">
                        {f.folio === folioActivo ? surtidorTimerDisplay : 'En Proceso...'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* PESTAÑA AUDITADOS */}
        {activeTab === 'AUDITADOS' && (
          <div className="h-full flex flex-col bg-[#131b2c] border border-[#1e293b] rounded-xl overflow-hidden shadow-lg w-full">
            <div className="p-4 border-b border-[#1e293b] bg-slate-900 flex justify-between items-center">
              <h2 className="text-lg font-black text-white">
                ✔️ Artículos Auditados ({folioActivo})
              </h2>
              <span className="text-xs text-emerald-400 font-bold">
                {auditadosActivos.length} Renglones
              </span>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-800 text-slate-400 uppercase font-bold">
                  <tr>
                    <th className="p-3">Código</th>
                    <th className="p-3">Descripción</th>
                    <th className="p-3 text-center">Cant.</th>
                    <th className="p-3 text-center">Caja Roja</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1e293b]">
                  {auditadosActivos.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="p-4 text-center text-slate-500">
                        Ningún artículo auditado aún.
                      </td>
                    </tr>
                  ) : null}
                  {auditadosActivos.map((p) => (
                    <tr key={p.clave} className="hover:bg-slate-800/40">
                      <td className="p-3 font-mono font-bold text-[#00f0b5]">{p.clave}</td>
                      <td className="p-3 text-slate-300">{p.desc}</td>
                      <td className="p-3 text-center font-mono text-emerald-400 font-bold">
                        {p.cantAuditoria}
                      </td>
                      <td className="p-3 text-center">
                        {p.cajaEmpaque ? `📦 ${p.cajaEmpaque}` : '--'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* PESTAÑA INCIDENCIAS */}
        {activeTab === 'INCIDENCIAS' && (
          <div className="h-full flex flex-col bg-[#131b2c] border border-[#1e293b] rounded-xl overflow-hidden shadow-lg w-full">
            <div className="p-4 border-b border-[#1e293b] bg-slate-900 flex justify-between items-center">
              <h2 className="text-lg font-black text-white">⚠️ Incidencias Globales</h2>
              <span className="text-xs text-amber-400 font-bold">
                {incidenciasGlobales.length} Reportadas
              </span>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-800 text-slate-400 uppercase font-bold">
                  <tr>
                    <th className="p-3">Folio</th>
                    <th className="p-3">Surtidor</th>
                    <th className="p-3">Código / Producto</th>
                    <th className="p-3 text-right">Estatus</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1e293b]">
                  {incidenciasGlobales.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="p-4 text-center text-slate-500">
                        Sin incidencias reportadas.
                      </td>
                    </tr>
                  ) : null}
                  {incidenciasGlobales.map((p) => (
                    <tr key={p.clave + p.folio} className="hover:bg-slate-800/40">
                      <td className="p-3 font-mono text-cyan-400">{p.folio}</td>
                      <td className="p-3 font-bold text-white">
                        👤 {p.surtidorReal || 'Desconocido'}
                      </td>
                      <td className="p-3">
                        <span className="block font-mono text-amber-400">{p.clave}</span>
                        <span className="text-xs text-slate-400">{p.desc}</span>
                      </td>
                      <td className="p-3 text-right font-bold text-rose-400">{p.estatus}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* PESTAÑA BREAK */}
        {activeTab === 'BREAK' && (
          <div className="h-full flex flex-col justify-center items-center w-full">
            <div className="bg-[#131b2c] border border-[#1e293b] rounded-xl p-6 max-w-sm w-full shadow-2xl text-center">
              <h2 className="text-2xl font-black text-white mb-6">Descansos del Auditor</h2>

              <button
                onClick={() => handleRequestBreak('BAÑO')}
                disabled={breakCounts.bano >= 3}
                className="w-full border font-bold py-4 rounded-lg mb-4 text-base transition bg-[#0b0f19] border-slate-700 hover:border-cyan-500 disabled:opacity-50 disabled:border-rose-900/50 disabled:cursor-not-allowed text-white"
              >
                Baño (5 min) • Disponibles: {3 - breakCounts.bano}
              </button>

              <button
                onClick={() => handleRequestBreak('COMIDA')}
                disabled={breakCounts.comida >= 1}
                className="w-full border font-bold py-4 rounded-lg text-base transition bg-[#0b0f19] border-slate-700 hover:border-amber-500 disabled:opacity-50 disabled:border-rose-900/50 disabled:cursor-not-allowed text-white"
              >
                Comida (30 min) • Disponibles: {1 - breakCounts.comida}
              </button>
            </div>
          </div>
        )}
      </main>

      {/* MODALES DE ACCIÓN RÁPIDA (CAJA ROJA Y CORREGIR) */}
      {showCajaModal && (
        <div className="fixed inset-0 bg-black/85 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
          <div className="bg-[#131b2c] border-2 border-rose-500 w-full max-w-sm rounded-2xl p-6 shadow-2xl text-center relative">
            <button
              onClick={() => setShowCajaModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white text-xl"
            >
              ✕
            </button>
            <div className="text-5xl mb-3">📦</div>
            <h3 className="text-xl font-black text-rose-400 uppercase mb-2">CAJA PLASTICA</h3>
            <input
              type="text"
              autoFocus
              onKeyDown={handleScanCajaRoja}
              className="w-full bg-[#0b0f19] border-2 border-rose-500 rounded-xl p-4 text-center text-white font-mono text-xl focus:outline-none"
              placeholder="Escanea código de caja..."
              autoComplete="off"
            />
          </div>
        </div>
      )}

      {/* MODAL: CORREGIR AUDITADO */}
      {showModificarModal && (
        <div className="fixed inset-0 bg-black/85 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
          <div className="bg-[#131b2c] border-2 border-amber-500 w-full max-w-3xl rounded-2xl p-6 shadow-2xl relative flex flex-col max-h-[85vh]">
            <div className="flex justify-between items-center border-b border-[#1e293b] pb-3 mb-4 shrink-0">
              <h3 className="text-lg font-black text-amber-400 uppercase flex items-center">
                <span className="mr-2 text-2xl">✏️</span> Corregir Auditoría
              </h3>
              <button
                onClick={() => setShowModificarModal(false)}
                className="text-slate-400 hover:text-white text-xl transition"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-slate-400 mb-4 font-bold">
              Selecciona el producto que deseas "Deshacer" para volver a escanearlo desde cero.
            </p>

            <div className="flex-1 overflow-y-auto border border-[#1e293b] rounded-xl mb-4">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-900 text-slate-400 uppercase font-bold sticky top-0">
                  <tr>
                    <th className="p-3">Código</th>
                    <th className="p-3">Descripción</th>
                    <th className="p-3 text-center">Auditado</th>
                    <th className="p-3 text-center">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1e293b]">
                  {auditadosActivos.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="p-6 text-center text-slate-500 font-bold">
                        No hay productos auditados para corregir.
                      </td>
                    </tr>
                  ) : null}
                  {auditadosActivos.map((p) => (
                    <tr key={p.clave} className="hover:bg-slate-800/40">
                      <td className="p-3 font-mono font-bold text-cyan-400">{p.clave}</td>
                      <td className="p-3 text-slate-300">{p.desc}</td>
                      <td className="p-3 text-center font-bold text-white text-sm">
                        {p.cantAuditoria}
                      </td>
                      <td className="p-3 text-center">
                        <button
                          onClick={() => {
                            revertirAuditoria(p.clave);
                            if (auditadosActivos.length <= 1) setShowModificarModal(false);
                          }}
                          className="bg-rose-500/20 hover:bg-rose-500/40 border border-rose-500/40 text-rose-400 px-4 py-2 rounded-lg font-bold transition shadow"
                        >
                          Deshacer
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="pt-2 shrink-0 flex justify-end">
              <button
                onClick={() => setShowModificarModal(false)}
                className="bg-slate-800 hover:bg-slate-700 text-white font-bold py-2.5 px-6 rounded-xl transition text-xs shadow border border-slate-700"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {showBreakModal && (
        <div className="fixed inset-0 bg-black/85 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
          <div className="bg-[#131b2c] border-2 border-amber-500 w-full max-w-sm rounded-2xl p-6 shadow-2xl text-center relative">
            <button
              onClick={() => setShowBreakModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white text-xl"
            >
              ✕
            </button>
            <h3 className="text-xl font-black text-white uppercase mb-2">Autorizar Descanso</h3>
            <input
              type="text"
              autoFocus
              onKeyDown={confirmStartBreak}
              className="w-full bg-[#0b0f19] border-2 border-amber-500 rounded-xl p-3 text-center text-white font-mono text-lg focus:outline-none"
              placeholder="Escanea código..."
              autoComplete="off"
            />
          </div>
        </div>
      )}

      {isBreakActive && (
        <div className="fixed inset-0 bg-slate-950/95 backdrop-blur-md flex flex-col items-center justify-center z-50 p-4">
          <h2 className="text-3xl font-black text-white uppercase tracking-wider mb-2">
            EN DESCANSO
          </h2>
          <div className="text-7xl font-black font-mono text-[#00f0b5] tracking-widest mb-10">
            {breakTimerDisplay}
          </div>
          <input
            type="text"
            ref={endBreakInputRef}
            onKeyDown={confirmEndBreak}
            className="w-full max-w-sm bg-[#0b0f19] border border-[#00f0b5] rounded-xl p-4 text-center text-white font-mono text-xl focus:outline-none"
            placeholder="Escanea código para volver..."
            autoComplete="off"
          />
        </div>
      )}
    </div>
  );
}