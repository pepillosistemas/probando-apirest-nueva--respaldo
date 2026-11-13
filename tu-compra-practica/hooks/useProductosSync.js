'use client';
import { useState, useEffect } from 'react';
import { initialProductosData } from '../models/LogisticaModel';

export function useProductosSync() {
    const [productos, setProductos] = useState(initialProductosData);

    // Consulta automática a la base de datos central (API)
    useEffect(() => {
        const fetchData = async () => {
            try {
                const res = await fetch('/api/productos');
                if (res.ok) {
                    const data = await res.json();
                    setProductos(data);
                }
            } catch (e) {
                console.error("Error conectando a la base de datos", e);
            }
        };
        
        fetchData(); // Trae los datos al abrir la pantalla
        const interval = setInterval(fetchData, 1000); // Sincroniza cada segundo en vivo
        
        return () => clearInterval(interval);
    }, []);

    // Función para guardar en la base de datos
    const updateProductos = async (nuevosProductos) => {
        setProductos(nuevosProductos); // Actualiza la pantalla local de inmediato
        try {
            await fetch('/api/productos', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(nuevosProductos)
            });
        } catch (e) {
            console.error("Error guardando en el servidor central", e);
        }
    };

    return { productos, updateProductos };
}