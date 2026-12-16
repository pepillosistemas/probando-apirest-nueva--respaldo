'use client';
import { useState, useEffect } from 'react';
import { useProductosSync } from '../hooks/useProductosSync';

export function useAuditoriaController(folioActivo) {
  const { productos, updateProductos } = useProductosSync();
  
  const [currentItem, setCurrentItem] = useState(null);
  const [duplicateError, setDuplicateError] = useState('');
  const [cajaRoja, setCajaRoja] = useState(null);

  const [surtidorTimer, setSurtidorTimer] = useState(1200); 
  const [auditorTimer, setAuditorTimer] = useState(0);
  const [activeTimer, setActiveTimer] = useState('SURTIDOR'); 
  const [lastActivity, setLastActivity] = useState(0);

  const [isBreakActive, setIsBreakActive] = useState(false);
  const [breakSeconds, setBreakSeconds] = useState(0);
  const [breakCounts, setBreakCounts] = useState({ bano: 0, comida: 0 });

  useEffect(() => { setLastActivity(Date.now()); }, []);

  useEffect(() => {
    if (lastActivity === 0) return;

    const interval = setInterval(() => {
      if (activeTimer === 'STOPPED') return;
      if (isBreakActive) { setBreakSeconds(prev => prev + 1); return; }

      const now = Date.now();
      if (activeTimer === 'AUDITOR') {
        if (now - lastActivity > 60000) { setActiveTimer('SURTIDOR'); } 
        else { setAuditorTimer(prev => prev + 1); }
      } else if (activeTimer === 'SURTIDOR') {
        setSurtidorTimer(prev => prev + 1);
      }
    }, 1000);
    
    return () => clearInterval(interval);
  }, [activeTimer, lastActivity, isBreakActive]);

  const registrarActividad = () => {
    if (activeTimer === 'STOPPED') return;
    setLastActivity(Date.now());
    if (activeTimer === 'SURTIDOR') setActiveTimer('AUDITOR');
  };

  const iniciarAuditoriaFisica = () => { setActiveTimer('AUDITOR'); setLastActivity(Date.now()); };
  const detenerAmbosRelojes = () => setActiveTimer('STOPPED');

  const startBreak = (type) => {
    setIsBreakActive(true); setBreakSeconds(0);
    if (type === 'BAÑO') setBreakCounts(prev => ({ ...prev, bano: prev.bano + 1 }));
    if (type === 'COMIDA') setBreakCounts(prev => ({ ...prev, comida: prev.comida + 1 }));
  };
  const endBreak = () => setIsBreakActive(false);

  const asignarCajaRoja = (codigoCaja) => setCajaRoja(codigoCaja);
  const cerrarCajaRoja = () => setCajaRoja(null);

  const foliosList = Object.values(productos.reduce((acc, p) => {
    if (!acc[p.folio]) {
      acc[p.folio] = { 
        folio: p.folio, 
        items: [], 
        totalCount: 0, 
        surtidoCount: 0, 
        surtidor: p.surtidorReal || p.surtidorAsignado || 'Libre (Sin Asignar)',
        sucursal: p.sucursal || 'TCP MATRIZ' 
      };
    } else if (acc[p.folio].surtidor === 'Libre (Sin Asignar)' && (p.surtidorReal || p.surtidorAsignado)) {
      acc[p.folio].surtidor = p.surtidorReal || p.surtidorAsignado;
    }
    
    acc[p.folio].items.push(p);
    acc[p.folio].totalCount++;
    if (p.estatus === 'SURTIDO' || p.estatus === 'AUDITADO') acc[p.folio].surtidoCount++;
    return acc;
  }, {}));

  const itemsActivos = productos.filter(p => p.folio === folioActivo);
  const auditadosCount = itemsActivos.filter(p => (p.cantAuditoria || 0) >= p.cantSolicitada).length;
  const incidenciasGlobales = productos.filter(p => p.estatus === 'NO_SURTIDO' || p.estatus === 'ENTARIMADO');
  const auditadosActivos = itemsActivos.filter(p => (p.cantAuditoria || 0) > 0); // Modificado para incluir parciales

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

  const handleScanCode = (code) => {
    registrarActividad();
    const limpio = String(code || '').trim().toUpperCase();

    const item = itemsActivos.find((p) => {
      const permitidas = [
        p.clave,
        p.ubicacion,
        ...extraerClaves(p.clavesAlternas || p.claves_alternas),
        ...extraerClaves(p.presentaciones),
      ]
        .filter(Boolean)
        .map((c) => String(c).trim().toUpperCase());

      return limpio && permitidas.includes(limpio);
    });

    if (!item) {
      setDuplicateError(`¡ERROR!: El código ${code} no existe en el folio ${folioActivo}`);
      return false;
    }
    if ((item.cantAuditoria || 0) >= item.cantSolicitada) {
      setDuplicateError(`¡ALERTA!: El producto ${item.clave} ya ha sido auditado por completo.`);
      return false;
    }
    setDuplicateError('');
    setCurrentItem(item);
    return true;
  };

  const handleConfirmCantidad = (cantidad) => {
    registrarActividad(); 
    if (!currentItem) return false;
    const cantEscrita = parseInt(cantidad);
    if (isNaN(cantEscrita) || cantEscrita <= 0) return false;

    const cantRequerida = currentItem.cantSolicitada;
    const yaAuditado = currentItem.cantAuditoria || 0;
    const nuevoTotal = yaAuditado + cantEscrita;

    if (nuevoTotal > cantRequerida) { setDuplicateError(`¡ALERTA DISCREPANCIA!: Se intentaron registrar ${nuevoTotal} pcs (Requerido: ${cantRequerida}).`); return false; }

    const nuevosProductos = productos.map(p => {
      if (p.clave === currentItem.clave && p.folio === folioActivo) {
        return { ...p, cantAuditoria: nuevoTotal, estatus: nuevoTotal === cantRequerida ? 'AUDITADO' : p.estatus, cajaEmpaque: cajaRoja };
      }
      return p;
    });

    updateProductos(nuevosProductos); 
    setCurrentItem(null); setDuplicateError(''); return true;
  };

  // ===============================================
  // NUEVO: FUNCIÓN PARA DESHACER (REVERTIR) AUDITORÍA
  // ===============================================
  const revertirAuditoria = (claveProducto) => {
    registrarActividad();
    const nuevosProductos = productos.map(p => {
      // Encontramos el producto que queremos borrar del progreso del auditor
      if (p.clave === claveProducto && p.folio === folioActivo) {
        return { 
          ...p, 
          cantAuditoria: 0, // Reiniciamos su progreso a cero
          cajaEmpaque: null, // Lo sacamos de la caja roja por si estaba ahí
          estatus: p.cantSurtidaReal >= p.cantSolicitada ? 'SURTIDO' : 'EN_PROCESO' // Lo regresamos a estado normal
        };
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
    foliosList, itemsActivos, auditadosCount, currentItem, duplicateError, activeTimer,
    surtidorTimerDisplay: formatTime(surtidorTimer), auditorTimerDisplay: formatTime(auditorTimer),
    breakTimerDisplay: formatTime(breakSeconds).substring(3), isBreakActive, breakCounts,
    startBreak, endBreak, cajaRoja, asignarCajaRoja, cerrarCajaRoja, iniciarAuditoriaFisica,
    detenerAmbosRelojes, handleScanCode, handleConfirmCantidad, incidenciasGlobales, auditadosActivos,
    revertirAuditoria // <--- Exportamos la nueva función
  };
}