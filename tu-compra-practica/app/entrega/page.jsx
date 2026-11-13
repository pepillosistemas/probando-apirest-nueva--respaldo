'use client';
import { useState, useEffect } from 'react';
import { useEntregaController } from '../../controllers/useEntregaController';
import { usePersonalSync } from '../../hooks/usePersonalSync';

export default function EntregaView() {
  const { choferes } = usePersonalSync();
  const [isMounted, setIsMounted] = useState(false);
  
  const [chofer, setChofer] = useState('');
  const [choferTemp, setChoferTemp] = useState('');
  const [pin, setPin] = useState('');
  const [errorLogin, setErrorLogin] = useState('');

  const [folioActivo, setFolioActivo] = useState('');
  const { 
    foliosList, itemsActivos, currentItem, duplicateError, 
    handleScanCode, handleConfirmCantidad, revertirEntrega 
  } = useEntregaController(folioActivo);

  const [inputCant, setInputCant] = useState('');
  const [ocultarAlerta, setOcultarAlerta] = useState(false);
  const [showModificarModal, setShowModificarModal] = useState(false);
  const [showFoliosModal, setShowFoliosModal] = useState(false);

  useEffect(() => { setIsMounted(true); }, []);
  useEffect(() => { if (duplicateError) setOcultarAlerta(false); }, [duplicateError]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'F12') { e.preventDefault(); setOcultarAlerta(true); }
      if (e.key === 'F7') { e.preventDefault(); setShowModificarModal(true); }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleLogin = (e) => {
    e.preventDefault();
    const userDb = choferes.find(c => (c.nombre ? c.nombre : c) === choferTemp);
    const pinCorrecto = userDb && userDb.pin ? userDb.pin : "0000";
    
    if (pin === pinCorrecto) { 
      setChofer(choferTemp); 
    } else { 
      setErrorLogin('PIN incorrecto. Inténtalo de nuevo.'); 
      setPin(''); 
    }
  };

  const onScanCode = (e) => {
    if (e.key === 'Enter') {
      if (handleScanCode(e.target.value)) { 
        e.target.value = ''; 
        setTimeout(() => document.getElementById('inputCantEnt')?.focus(), 100); 
      } else { 
        e.target.value = ''; 
      }
    }
  };

  const onConfirmCant = (e) => {
    if (e.key === 'Enter') {
      if (handleConfirmCantidad(inputCant)) { 
        setInputCant(''); 
        setTimeout(() => document.getElementById('inputScanEnt')?.focus(), 100); 
      }
    }
  };

  if (!isMounted) return <div className="flex-1 bg-[#0b0f19] h-screen"></div>;

  // 🚐 PANTALLA DE ACCESO (LOGIN MÓVIL)
  if (!chofer) {
    return (
      <div className="flex-1 flex flex-col bg-[#0b0f19] h-screen items-center justify-center p-4">
        <form onSubmit={handleLogin} className="bg-[#131b2c] border border-violet-500/50 rounded-2xl p-6 max-w-sm w-full shadow-2xl text-center">
          <div className="text-5xl mb-3">🚐</div>
          <h2 className="text-xl font-black text-white mb-1">Terminal Handheld</h2>
          <p className="text-xs text-slate-400 mb-6">Módulo de Entrega a Tienda</p>
          
          <select 
            value={choferTemp} 
            onChange={(e) => { setChoferTemp(e.target.value); setErrorLogin(''); }} 
            className="w-full bg-[#0b0f19] border-2 border-slate-700 rounded-xl p-3 text-white font-bold mb-3 focus:outline-none focus:border-violet-500 text-sm"
          >
            <option value="">-- Selecciona Chofer --</option>
            {choferes.map((c, idx) => {
              const nombreChofer = c.nombre ? c.nombre : c;
              return <option key={idx} value={nombreChofer}>{nombreChofer}</option>;
            })}
          </select>
          
          {choferTemp && (
            <input 
              type="password" 
              maxLength={4} 
              value={pin} 
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} 
              placeholder="PIN" 
              autoFocus
              className="w-full bg-[#0b0f19] border-2 border-slate-700 rounded-xl p-3 text-white font-mono text-xl text-center tracking-widest mb-4 focus:outline-none focus:border-violet-500" 
            />
          )}

          {errorLogin && <div className="mb-3 text-rose-400 font-bold text-xs">{errorLogin}</div>}
          
          <button 
            type="submit" 
            disabled={!choferTemp || !pin} 
            className="w-full bg-violet-600 hover:bg-violet-500 text-white font-black rounded-xl p-3.5 transition shadow-lg disabled:opacity-50 text-sm"
          >
            INICIAR SESIÓN
          </button>
        </form>
      </div>
    );
  }

  const sucursalActiva = itemsActivos.length > 0 ? itemsActivos[0].sucursal : '';

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-[#0b0f19] h-screen font-sans text-white relative">
      
      {/* ⚠️ ALERTA DE DUPLICADOS (F12) */}
      {duplicateError && !ocultarAlerta && (
        <div className="fixed inset-0 bg-rose-950/95 z-50 flex flex-col items-center justify-center p-6 text-center animate-in fade-in duration-200">
          <div className="text-7xl mb-4 animate-bounce">⚠️</div>
          <h1 className="text-3xl font-black text-white mb-2">¡ALERTA DE ENTREGA!</h1>
          <p className="text-xl font-bold text-rose-300 max-w-2xl bg-rose-900/40 p-4 rounded-xl border-2 border-rose-500 mb-6">{duplicateError}</p>
          <div className="bg-slate-900 border-2 border-violet-400 px-6 py-3 rounded-xl text-violet-300 font-mono text-sm font-bold">Presiona <span className="text-white bg-slate-800 px-2 py-1 rounded">F12</span> para continuar.</div>
        </div>
      )}

      {/* CABECERA ESTILO HANDHELD */}
      <header className="bg-[#131b2c] border-b border-[#1e293b] p-3 flex justify-between items-center shadow-lg shrink-0">
        <div className="flex items-center space-x-2">
          <span className="text-xl">🚐</span>
          <div>
            <h1 className="font-black text-violet-400 text-xs uppercase">Chofer: {chofer}</h1>
            <span className="text-[10px] text-slate-400 font-mono">Terminal Móvil v2.0</span>
          </div>
        </div>
        <div className="flex space-x-2">
          <button onClick={() => setShowFoliosModal(true)} className="bg-violet-600/20 hover:bg-violet-600/40 text-violet-300 border border-violet-500/40 px-3 py-1.5 rounded-lg text-xs font-bold flex items-center">
            <span>📦 Folios</span>
          </button>
          <button onClick={() => setShowModificarModal(true)} className="bg-amber-500/20 hover:bg-amber-500/40 text-amber-300 border border-amber-500/40 px-3 py-1.5 rounded-lg text-xs font-bold flex items-center">
            <span>✏️ F7</span>
          </button>
        </div>
      </header>

      {/* CUERPO PRINCIPAL OPTIMIZADO PARA LECTURA RÁPIDA */}
      <main className="flex-1 overflow-y-auto p-3 max-w-xl mx-auto w-full flex flex-col gap-3">
        
        {/* INDICADOR DE FOLIO SELECCIONADO */}
        <div className="bg-[#131b2c] border border-[#1e293b] rounded-xl p-3 flex justify-between items-center shadow-md">
          <div>
            <span className="text-[9px] text-slate-400 uppercase font-bold block">Folio Actual:</span>
            <span className="text-base font-black text-cyan-400 font-mono">{folioActivo || 'Ninguno seleccionado'}</span>
          </div>
          <span className="text-xs font-bold text-violet-300 bg-violet-950/60 px-2.5 py-1 rounded-lg border border-violet-500/30 truncate max-w-[150px]">
            {sucursalActiva || 'Selecciona viaje'}
          </span>
        </div>

        {/* CAJAS DE ESCANEO GIGANTES PARA HANDHELD */}
        <div className="bg-[#131b2c] border border-[#1e293b] rounded-xl p-4 shadow-lg space-y-3">
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">1. Escanear Producto / Caja</label>
            <input 
              id="inputScanEnt" 
              type="text" 
              onKeyDown={onScanCode} 
              disabled={!folioActivo} 
              placeholder="Escanear código..." 
              className="w-full bg-[#0b0f19] border-2 border-slate-700 rounded-xl p-3 text-white font-mono text-base focus:outline-none focus:border-violet-500 transition disabled:opacity-40" 
              autoComplete="off" 
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-amber-400 uppercase mb-1">2. Confirmar Cantidad Bajada</label>
            <input 
              id="inputCantEnt" 
              type="number" 
              value={inputCant} 
              onChange={(e) => setInputCant(e.target.value)} 
              onKeyDown={onConfirmCant} 
              disabled={!currentItem} 
              placeholder="0" 
              className="w-full bg-[#0b0f19] border-2 border-amber-400 rounded-xl p-3 text-white font-mono text-xl text-center font-black focus:outline-none shadow-[0_0_15px_rgba(245,158,11,0.2)] transition disabled:opacity-40 disabled:border-slate-700" 
            />
          </div>
        </div>

        {/* TARJETA DE PRODUCTO ACTIVO (FOCO VISUAL) */}
        {currentItem ? (
          <div className="bg-violet-950/20 border-2 border-violet-500/50 rounded-xl p-4 shadow-xl">
            <span className="text-[9px] font-black text-violet-400 uppercase tracking-wider block mb-1">Producto en Proceso de Entrega</span>
            <div className="font-mono text-lg font-black text-white">{currentItem.clave}</div>
            <div className="text-xs text-slate-300 font-bold mb-3">{currentItem.desc}</div>
            <div className="flex justify-between items-center bg-[#0b0f19] p-2.5 rounded-lg border border-violet-500/20 text-xs">
              <span>Requerido en Camión: <strong className="text-cyan-400 font-mono text-sm">{currentItem.cantEmbarque}</strong></span>
              <span>Entregado: <strong className="text-emerald-400 font-mono text-sm">{currentItem.cantEntrega || 0}</strong></span>
            </div>
          </div>
        ) : (
          <div className="bg-[#131b2c]/50 border border-dashed border-slate-800 rounded-xl p-6 text-center text-slate-500 text-xs font-bold">
            Escanea un producto para iniciar la descarga en tienda.
          </div>
        )}

        {/* LISTA COMPACTA DE PRODUCTOS ENTREGADOS EN ESTE VIAJE */}
        <div className="bg-[#131b2c] border border-[#1e293b] rounded-xl p-3 shadow-lg flex flex-col">
          <h3 className="text-xs font-black text-slate-400 uppercase mb-2">Historial de Descarga en Tienda</h3>
          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {itemsActivos.filter(p => (p.cantEntrega || 0) > 0).length === 0 ? (
              <div className="text-center py-4 text-slate-600 text-xs">No hay productos descargados aún.</div>
            ) : (
              itemsActivos.filter(p => (p.cantEntrega || 0) > 0).map((p) => {
                const isComplete = (p.cantEntrega || 0) >= p.cantEmbarque;
                return (
                  <div key={p.clave} className={`p-2.5 rounded-lg border flex justify-between items-center text-xs ${isComplete ? 'bg-emerald-950/20 border-emerald-500/30' : 'bg-amber-950/20 border-amber-500/30'}`}>
                    <div>
                      <span className="font-mono font-bold text-white block">{p.clave}</span>
                      <span className="text-[10px] text-slate-400 truncate max-w-[200px] block">{p.desc}</span>
                    </div>
                    <div className="text-right font-mono font-black text-sm text-emerald-400">
                      {p.cantEntrega} / {p.cantEmbarque} {isComplete && '🏪'}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

      </main>

      {/* 📦 MODAL PARA SELECCIONAR FOLIO (ESTILO TÁCTIL) */}
      {showFoliosModal && (
        <div className="fixed inset-0 bg-black/9óg flex items-center justify-center z-50 p-4 backdrop-blur-sm">
          <div className="bg-[#131b2c] border border-violet-500 w-full max-w-sm rounded-2xl p-5 shadow-2xl relative flex flex-col max-h-[80vh]">
            <div className="flex justify-between items-center border-b border-[#1e293b] pb-3 mb-3">
              <h3 className="text-sm font-black text-violet-400 uppercase">Seleccionar Folio de Ruta</h3>
              <button onClick={() => setShowFoliosModal(false)} className="text-slate-400 hover:text-white text-lg">✕</button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2">
              {foliosList.map((f) => (
                <button 
                  key={f.folio} 
                  onClick={() => { setFolioActivo(f.folio); setShowFoliosModal(false); }} 
                  className={`w-full p-3 rounded-xl border text-left transition flex justify-between items-center ${folioActivo === f.folio ? 'bg-violet-600/30 border-violet-500 text-white' : 'bg-[#0b0f19] border-[#1e293b] text-slate-300'}`}
                >
                  <div>
                    <span className="font-mono font-black text-xs block">{f.folio}</span>
                    <span className="text-[10px] text-cyan-400">{f.sucursal}</span>
                  </div>
                  <span className="text-xs font-bold bg-slate-800 px-2 py-1 rounded">{f.totalEntregado}/{f.totalEmbarcado} 🏪</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ✏️ MODAL CORREGIR (F7) */}
      {showModificarModal && (
        <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
          <div className="bg-[#131b2c] border-2 border-amber-500 w-full max-w-md rounded-2xl p-5 shadow-2xl relative flex flex-col max-h-[85vh]">
            <h3 className="text-sm font-black text-amber-400 uppercase border-b border-[#1e293b] pb-3 mb-3 flex justify-between items-center">
              <span>✏️ Corregir Entrega (Deshacer)</span> 
              <button onClick={() => setShowModificarModal(false)} className="text-slate-400 hover:text-white">✕</button>
            </h3>
            <div className="flex-1 overflow-y-auto space-y-2 mb-3">
              {itemsActivos.filter(p => (p.cantEntrega || 0) > 0).map((p) => (
                <div key={p.clave} className="bg-[#0b0f19] p-2.5 rounded-xl border border-[#1e293b] flex justify-between items-center text-xs">
                  <div>
                    <span className="font-mono font-black text-cyan-400">{p.clave}</span>
                    <span className="text-[10px] text-slate-400 block">{p.desc}</span>
                  </div>
                  <button 
                    onClick={() => { 
                      revertirEntrega(p.clave); 
                      if(itemsActivos.filter(i => (i.cantEntrega||0)>0).length <= 1) setShowModificarModal(false); 
                    }} 
                    className="bg-rose-600/20 hover:bg-rose-600/40 text-rose-300 px-3 py-1.5 rounded-lg font-bold border border-rose-500/40 text-[10px]"
                  >
                    Deshacer 🏪
                  </button>
                </div>
              ))}
            </div>
            <button onClick={() => setShowModificarModal(false)} className="w-full bg-slate-800 hover:bg-slate-700 text-white font-bold py-2.5 rounded-xl text-xs transition">Cerrar</button>
          </div>
        </div>
      )}

    </div>
  );
}