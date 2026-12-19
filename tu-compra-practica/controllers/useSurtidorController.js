'use client';
import { useState, useEffect, useRef } from 'react';
import { useProductosSync } from '../hooks/useProductosSync';

export function useSurtidorController(surtidorActivo) {
  const { productos, updateProductos } = useProductosSync();

  const [currentItem, setCurrentItem] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const errorTimerRef = useRef(null);

  const [timerSeconds, setTimerSeconds] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(false);

  const [isBreakActive, setIsBreakActive] = useState(false);
  const [breakSeconds, setBreakSeconds] = useState(0);
  const [breakCounts, setBreakCounts] = useState({ bano: 0, comida: 0 });

  const lastFolioRef = useRef(null);

  const misProductosAsignados = productos
    .filter(
      (p) => p.folio && (p.surtidorAsignado === surtidorActivo || p.surtidorReal === surtidorActivo)
    )
    .sort((a, b) =>
      String(a.ubicacion || 'ZZZ').trim().localeCompare(
        String(b.ubicacion || 'ZZZ').trim(),
        'es',
        { numeric: true, sensitivity: 'base' }
      )
    );

  const misPendientes = misProductosAsignados.filter((p) => p.estatus === 'EN_PROCESO');
  const folioActivo = misPendientes.length > 0 ? misPendientes[0].folio : null;

  // Alerta temporal de 10 segundos
  const mostrarErrorTemporal = (mensaje) => {
    setErrorMsg(mensaje);
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    if (!mensaje) return;
    errorTimerRef.current = setTimeout(() => {
      setErrorMsg('');
    }, 10000);
  };

  useEffect(() => {
    return () => {
      if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    };
  }, []);

  // Helpers de cronómetro persistente por folio
  const getTimerKey = (folio) => `tcp_timer_${folio}`;

  const leerTimerGuardado = (folio) => {
    if (!folio || typeof window === 'undefined') return null;
    try {
      const raw = localStorage.getItem(getTimerKey(folio));
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };

  const guardarTimer = (folio, data) => {
    if (!folio || typeof window === 'undefined') return;
    try {
      localStorage.setItem(getTimerKey(folio), JSON.stringify(data));
    } catch {}
  };

  useEffect(() => {
    if (misPendientes.length > 0 && !currentItem) {
      setCurrentItem(misPendientes[0]);
    } else if (misPendientes.length === 0) {
      setCurrentItem(null);
      setIsTimerRunning(false);
      if (lastFolioRef.current && typeof window !== 'undefined') {
        localStorage.removeItem(getTimerKey(lastFolioRef.current));
        lastFolioRef.current = null;
      }
      setTimerSeconds(0);
    }
  }, [productos, surtidorActivo, currentItem, misPendientes]);

  // Recuperar cronómetro si el surtidor se salió y volvió a entrar
  useEffect(() => {
    if (!folioActivo) return;
    lastFolioRef.current = folioActivo;
    const saved = leerTimerGuardado(folioActivo);
    if (saved && saved.startTime) {
      const pausaAcumulada = saved.accumulatedBreakMs || 0;
      const diff = Math.floor((Date.now() - saved.startTime - pausaAcumulada) / 1000);
      setTimerSeconds(diff >= 0 ? diff : 0);
      setIsTimerRunning(true);
    }
  }, [folioActivo]);

  // Cronómetro persistente respetando el break
  useEffect(() => {
    let interval;
    if (isTimerRunning && !isBreakActive && folioActivo) {
      const actualizar = () => {
        const saved = leerTimerGuardado(folioActivo);
        if (saved && saved.startTime) {
          const pausaAcumulada = saved.accumulatedBreakMs || 0;
          const diff = Math.floor((Date.now() - saved.startTime - pausaAcumulada) / 1000);
          setTimerSeconds(diff >= 0 ? diff : 0);
        } else {
          setTimerSeconds((prev) => prev + 1);
        }
      };
      actualizar();
      interval = setInterval(actualizar, 1000);
    } else if (isBreakActive) {
      interval = setInterval(() => setBreakSeconds((prev) => prev + 1), 1000);
    }
    return () => clearInterval(interval);
  }, [isTimerRunning, isBreakActive, folioActivo]);

  const startTimer = () => {
    if (folioActivo) {
      const saved = leerTimerGuardado(folioActivo);
      if (!saved || !saved.startTime) {
        guardarTimer(folioActivo, {
          startTime: Date.now(),
          accumulatedBreakMs: 0,
          breakStartTime: null,
        });
      }
    }
    setIsTimerRunning(true);
  };

  // LÍMITES ESTRICTOS DE BREAKS
  const startBreak = (type) => {
    if (type === 'BAÑO' && breakCounts.bano >= 3) return;
    if (type === 'COMIDA' && breakCounts.comida >= 1) return;

    if (folioActivo) {
      const saved = leerTimerGuardado(folioActivo) || {
        startTime: Date.now(),
        accumulatedBreakMs: 0,
      };
      guardarTimer(folioActivo, { ...saved, breakStartTime: Date.now() });
    }

    setIsBreakActive(true);
    setBreakSeconds(0);
    if (type === 'BAÑO') setBreakCounts((prev) => ({ ...prev, bano: prev.bano + 1 }));
    if (type === 'COMIDA') setBreakCounts((prev) => ({ ...prev, comida: prev.comida + 1 }));
  };

  const endBreak = () => {
    if (folioActivo) {
      const saved = leerTimerGuardado(folioActivo);
      if (saved && saved.breakStartTime) {
        const extraMs = Date.now() - saved.breakStartTime;
        guardarTimer(folioActivo, {
          ...saved,
          accumulatedBreakMs: (saved.accumulatedBreakMs || 0) + extraMs,
          breakStartTime: null,
        });
      }
    }
    setIsBreakActive(false);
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

  // Si escanean una ubicación diferente, la actualiza en automático y avanza al código
  const handleScanUbicacion = (scannedUbicacion) => {
    mostrarErrorTemporal('');
    if (!isTimerRunning) startTimer();

    const escaneada = String(scannedUbicacion || '').trim().toUpperCase();
    if (!currentItem || !escaneada) return false;

    const esperada = String(currentItem.ubicacion || '').trim().toUpperCase();

    if (escaneada !== esperada) {
      const nuevosProductos = productos.map((p) => {
        if (p.clave === currentItem.clave && p.folio === folioActivo) {
          return { ...p, ubicacion: escaneada };
        }
        return p;
      });
      updateProductos(nuevosProductos);
      setCurrentItem((prev) => (prev ? { ...prev, ubicacion: escaneada } : prev));
    }

    return true;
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
      mostrarErrorTemporal('');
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

    mostrarErrorTemporal(`Código incorrecto. Se esperaba: ${currentItem ? currentItem.clave : ''}`);
    return false;
  };

  const marcarIncidencia = (tipo) => {
    mostrarErrorTemporal('');
    if (!currentItem) return;
    const nuevosProductos = productos.map((p) => {
      if (p.clave === currentItem.clave && p.folio === folioActivo) {
        return { ...p, estatus: tipo, surtidorReal: surtidorActivo };
      }
      return p;
    });
    updateProductos(nuevosProductos);
    setCurrentItem(null);
  };

  const revertirIncidencia = (clave) => {
    const nuevosProductos = productos.map((p) => {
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
    misProductosAsignados,
    folioActivo,
    currentItem,
    errorMsg,
    timerDisplay: formatTime(timerSeconds),
    breakTimerDisplay: formatTime(breakSeconds).substring(3),
    isBreakActive,
    breakCounts,
    startBreak,
    endBreak,
    handleScanUbicacion,
    handleScanCodigo,
    marcarIncidencia,
    revertirIncidencia,
  };
}