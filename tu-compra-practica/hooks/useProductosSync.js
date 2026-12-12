'use client';
import { useState, useEffect, useRef } from 'react';

export function useProductosSync() {
  const [productos, setProductos] = useState([]);
  const guardandoRef = useRef(false);

  useEffect(() => {
    const fetchData = async () => {
      if (guardandoRef.current) return;
      try {
        const res = await fetch('/api/productos', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data) && !guardandoRef.current) {
            setProductos(data);
          }
        }
      } catch (e) {
        console.error('Error conectando a la base de datos', e);
      }
    };

    fetchData();
    const interval = setInterval(fetchData, 1500);

    return () => clearInterval(interval);
  }, []);

  const updateProductos = async (nuevosProductos) => {
    guardandoRef.current = true;
    setProductos(nuevosProductos);
    try {
      await fetch('/api/productos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nuevosProductos),
      });
    } catch (e) {
      console.error('Error guardando en el servidor central', e);
    } finally {
      guardandoRef.current = false;
    }
  };

  return { productos, updateProductos };
}