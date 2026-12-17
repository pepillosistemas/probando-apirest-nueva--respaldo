'use client';
import { useState, useEffect, useRef } from 'react';
import { useSurtidorController } from '../../controllers/useSurtidorController';
import { surtidoresList } from '../../models/LogisticaModel';

export default function SurtidorView() {
  const [isMounted, setIsMounted] = useState(false);

  // ESTADOS PARA INGRESO CON PIN
  const [surtidorActual, setSurtidorActual] = useState('');
  const [surtidorSeleccionadoTemp, setSurtidorSeleccionadoTemp] = useState('');
  const [pinIngresado, setPinIngresado] = useState('');
  const [errorLogin, setErrorLogin] = useState('');
  const [listaSurtidores, setListaSurtidores] = useState([]);

  // TECLADO OCULTO POR DEFECTO (solo aparece si activan el botón)
  const [tecladoActivo, setTecladoActivo] = useState(false);

  const ubiInputRef = useRef(null);
  const codInputRef = useRef(null);
  const cantInputRef = useRef(null);
  const scanTimeoutRef = useRef(null);

  useEffect(() => {
    setIsMounted(true);

    const cargarSurtidores = async () => {
      try {
        const res = await fetch('/api/personal', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.surtidores) && data.surtidores.length > 0) {
            setListaSurtidores(data.surtidores);
            return;
          }
        }
        setListaSurtidores(surtidoresList);
      } catch (e) {
        console.error('Error cargando surtidores desde Supabase:', e);
        setListaSurtidores(surtidoresList);
      }
    };

    cargarSurtidores();
    const interval = setInterval(() => {
      if (!surtidorActual) cargarSurtidores();
    }, 3000);

    return () => {
      clearInterval(interval);
      if (scanTimeoutRef.current) clearTimeout(scanTimeoutRef.current);
    };
  }, [surtidorActual]);

  const handleLogin = (e) => {
    e.preventDefault();
    if (!surtidorSeleccionadoTemp || !pinIngresado) {
      setErrorLogin('Selecciona tu usuario y escribe tu PIN');
      return;
    }

    const surtidorEncontrado = listaSurtidores.find(
      (s) => (typeof s === 'string' ? s : s.nombre) === surtidorSeleccionadoTemp
    );

    const pinCorrecto =
      typeof surtidorEncontrado === 'object' && surtidorEncontrado?.pin
        ? surtidorEncontrado.pin
        : '0000';

    if (pinIngresado === pinCorrecto) {
      setSurtidorActual(surtidorSeleccionadoTemp);
      setErrorLogin('');
    } else {
      setErrorLogin('PIN incorrecto. Intenta de nuevo.');
      setPinIngresado('');
    }
  };

  const {
    misProductosAsignados,
    folioActivo,
    currentItem,
    errorMsg,
    timerDisplay,
    breakTimerDisplay,
    isBreakActive,
    breakCounts,
    startBreak,
    endBreak,
    handleScanUbicacion,
    handleScanCodigo,
    marcarIncidencia,
    revertirIncidencia,
  } = useSurtidorController(surtidorActual);

  const [activeTab, setActiveTab] = useState('SURTIDO');
  const [ubiDisabled, setUbiDisabled] = useState(false);
  const [codDisabled, setCodDisabled] = useState(true);

  // ESTADOS PARA PEDIR CÓDIGO ANTES DEL DESCANSO
  const [showBreakModal, setShowBreakModal] = useState(false);
  const [pendingBreakType, setPendingBreakType] = useState('');
  const endBreakInputRef = useRef(null);

  // Enfocar automáticamente UBICACIÓN o CÓDIGO según corresponda
  useEffect(() => {
    if (
      surtidorActual &&
      activeTab === 'SURTIDO' &&
      currentItem &&
      !isBreakActive &&
      !showBreakModal
    ) {
      if (!ubiDisabled) {
        setTimeout(() => ubiInputRef.current?.focus(), 80);
      } else if (!codDisabled) {
        setTimeout(() => codInputRef.current?.focus(), 80);
      }
    }
  }, [surtidorActual, activeTab, currentItem, ubiDisabled, codDisabled, isBreakActive, showBreakModal]);

  // Enfocar automáticamente el input cuando sale la pantalla gigante negra
  useEffect(() => {
    if (isBreakActive && endBreakInputRef.current) endBreakInputRef.current.focus();
  }, [isBreakActive]);

  const procesarUbicacion = (valor) => {
    const limpio = String(valor || '').trim();
    if (!limpio) return;
    if (handleScanUbicacion(limpio)) {
      setUbiDisabled(true);
      setCodDisabled(false);
      setTimeout(() => codInputRef.current?.focus(), 80);
    } else if (ubiInputRef.current) {
      ubiInputRef.current.value = '';
    }
  };

  const procesarCodigo = (valor) => {
    const limpio = String(valor || '').trim();
    if (!limpio) return;
    if (handleScanCodigo(limpio)) {
      setUbiDisabled(false);
      setCodDisabled(true);
      if (codInputRef.current) codInputRef.current.value = '';
      if (ubiInputRef.current) ubiInputRef.current.value = '';
      setTimeout(() => ubiInputRef.current?.focus(), 80);
    } else if (codInputRef.current) {
      codInputRef.current.value = '';
    }
  };

  const programarAutoEscaneo = (valor, callback) => {
    if (scanTimeoutRef.current) clearTimeout(scanTimeoutRef.current);
    if (!valor.trim()) return;
    scanTimeoutRef.current = setTimeout(() => {
      callback(valor);
    }, 250);
  };

  const onScanUbiKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      if (scanTimeoutRef.current) clearTimeout(scanTimeoutRef.current);
      procesarUbicacion(e.currentTarget.value);
    }
  };

  const onScanUbiChange = (e) => {
    if (!tecladoActivo) {
      programarAutoEscaneo(e.target.value, procesarUbicacion);
    }
  };

  const onScanCodKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      if (scanTimeoutRef.current) clearTimeout(scanTimeoutRef.current);
      procesarCodigo(e.currentTarget.value);
    }
  };

  const onScanCodChange = (e) => {
    if (!tecladoActivo) {
      programarAutoEscaneo(e.target.value, procesarCodigo);
    }
  };

  const handleMarcarIncidencia = (tipo) => {
    marcarIncidencia(tipo);
    setUbiDisabled(false);
    setCodDisabled(true);
    setTimeout(() => {
      if (ubiInputRef.current) {
        ubiInputRef.current.value = '';
        ubiInputRef.current.focus();
      }
      if (codInputRef.current) {
        codInputRef.current.value = '';
      }
    }, 100);
  };

  const handleRevertirIncidencia = (clave) => {
    revertirIncidencia(clave);
    setActiveTab('SURTIDO');
    setUbiDisabled(false);
    setCodDisabled(true);
    setTimeout(() => {
      if (ubiInputRef.current) {
        ubiInputRef.current.value = '';
        ubiInputRef.current.focus();
      }
    }, 100);
  };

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
      setActiveTab('SURTIDO');
      setTimeout(() => ubiInputRef.current?.focus(), 100);
    }
  };

  if (!isMounted) {
    return (
      <div className="flex-1 flex bg-[#0b0f19] h-screen items-center justify-center text-[#00f0b5] font-black animate-pulse">
        Cargando terminal...
      </div>
    );
  }

  if (!surtidorActual) {
    return (
      <div className="flex-1 flex flex-col bg-[#0b0f19] h-screen items-center justify-center p-4">
        <form
          onSubmit={handleLogin}
          className="bg-[#131b2c] border border-[#1e293b] rounded-2xl p-8 max-w-sm w-full shadow-2xl text-center"
        >
          <div className="text-6xl mb-4">🛒</div>
          <h2 className="text-2xl font-black text-white mb-2">Acceso a Terminal</h2>
          <p className="text-sm text-slate-400 mb-6">Inicia sesión para ver tus pedidos.</p>

          <select
            value={surtidorSeleccionadoTemp}
            onChange={(e) => {
              setSurtidorSeleccionadoTemp(e.target.value);
              setErrorLogin('');
            }}
            className="w-full bg-[#0b0f19] border-2 border-slate-700 rounded-xl p-4 text-white font-bold focus:outline-none focus:border-[#00f0b5] transition appearance-none text-center cursor-pointer mb-4"
          >
            <option value="">-- Selecciona tu nombre --</option>
            {listaSurtidores.map((s, idx) => (
              <option key={idx} value={typeof s === 'string' ? s : s.nombre}>
                {typeof s === 'string' ? s : s.nombre}
              </option>
            ))}
          </select>

          {surtidorSeleccionadoTemp && (
            <div className="mb-6 animate-in fade-in zoom-in duration-300">
              <input
                type="password"
                maxLength={4}
                value={pinIngresado}
                onChange={(e) => setPinIngresado(e.target.value.replace(/\D/g, ''))}
                placeholder="Ingresa tu PIN"
                className="w-full bg-[#0b0f19] border-2 border-slate-700 rounded-xl p-4 text-white font-mono text-2xl text-center tracking-widest focus:outline-none focus:border-[#00f0b5] transition shadow-inner"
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
            disabled={!surtidorSeleccionadoTemp || pinIngresado.length === 0}
            className="w-full bg-[#00f0b5] hover:bg-[#00d69f] disabled:bg-slate-700 disabled:text-slate-500 text-slate-900 font-black rounded-xl p-4 transition shadow-lg"
          >
            INGRESAR A TERMINAL
          </button>
        </form>
      </div>
    );
  }

  const incidencias = misProductosAsignados.filter(
    (p) => p.folio === folioActivo && (p.estatus === 'NO_SURTIDO' || p.estatus === 'ENTARIMADO')
  );
  const surtidos = misProductosAsignados.filter(
    (p) => p.folio === folioActivo && p.estatus === 'SURTIDO'
  );

  const primerProducto = misProductosAsignados.find((p) => p.folio === folioActivo);
  const sucursalActiva = currentItem?.sucursal || primerProducto?.sucursal || 'TCP MATRIZ';

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-[#0b0f19] h-screen font-sans text-white relative">
      <div className="bg-[#131b2c] px-3 py-2 flex justify-between items-center shrink-0 border-b border-[#1e293b]">
        <div className="flex items-center space-x-2">
          <span className="bg-[#00f0b5]/20 text-[#00f0b5] p-1.5 rounded-lg text-sm">📦</span>
          <div>
            <div className="text-[10px] text-slate-400 font-bold uppercase leading-none">
              Pedido Activo • <span className="text-cyan-400">{sucursalActiva}</span>
            </div>
            <div className="font-black text-white text-sm truncate">
              {folioActivo || 'Esperando Asignación...'}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setTecladoActivo((prev) => !prev);
            setTimeout(() => {
              if (!ubiDisabled) ubiInputRef.current?.focus();
              else if (!codDisabled) codInputRef.current?.focus();
            }, 60);
          }}
          className={`px-2.5 py-1.5 rounded-lg text-[10px] font-black border transition ${
            tecladoActivo
              ? 'bg-amber-500 text-slate-950 border-amber-400'
              : 'bg-slate-800 text-slate-300 border-slate-700'
          }`}
        >
          ⌨️ {tecladoActivo ? 'Teclado ON' : 'Teclado OFF'}
        </button>
      </div>

      <nav className="p-1.5 bg-[#0b0f19] shrink-0 border-b border-[#1e293b]">
        <div className="grid grid-cols-4 gap-1 max-w-3xl mx-auto">
          <button
            onClick={() => setActiveTab('SURTIDO')}
            className={`rounded py-1.5 px-1 text-[9px] font-black transition-all shadow flex flex-col items-center justify-center ${
              activeTab === 'SURTIDO'
                ? 'bg-[#00d69f] text-[#020617]'
                : 'bg-[#131b2c] text-slate-400 border border-[#1e293b]'
            }`}
          >
            <span className="text-xl mb-0.5">📝</span> PEDIDO
          </button>
          <button
            onClick={() => setActiveTab('SURTIDOS')}
            className={`rounded py-1.5 px-1 text-[9px] font-black transition-all shadow flex flex-col items-center justify-center ${
              activeTab === 'SURTIDOS'
                ? 'bg-[#00d69f] text-[#020617]'
                : 'bg-[#131b2c] text-slate-400 border border-[#1e293b]'
            }`}
          >
            <span className="text-xl mb-0.5">🛒</span> SURTIDOS
          </button>
          <button
            onClick={() => setActiveTab('INCIDENCIAS')}
            className={`rounded py-1.5 px-1 text-[9px] font-black transition-all shadow flex flex-col items-center justify-center ${
              activeTab === 'INCIDENCIAS'
                ? 'bg-[#00d69f] text-[#020617]'
                : 'bg-[#131b2c] text-slate-400 border border-[#1e293b]'
            }`}
          >
            <span className="text-xl mb-0.5">⚠️</span> INCIDENCIAS
          </button>
          <button
            onClick={() => setActiveTab('BREAK')}
            className={`rounded py-1.5 px-1 text-[9px] font-black transition-all shadow flex flex-col items-center justify-center ${
              activeTab === 'BREAK'
                ? 'bg-amber-500 text-[#020617]'
                : 'bg-[#131b2c] text-amber-500 border border-[#1e293b]'
            }`}
          >
            <span className="text-xl mb-0.5">☕</span> BREAK
          </button>
        </div>
      </nav>

      <main className="flex-1 overflow-hidden relative p-2 max-w-3xl mx-auto w-full flex flex-col min-h-0 gap-2">
        {activeTab === 'SURTIDO' && (
          <>
            <div className="bg-[#131b2c] border border-[#1e293b] rounded-lg py-1.5 px-3 flex justify-between items-center shadow shrink-0">
              <div>
                <span className="text-[9px] text-slate-400 font-bold block uppercase">
                  Cronómetro:
                </span>
                <span className="text-xs text-slate-500 font-mono">Tiempo Oficial</span>
              </div>
              <div className="text-2xl font-black font-mono text-emerald-400 tracking-wider">
                {timerDisplay}
              </div>
            </div>

            <div className="flex-1 flex flex-col gap-2 min-h-0">
              {!folioActivo ? (
                <div className="flex-1 border-2 border-dashed border-[#1e293b] rounded-xl flex flex-col items-center justify-center text-center p-6">
                  <div className="text-5xl mb-4">💤</div>
                  <h3 className="text-lg font-black text-white mb-2">
                    No tienes pedidos pendientes
                  </h3>
                  <p className="text-xs text-slate-400">
                    Espera a que la Mesa de Control te asigne un nuevo folio. Esta pantalla se
                    actualizará automáticamente.
                  </p>
                </div>
              ) : (
                <>
                  <div className="bg-[#131b2c] border-2 border-[#00f0b5]/50 rounded-xl p-4 shadow-[0_0_15px_rgba(0,240,181,0.1)] flex flex-col justify-center text-center relative shrink-0">
                    <div className="text-7xl font-black font-mono text-[#00f0b5] tracking-wider mb-2">
                      {currentItem?.ubicacion || '--'}
                    </div>
                    <p className="text-sm font-bold text-white leading-snug line-clamp-2 px-2">
                      {currentItem?.desc || 'Cargando...'}
                    </p>
                    <div className="mt-4 mx-auto bg-slate-900 border border-slate-700 rounded-xl py-2 px-8 flex justify-center items-end shadow-inner">
                      <span className="text-6xl font-black text-white leading-none">
                        {currentItem?.cantSolicitada || '0'}
                      </span>
                      <span className="text-sm font-bold text-slate-400 ml-2 mb-1.5">PZAS</span>
                    </div>
                  </div>

                  <div className="bg-[#131b2c] border border-[#1e293b] rounded-xl p-3 shadow-lg flex flex-col shrink-0 justify-center">
                    <div className="space-y-4">
                      <div className="relative">
                        <span className="absolute left-3 top-5 text-xs font-bold text-slate-500">
                          1. UBICACIÓN:
                        </span>
                        <input
                          id="scanUbicacionReact"
                          ref={ubiInputRef}
                          type="text"
                          inputMode={tecladoActivo ? 'text' : 'none'}
                          disabled={ubiDisabled || !currentItem}
                          onKeyDown={onScanUbiKeyDown}
                          onChange={onScanUbiChange}
                          className={`w-full border-2 rounded-lg pl-32 pr-3 py-4 text-white font-mono text-2xl focus:outline-none transition ${
                            ubiDisabled || !currentItem
                              ? 'opacity-50 bg-slate-900 border-slate-700'
                              : 'bg-[#0b0f19] border-amber-500 shadow-[0_0_15px_rgba(245,158,11,0.3)]'
                          }`}
                          autoComplete="off"
                        />
                      </div>
                      <div className="relative">
                        <span className="absolute left-3 top-5 text-xs font-bold text-slate-500">
                          2. CÓDIGO:
                        </span>
                        <input
                          id="scanCodigoReact"
                          ref={codInputRef}
                          type="text"
                          inputMode={tecladoActivo ? 'text' : 'none'}
                          disabled={codDisabled || !currentItem}
                          onKeyDown={onScanCodKeyDown}
                          onChange={onScanCodChange}
                          className={`w-full border-2 rounded-lg pl-32 pr-3 py-4 text-white font-mono text-2xl focus:outline-none transition ${
                            codDisabled || !currentItem
                              ? 'opacity-50 bg-slate-900 border-slate-700'
                              : 'bg-[#0b0f19] border-[#00f0b5] shadow-[0_0_15px_rgba(0,240,181,0.3)]'
                          }`}
                          autoComplete="off"
                        />
                      </div>
                    </div>
                    {errorMsg && (
                      <div className="mt-3 bg-rose-600/20 border border-rose-500 text-rose-400 p-3 rounded-lg text-center font-bold text-sm animate-pulse shadow-lg">
                        {errorMsg}
                      </div>
                    )}
                  </div>

                  <div className="bg-[#131b2c] border border-[#1e293b] rounded-xl p-2 shadow-lg grid grid-cols-2 gap-2 shrink-0">
                    <button
                      onClick={() => handleMarcarIncidencia('NO_SURTIDO')}
                      disabled={!currentItem}
                      className="flex-1 bg-rose-600/20 disabled:opacity-50 hover:bg-rose-600/40 border border-rose-500/40 text-rose-400 font-bold rounded-lg text-[11px] py-3.5 text-center transition"
                    >
                      No Encontrado
                    </button>
                    <button
                      onClick={() => handleMarcarIncidencia('ENTARIMADO')}
                      disabled={!currentItem}
                      className="flex-1 bg-cyan-600/20 disabled:opacity-50 hover:bg-cyan-600/40 border border-cyan-500/40 text-cyan-400 font-bold rounded-lg text-[11px] py-3.5 text-center transition"
                    >
                      Entarimado
                    </button>
                  </div>
                </>
              )}
            </div>
          </>
        )}

        {activeTab === 'SURTIDOS' && (
          <div className="h-full flex flex-col bg-[#131b2c] border border-[#1e293b] rounded-xl overflow-hidden shadow-lg">
            <div className="p-3 border-b border-[#1e293b] bg-slate-900 flex justify-between items-center">
              <h2 className="text-sm font-black text-white">
                🛒 SURTIDOS ({folioActivo || 'N/A'})
              </h2>
              <span className="text-xs text-emerald-400 font-bold">{surtidos.length}</span>
            </div>
            <div className="flex-1 overflow-y-auto p-2">
              <table className="w-full text-left text-xs">
                <tbody className="divide-y divide-[#1e293b]">
                  {surtidos.map((p) => (
                    <tr key={p.clave}>
                      <td className="py-3 text-slate-300 pr-2">{p.desc}</td>
                      <td className="py-3 text-right font-mono text-emerald-400 font-bold whitespace-nowrap">
                        {p.cantSurtidaReal} PZ
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'INCIDENCIAS' && (
          <div className="h-full flex flex-col bg-[#131b2c] border border-[#1e293b] rounded-xl overflow-hidden shadow-lg">
            <div className="p-3 border-b border-[#1e293b] bg-slate-900 flex justify-between items-center">
              <h2 className="text-sm font-black text-white">⚠️ FALLAS ({folioActivo || 'N/A'})</h2>
              <span className="text-xs text-amber-400 font-bold">{incidencias.length}</span>
            </div>
            <div className="flex-1 overflow-y-auto p-2">
              <table className="w-full text-left text-xs">
                <tbody className="divide-y divide-[#1e293b]">
                  {incidencias.map((p) => (
                    <tr key={p.clave}>
                      <td className="py-3 text-slate-300 pr-2">{p.desc}</td>
                      <td className="py-3 text-right text-amber-400 font-bold pr-2">
                        {p.estatus}
                      </td>
                      <td className="py-3 text-right w-20">
                        <button
                          onClick={() => handleRevertirIncidencia(p.clave)}
                          className="bg-slate-700 hover:bg-slate-600 text-white px-2.5 py-1.5 rounded-lg text-[10px] font-bold transition shadow"
                        >
                          Deshacer
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'BREAK' && (
          <div className="h-full flex flex-col justify-center items-center">
            <div className="bg-[#131b2c] border border-[#1e293b] rounded-xl p-6 max-w-xs w-full shadow-2xl text-center">
              <div className="text-5xl text-amber-500 mb-4">☕</div>
              <h2 className="text-xl font-black text-white mb-6">Descansos</h2>

              <button
                onClick={() => handleRequestBreak('BAÑO')}
                disabled={breakCounts.bano >= 3}
                className="w-full bg-[#0b0f19] border border-slate-700 hover:border-cyan-500 disabled:opacity-50 disabled:border-rose-900/50 disabled:cursor-not-allowed text-white font-bold py-3 rounded-lg mb-3 text-sm transition"
              >
                Baño (5 min) • Quedan {3 - breakCounts.bano}
              </button>

              <button
                onClick={() => handleRequestBreak('COMIDA')}
                disabled={breakCounts.comida >= 1}
                className="w-full bg-[#0b0f19] border border-slate-700 hover:border-amber-500 disabled:opacity-50 disabled:border-rose-900/50 disabled:cursor-not-allowed text-white font-bold py-3 rounded-lg text-sm transition"
              >
                Comida (30 min) • Quedan {1 - breakCounts.comida}
              </button>
            </div>
          </div>
        )}
      </main>

      {/* MODAL PARA AUTORIZAR DESCANSO ANTES DE LA PANTALLA GIGANTE */}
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
              inputMode={tecladoActivo ? 'text' : 'none'}
              onKeyDown={confirmStartBreak}
              className="w-full bg-[#0b0f19] border-2 border-amber-500 rounded-xl p-3 text-center text-white font-mono text-lg focus:outline-none"
              placeholder="Escanea código..."
              autoComplete="off"
            />
          </div>
        </div>
      )}

      {/* PANTALLA GIGANTE NEGRA DEL DESCANSO */}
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
            inputMode={tecladoActivo ? 'text' : 'none'}
            onKeyDown={confirmEndBreak}
            className="w-full max-w-sm bg-[#0b0f19] border border-[#00f0b5] rounded-xl p-4 text-center text-white font-mono text-xl focus:outline-none shadow-[0_0_15px_rgba(0,240,181,0.3)]"
            placeholder="Escanea código para volver..."
            autoComplete="off"
          />
        </div>
      )}
    </div>
  );
}