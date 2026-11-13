'use client';
import { useState, useEffect } from 'react';
import { useProductosSync } from '../hooks/useProductosSync';

export function useDireccionController() {
  const { productos, updateProductos } = useProductosSync();

  const pedidosCompletados = Array.from(new Set(productos.filter(p => (p.cantEntrega || 0) >= p.cantSolicitada).map(p => p.folio))).length;
  const incidenciasTop = productos.filter(p => p.estatus === 'NO_SURTIDO' || p.estatus === 'ENTARIMADO');
  const tasaIncidencias = productos.length > 0 ? Math.round((incidenciasTop.length / productos.length) * 100) : 0;
  
  const surtidoresStats = productos.reduce((acc, p) => {
    if (p.surtidorReal) acc[p.surtidorReal] = (acc[p.surtidorReal] || 0) + 1;
    return acc;
  }, {});
  const mejorSurtidor = Object.keys(surtidoresStats).sort((a,b) => surtidoresStats[b] - surtidoresStats[a])[0] || 'N/A';
  const tiempoPromedio = 15; 

  const [surtidores, setSurtidores] = useState([]);
  const [auditores, setAuditores] = useState([]);
  const [choferes, setChoferes] = useState([]); 
  
  const [nuevoSurtidor, setNuevoSurtidor] = useState('');
  const [nuevoPinSurtidor, setNuevoPinSurtidor] = useState('');
  const [nuevoAuditor, setNuevoAuditor] = useState('');
  const [nuevoPinAuditor, setNuevoPinAuditor] = useState('');
  const [nuevoChofer, setNuevoChofer] = useState('');
  const [nuevoPinChofer, setNuevoPinChofer] = useState('');

  const cargarPersonal = () => {
    setSurtidores(JSON.parse(localStorage.getItem('TCP_SURTIDORES')) || []);
    setAuditores(JSON.parse(localStorage.getItem('TCP_AUDITORES')) || []);
    setChoferes(JSON.parse(localStorage.getItem('TCP_CHOFERES')) || []);
  };

  useEffect(() => {
    cargarPersonal();
    window.addEventListener('storage', cargarPersonal);
    return () => window.removeEventListener('storage', cargarPersonal);
  }, []);

  const notificarSistemas = () => {
    window.dispatchEvent(new Event('storage'));
  };

  const handleAgregarSurtidor = () => {
    if (!nuevoSurtidor) return;
    const nuevos = [...surtidores, { nombre: nuevoSurtidor, pin: nuevoPinSurtidor || "0000" }];
    setSurtidores(nuevos);
    localStorage.setItem('TCP_SURTIDORES', JSON.stringify(nuevos));
    notificarSistemas();
    setNuevoSurtidor(''); setNuevoPinSurtidor('');
  };

  const eliminarSurtidor = (index) => {
    const nuevos = surtidores.filter((_, i) => i !== index);
    setSurtidores(nuevos);
    localStorage.setItem('TCP_SURTIDORES', JSON.stringify(nuevos));
    notificarSistemas();
  };

  const handleAgregarAuditor = () => {
    if (!nuevoAuditor) return;
    const nuevos = [...auditores, { nombre: nuevoAuditor, pin: nuevoPinAuditor || "0000" }];
    setAuditores(nuevos);
    localStorage.setItem('TCP_AUDITORES', JSON.stringify(nuevos));
    notificarSistemas();
    setNuevoAuditor(''); setNuevoPinAuditor('');
  };

  const eliminarAuditor = (index) => {
    const nuevos = auditores.filter((_, i) => i !== index);
    setAuditores(nuevos);
    localStorage.setItem('TCP_AUDITORES', JSON.stringify(nuevos));
    notificarSistemas();
  };

  const handleAgregarChofer = () => {
    if (!nuevoChofer) return;
    const nuevos = [...choferes, { nombre: nuevoChofer, pin: nuevoPinChofer || "0000" }];
    setChoferes(nuevos);
    localStorage.setItem('TCP_CHOFERES', JSON.stringify(nuevos));
    notificarSistemas();
    setNuevoChofer(''); setNuevoPinChofer('');
  };

  const eliminarChofer = (index) => {
    const nuevos = choferes.filter((_, i) => i !== index);
    setChoferes(nuevos);
    localStorage.setItem('TCP_CHOFERES', JSON.stringify(nuevos));
    notificarSistemas();
  };

  const surtidoresActivos = surtidores.length;
  const auditoresActivos = auditores.length;

  const foliosActivos = Array.from(new Set(productos.filter(p => p.folio && p.estatus === 'EN_PROCESO').map(p => p.folio)));
  const [folioSeleccionado, setFolioSeleccionado] = useState('');
  const [surtidorSeleccionado, setSurtidorSeleccionado] = useState('');

  const asignarPedidoASurtidor = () => {
    if (!folioSeleccionado || !surtidorSeleccionado) return;
    const nuevosProductos = productos.map(p => {
      if (p.folio === folioSeleccionado && p.estatus === 'EN_PROCESO') {
        return { ...p, surtidorAsignado: surtidorSeleccionado };
      }
      return p;
    });
    updateProductos(nuevosProductos);
    setFolioSeleccionado(''); setSurtidorSeleccionado('');
  };

  const desasignarPedido = (folio) => {
    const nuevosProductos = productos.map(p => {
      if (p.folio === folio && p.estatus === 'EN_PROCESO') {
        return { ...p, surtidorAsignado: null };
      }
      return p;
    });
    updateProductos(nuevosProductos);
  };

  const estadoAsignaciones = foliosActivos.map(folio => {
    const items = productos.filter(p => p.folio === folio);
    const asignadoA = items.find(p => p.surtidorAsignado)?.surtidorAsignado || 'Libre (Sin asignar)';
    const pendientes = items.filter(p => p.estatus === 'EN_PROCESO').length;
    return { folio, surtidores: asignadoA, totalLineas: items.length, pendientes };
  });

  return {
    productos, pedidosCompletados, tasaIncidencias, mejorSurtidor, incidenciasTop, tiempoPromedio,
    surtidoresActivos, auditoresActivos,
    surtidores, nuevoSurtidor, nuevoPinSurtidor, setNuevoSurtidor, setNuevoPinSurtidor, handleAgregarSurtidor, eliminarSurtidor,
    auditores, nuevoAuditor, nuevoPinAuditor, setNuevoAuditor, setNuevoPinAuditor, handleAgregarAuditor, eliminarAuditor,
    choferes, nuevoChofer, nuevoPinChofer, setNuevoChofer, setNuevoPinChofer, handleAgregarChofer, eliminarChofer,
    foliosActivos, folioSeleccionado, setFolioSeleccionado, surtidorSeleccionado, setSurtidorSeleccionado,
    asignarPedidoASurtidor, desasignarPedido, estadoAsignaciones
  };
}