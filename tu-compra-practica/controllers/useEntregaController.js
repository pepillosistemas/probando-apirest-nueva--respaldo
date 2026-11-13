'use client';
import { useState } from 'react';
import { useProductosSync } from '../hooks/useProductosSync';

export function useEntregaController(folioActivo) {
  const { productos, updateProductos } = useProductosSync();
  
  const [currentItem, setCurrentItem] = useState(null);
  const [duplicateError, setDuplicateError] = useState('');

  // Solo traemos los que ya pasaron por Embarque (cantEmbarque > 0)
  const foliosList = Object.values(productos.reduce((acc, p) => {
    const cantEmb = p.cantEmbarque || 0;
    if (cantEmb === 0) return acc; 

    if (!acc[p.folio]) {
      acc[p.folio] = { folio: p.folio, items: [], totalEmbarcado: 0, totalEntregado: 0, sucursal: p.sucursal || 'TCP MATRIZ' };
    }
    
    acc[p.folio].items.push(p);
    acc[p.folio].totalEmbarcado++;
    if ((p.cantEntrega || 0) >= cantEmb) acc[p.folio].totalEntregado++;
    return acc;
  }, {}));

  const itemsActivos = productos.filter(p => p.folio === folioActivo && (p.cantEmbarque || 0) > 0);
  const entregadosCount = itemsActivos.filter(p => (p.cantEntrega || 0) >= p.cantEmbarque).length;

  const handleScanCode = (code) => {
    const item = itemsActivos.find(p => p.clave === code || p.cajaEmpaque === code);
    
    if (!item) { 
      setDuplicateError(`¡ERROR!: El código o caja ${code} no viene en este viaje.`); 
      return false; 
    }
    if ((item.cantEntrega || 0) >= item.cantEmbarque) { 
      setDuplicateError(`¡ALERTA!: El producto ${item.clave} ya fue bajado en la tienda 🏪.`); 
      return false; 
    }
    
    setDuplicateError(''); 
    setCurrentItem(item); 
    return true;
  };

  const handleConfirmCantidad = (cantidad) => {
    if (!currentItem) return false;
    const cantEscrita = parseInt(cantidad);
    if (isNaN(cantEscrita) || cantEscrita <= 0) return false;

    const cantMeta = currentItem.cantEmbarque; // La meta es lo que subió el de embarque
    const yaEntregado = currentItem.cantEntrega || 0;
    const nuevoTotal = yaEntregado + cantEscrita;

    if (nuevoTotal > cantMeta) { 
      setDuplicateError(`¡DISCREPANCIA!: Intentas entregar ${nuevoTotal} pcs, pero solo subiste ${cantMeta}.`); 
      return false; 
    }

    const nuevosProductos = productos.map(p => {
      if (p.clave === currentItem.clave && p.folio === folioActivo) {
        return { ...p, cantEntrega: nuevoTotal };
      }
      return p;
    });

    updateProductos(nuevosProductos); 
    setCurrentItem(null); 
    setDuplicateError(''); 
    return true;
  };

  const revertirEntrega = (claveProducto) => {
    const nuevosProductos = productos.map(p => {
      if (p.clave === claveProducto && p.folio === folioActivo) {
        return { ...p, cantEntrega: 0 };
      }
      return p;
    });
    updateProductos(nuevosProductos);
  };

  return {
    foliosList, itemsActivos, entregadosCount, currentItem, duplicateError, 
    handleScanCode, handleConfirmCantidad, revertirEntrega 
  };
}