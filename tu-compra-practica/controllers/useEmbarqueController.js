
'use client';
import { useState, useEffect } from 'react';
import { useProductosSync } from '../hooks/useProductosSync';

export function useEmbarqueController(usuarioActual, folioActivo) { // RECIBE AMBOS PARÁMETROS
  const { productos, updateProductos } = useProductosSync();
  
  const [currentItem, setCurrentItem] = useState(null);
  const [duplicateError, setDuplicateError] = useState('');

  // ESTADOS PARA BREAKS
  const [isBreakActive, setIsBreakActive] = useState(false);
  const [breakSeconds, setBreakSeconds] = useState(0);
  const [breakCounts, setBreakCounts] = useState({ bano: 0, comida: 0 });

  useEffect(() => {
    let interval;
    if (isBreakActive) {
      interval = setInterval(() => setBreakSeconds(prev => prev + 1), 1000);
    }
    return () => clearInterval(interval);
  }, [isBreakActive]);

  const startBreak = (type) => {
    if (type === 'BAÑO' && breakCounts.bano >= 3) return; 
    if (type === 'COMIDA' && breakCounts.comida >= 1) return; 

    setIsBreakActive(true);
    setBreakSeconds(0);
    if (type === 'BAÑO') setBreakCounts(prev => ({ ...prev, bano: prev.bano + 1 }));
    if (type === 'COMIDA') setBreakCounts(prev => ({ ...prev, comida: prev.comida + 1 }));
  };
  
  const endBreak = () => setIsBreakActive(false);

  // 1. FOLIOS LISTOS PARA DOBLE AUDITORÍA (Solo los que tienen avance de auditoría)
  const foliosList = Object.values(productos.reduce((acc, p) => {
    const cantAud = p.cantAuditoria || 0;
    if (cantAud === 0) return acc; 

    if (!acc[p.folio]) {
      acc[p.folio] = { folio: p.folio, items: [], totalAuditado: 0, totalEmbarcado: 0, sucursal: p.sucursal || 'TCP MATRIZ' };
    }
    
    acc[p.folio].items.push(p);
    acc[p.folio].totalAuditado++;
    if ((p.cantEmbarque || 0) >= cantAud) acc[p.folio].totalEmbarcado++;
    return acc;
  }, {}));

  const itemsActivos = productos.filter(p => p.folio === folioActivo && (p.cantAuditoria || 0) > 0);
  const embarcadosCount = itemsActivos.filter(p => (p.cantEmbarque || 0) >= p.cantAuditoria).length;
  
  // INCIDENCIAS Y REVISADOS EN TIEMPO REAL
  const incidenciasGlobales = productos.filter(p => p.folio === folioActivo && (p.estatus === 'NO_SURTIDO' || p.estatus === 'ENTARIMADO'));
  const auditadosActivos = itemsActivos; // Como ya filtramos cantAuditoria > 0, esto es lo que el auditor lleva

  // 2. AGRUPADOR DE CAJAS ROJAS
  const cajasRojasList = Object.values(itemsActivos.reduce((acc, p) => {
    if (p.cajaEmpaque) {
      if (!acc[p.cajaEmpaque]) acc[p.cajaEmpaque] = { caja: p.cajaEmpaque, items: [], total: 0, validados: 0 };
      acc[p.cajaEmpaque].items.push(p);
      acc[p.cajaEmpaque].total++;
      if ((p.cantEmbarque || 0) >= p.cantAuditoria) acc[p.cajaEmpaque].validados++;
    }
    return acc;
  }, {}));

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
    if (!code) return false;
    const codigoLimpio = String(code).trim().toUpperCase();

    const item = itemsActivos.find((p) => {
      const permitidas = [
        p.clave,
        p.cajaEmpaque,
        ...extraerClaves(p.clavesAlternas || p.claves_alternas),
        ...extraerClaves(p.presentaciones),
      ]
        .filter(Boolean)
        .map((c) => String(c).trim().toUpperCase());

      return permitidas.includes(codigoLimpio);
    });

    if (!item) {
      setDuplicateError(`¡ERROR!: El código o caja ${codigoLimpio} no existe o no ha sido auditado.`);
      return false;
    }
    if ((item.cantEmbarque || 0) >= item.cantAuditoria) {
      setDuplicateError(`¡ALERTA!: El producto ${item.clave} ya está arriba del camión 🚚.`);
      return false;
    }

    setDuplicateError('');
    setCurrentItem(item);
    return true;
  };
  
  const handleConfirmCantidad = (cantidad) => {
    if (!currentItem) return false;
    const cantEscrita = parseInt(cantidad);
    
    if (isNaN(cantEscrita) || cantEscrita <= 0) { return false; }

    const cantMeta = currentItem.cantAuditoria; 
    const yaEmbarcado = currentItem.cantEmbarque || 0;
    const nuevoTotal = yaEmbarcado + cantEscrita;

    if (nuevoTotal > cantMeta) { 
      setDuplicateError(`¡DISCREPANCIA!: Intentas subir ${nuevoTotal} pcs, pero el auditor solo validó ${cantMeta}.`); 
      return false; 
    }

    const nuevosProductos = productos.map(p => {
      if (p.clave === currentItem.clave && p.folio === folioActivo) {
        return { ...p, cantEmbarque: nuevoTotal };
      }
      return p;
    });

    updateProductos(nuevosProductos); 
    setCurrentItem(null); 
    setDuplicateError(''); 
    return true;
  };

  const revertirEmbarque = (claveProducto) => {
    const nuevosProductos = productos.map(p => {
      if (p.clave === claveProducto && p.folio === folioActivo) {
        return { ...p, cantEmbarque: 0 };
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
    foliosList, itemsActivos, embarcadosCount, currentItem, duplicateError, 
    cajasRojasList, incidenciasGlobales, auditadosActivos,
    breakTimerDisplay: formatTime(breakSeconds).substring(3), isBreakActive, breakCounts,
    startBreak, endBreak,
    handleScanCode, handleConfirmCantidad, revertirEmbarque 
  };
}