'use client';
import { useState, useEffect, useRef } from 'react';
import { useProductosSync } from '../hooks/useProductosSync';

export function useDireccionController() {
  const { productos, updateProductos } = useProductosSync();

  const pedidosCompletados = Array.from(
    new Set(productos.filter((p) => (p.cantEntrega || 0) >= p.cantSolicitada).map((p) => p.folio))
  ).length;
  const incidenciasTop = productos.filter(
    (p) => p.estatus === 'NO_SURTIDO' || p.estatus === 'ENTARIMADO'
  );
  const tasaIncidencias =
    productos.length > 0 ? Math.round((incidenciasTop.length / productos.length) * 100) : 0;

  const surtidoresStats = productos.reduce((acc, p) => {
    if (p.surtidorReal) acc[p.surtidorReal] = (acc[p.surtidorReal] || 0) + 1;
    return acc;
  }, {});
  const mejorSurtidor =
    Object.keys(surtidoresStats).sort((a, b) => surtidoresStats[b] - surtidoresStats[a])[0] ||
    'N/A';
  const tiempoPromedio = 15;

  // PERSONAL (Surtidores, Auditores y Choferes) sincronizado en Supabase
  const [surtidores, setSurtidores] = useState([]);
  const [auditores, setAuditores] = useState([]);
  const [choferes, setChoferes] = useState([]);
  const guardandoPersonalRef = useRef(false);

  const [nuevoSurtidor, setNuevoSurtidor] = useState('');
  const [nuevoPinSurtidor, setNuevoPinSurtidor] = useState('');
  const [nuevoAuditor, setNuevoAuditor] = useState('');
  const [nuevoPinAuditor, setNuevoPinAuditor] = useState('');
  const [nuevoChofer, setNuevoChofer] = useState('');
  const [nuevoPinChofer, setNuevoPinChofer] = useState('');

  const cargarPersonal = async () => {
    if (guardandoPersonalRef.current) return;
    try {
      const res = await fetch('/api/personal', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (!guardandoPersonalRef.current) {
        setSurtidores(data.surtidores || []);
        setAuditores(data.auditores || []);
        setChoferes(data.choferes || []);
      }
    } catch (e) {
      console.error('Error cargando personal:', e);
    }
  };

  useEffect(() => {
    cargarPersonal();
    const interval = setInterval(cargarPersonal, 3000);
    return () => clearInterval(interval);
  }, []);

  const guardarPersonal = async (nuevosSurt, nuevosAud, nuevosChof) => {
    guardandoPersonalRef.current = true;
    setSurtidores(nuevosSurt);
    setAuditores(nuevosAud);
    setChoferes(nuevosChof);

    try {
      await fetch('/api/personal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          surtidores: nuevosSurt,
          auditores: nuevosAud,
          choferes: nuevosChof,
        }),
      });
    } catch (e) {
      console.error('Error guardando personal en Supabase:', e);
    } finally {
      guardandoPersonalRef.current = false;
    }
  };

  const handleAgregarSurtidor = () => {
    if (!nuevoSurtidor.trim()) return;
    const nuevos = [
      ...surtidores,
      { nombre: nuevoSurtidor.trim(), pin: nuevoPinSurtidor || '0000' },
    ];
    guardarPersonal(nuevos, auditores, choferes);
    setNuevoSurtidor('');
    setNuevoPinSurtidor('');
  };

  const eliminarSurtidor = (index) => {
    const nuevos = surtidores.filter((_, i) => i !== index);
    guardarPersonal(nuevos, auditores, choferes);
  };

  const handleAgregarAuditor = () => {
    if (!nuevoAuditor.trim()) return;
    const nuevos = [
      ...auditores,
      { nombre: nuevoAuditor.trim(), pin: nuevoPinAuditor || '0000' },
    ];
    guardarPersonal(surtidores, nuevos, choferes);
    setNuevoAuditor('');
    setNuevoPinAuditor('');
  };

  const eliminarAuditor = (index) => {
    const nuevos = auditores.filter((_, i) => i !== index);
    guardarPersonal(surtidores, nuevos, choferes);
  };

  const handleAgregarChofer = () => {
    if (!nuevoChofer.trim()) return;
    const nuevos = [
      ...choferes,
      { nombre: nuevoChofer.trim(), pin: nuevoPinChofer || '0000' },
    ];
    guardarPersonal(surtidores, auditores, nuevos);
    setNuevoChofer('');
    setNuevoPinChofer('');
  };

  const eliminarChofer = (index) => {
    const nuevos = choferes.filter((_, i) => i !== index);
    guardarPersonal(surtidores, auditores, nuevos);
  };

  const surtidoresActivos = surtidores.length;
  const auditoresActivos = auditores.length;

  // MESA DE CONTROL (ASIGNACIONES)
  const foliosUnicos = Array.from(new Set(productos.map((p) => p.folio).filter(Boolean)));
  const foliosCount = foliosUnicos.length;
  const foliosActivos = Array.from(
    new Set(productos.filter((p) => p.folio && p.estatus === 'EN_PROCESO').map((p) => p.folio))
  );
  const [folioSeleccionado, setFolioSeleccionado] = useState('');
  const [surtidorSeleccionado, setSurtidorSeleccionado] = useState('');

  const asignarPedidoASurtidor = () => {
    if (!folioSeleccionado || !surtidorSeleccionado) return;
    const nuevosProductos = productos.map((p) => {
      if (p.folio === folioSeleccionado && p.estatus === 'EN_PROCESO') {
        return { ...p, surtidorAsignado: surtidorSeleccionado };
      }
      return p;
    });
    updateProductos(nuevosProductos);
    setFolioSeleccionado('');
    setSurtidorSeleccionado('');
  };

  const desasignarPedido = (folio) => {
    const nuevosProductos = productos.map((p) => {
      if (p.folio === folio && p.estatus === 'EN_PROCESO') {
        return { ...p, surtidorAsignado: null };
      }
      return p;
    });
    updateProductos(nuevosProductos);
  };

 const eliminarPedidoPorFolio = (folioABorrar) => {
    if (!folioABorrar) return;
    const nuevosProductos = productos.filter((p) => p.folio !== folioABorrar);
    updateProductos(nuevosProductos);

    if (folioSeleccionado === folioABorrar) {
      setFolioSeleccionado('');
    }
  };

  const dispersarPedidoAutomatico = (itemsListos, nuevoFolio) => {
    if (!itemsListos || itemsListos.length === 0) return;
    const nuevosProductos = [...productos, ...itemsListos];
    updateProductos(nuevosProductos);
    alert(`¡Folio ${nuevoFolio} dispersado! Los surtidores asignados ya lo ven en tiempo real.`);
  };

  const estadoAsignaciones = foliosActivos.map((folio) => {
    const items = productos.filter((p) => p.folio === folio);
    const pendientesItems = items.filter((p) => p.estatus === 'EN_PROCESO');
    const asignados = Array.from(
      new Set(pendientesItems.map((p) => p.surtidorAsignado).filter(Boolean))
    );
    const asignadoA = asignados.length > 0 ? asignados.join(', ') : 'Libre (Sin asignar)';
    return {
      folio,
      surtidores: asignadoA,
      totalLineas: items.length,
      pendientes: pendientesItems.length,
    };
  });

  return {
    productos,
    pedidosCompletados,
    tasaIncidencias,
    mejorSurtidor,
    incidenciasTop,
    tiempoPromedio,
    surtidoresActivos,
    auditoresActivos,
    surtidores,
    nuevoSurtidor,
    nuevoPinSurtidor,
    setNuevoSurtidor,
    setNuevoPinSurtidor,
    handleAgregarSurtidor,
    eliminarSurtidor,
    auditores,
    nuevoAuditor,
    nuevoPinAuditor,
    setNuevoAuditor,
    setNuevoPinAuditor,
    handleAgregarAuditor,
    eliminarAuditor,
    choferes,
    nuevoChofer,
    nuevoPinChofer,
    setNuevoChofer,
    setNuevoPinChofer,
    handleAgregarChofer,
    eliminarChofer,
    foliosCount,
    foliosActivos,
    folioSeleccionado,
    setFolioSeleccionado,
    surtidorSeleccionado,
    setSurtidorSeleccionado,
    asignarPedidoASurtidor,
    desasignarPedido,
    dispersarPedidoAutomatico,
    estadoAsignaciones,
    eliminarPedidoPorFolio,
  };
}