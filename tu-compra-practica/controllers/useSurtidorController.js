'use client';
import { useState, useEffect } from 'react';
import { useProductosSync } from '../hooks/useProductosSync';

export function useSurtidorController(surtidorActivo) {
  const { productos, updateProductos } = useProductosSync();
  
  const [currentItem, setCurrentItem] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  
  const [isBreakActive, setIsBreakActive] = useState(false);
  const [breakSeconds, setBreakSeconds] = useState(0);
  const [breakCounts, setBreakCounts] = useState({ bano: 0, comida: 0 });

  const misProductosAsignados = productos.filter(p => p.folio && (p.surtidorAsignado === surtidorActivo || p.surtidorReal === surtidorActivo));
  
  const misPendientes = misProductosAsignados.filter(p => p.estatus === 'EN_PROCESO');
  const folioActivo = misPendientes.length > 0 ? misPendientes[0].folio : null;

  useEffect(() => {
    if (misPendientes.length > 0 && !currentItem) {
      setCurrentItem(misPendientes[0]);
    } else if (misPendientes.length === 0) {
      setCurrentItem(null);
      setIsTimerRunning(false); 
    }
  }, [productos, surtidorActivo, currentItem, misPendientes]);

  // EL CRONÓMETRO AHORA RESPETA PERFECTAMENTE EL BREAK
  useEffect(() => {
    let interval;
    if (isTimerRunning && !isBreakActive) {
      interval = setInterval(() => setTimerSeconds(prev => prev + 1), 1000);
    } else if (isBreakActive) {
      interval = setInterval(() => setBreakSeconds(prev => prev + 1), 1000);
    }
    return () => clearInterval(interval);
  }, [isTimerRunning, isBreakActive]);

  const startTimer = () => setIsTimerRunning(true);

  // LÍMITES ESTRICTOS DE BREAKS
  const startBreak = (type) => {
    if (type === 'BAÑO' && breakCounts.bano >= 3) return; // Candado Baño
    if (type === 'COMIDA' && breakCounts.comida >= 1) return; // Candado Comida

    setIsBreakActive(true);
    setBreakSeconds(0);
    if (type === 'BAÑO') setBreakCounts(prev => ({ ...prev, bano: prev.bano + 1 }));
    if (type === 'COMIDA') setBreakCounts(prev => ({ ...prev, comida: prev.comida + 1 }));
  };
  
  const endBreak = () => {
    setIsBreakActive(false); // Al desactivarlo, el useEffect reanuda el reloj principal solito
  };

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

  const handleScanUbicacion = (scannedUbicacion) => {
    setErrorMsg('');
    if (!isTimerRunning) startTimer();
    const escaneada = String(scannedUbicacion || '').trim().toUpperCase();
    const esperada = String(currentItem?.ubicacion || '').trim().toUpperCase();

    if (currentItem && escaneada === esperada) return true;

    setErrorMsg(`Ubicación incorrecta. Se esperaba: ${currentItem ? currentItem.ubicacion : ''}`);
    return false;
  };

  const handleScanCodigo = (scannedCodigo) => {
    const limpio = String(scannedCodigo || '').trim().toUpperCase();

    const clavesPermitidas = currentItem
      ? [
          currentItem.clave,
          ...extraerClaves(currentItem.clavesAlternas || currentItem.claves_alternas),
          ...extraerClaves(currentItem.presentaciones),
        ]
          .filter(Boolean)
          .map((c) => String(c).trim().toUpperCase())
      : [];

    if (currentItem && limpio && clavesPermitidas.includes(limpio)) {
      setErrorMsg('');
      const nuevosProductos = productos.map((p) => {
        if (p.clave === currentItem.clave && p.folio === folioActivo) {
          return {
            ...p,
            estatus: 'SURTIDO',
            cantSurtidaReal: p.cantSolicitada,
            surtidorReal: surtidorActivo,
          };
        }
        return p;
      });
      updateProductos(nuevosProductos);
      setCurrentItem(null);
      return true;
    }

    setErrorMsg(`Código incorrecto. Se esperaba: ${currentItem ? currentItem.clave : ''}`);
    return false;
  }; 

  const marcarIncidencia = (tipo) => {
    setErrorMsg(''); 
    if (!currentItem) return;
    const nuevosProductos = productos.map(p => {
      if (p.clave === currentItem.clave && p.folio === folioActivo) {
        return { ...p, estatus: tipo, surtidorReal: surtidorActivo };
      }
      return p;
    });
    updateProductos(nuevosProductos);
    setCurrentItem(null); 
  };

  const revertirIncidencia = (clave) => {
    const nuevosProductos = productos.map(p => {
      if (p.clave === clave && p.folio === folioActivo) {
        return { ...p, estatus: 'EN_PROCESO', surtidorReal: null };
      }
      return p;
    });
    updateProductos(nuevosProductos);
  };

  const formatTime = (totalSeconds) => {
    const hrs = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
    const mins = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
    const secs = String(totalSeconds % 60).padStart(2, '0');
    return `${hrs}:${mins}:${secs}`;
  };

  return {
    misProductosAsignados, folioActivo, currentItem, errorMsg, 
    timerDisplay: formatTime(timerSeconds), breakTimerDisplay: formatTime(breakSeconds).substring(3), 
    isBreakActive, breakCounts, startBreak, endBreak, 
    handleScanUbicacion, handleScanCodigo, marcarIncidencia, revertirIncidencia, 
  };
}