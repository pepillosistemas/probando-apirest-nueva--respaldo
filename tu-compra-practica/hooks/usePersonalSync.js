'use client';
import { useState, useEffect } from 'react';
import { surtidoresList, auditoresList } from '../models/LogisticaModel';

export function usePersonalSync() {
    const [surtidores, setSurtidores] = useState([]);
    const [auditores, setAuditores] = useState([]);
    const [choferes, setChoferes] = useState([]); // 🚐 AGREGAMOS CHOFERES

    // 1. CARGA INICIAL Y ESCUCHADOR EN TIEMPO REAL
    useEffect(() => {
        const loadData = () => {
            const savedSurtidores = localStorage.getItem('TCP_SURTIDORES');
            const savedAuditores = localStorage.getItem('TCP_AUDITORES');
            const savedChoferes = localStorage.getItem('TCP_CHOFERES');
            
            setSurtidores(savedSurtidores ? JSON.parse(savedSurtidores) : surtidoresList);
            setAuditores(savedAuditores ? JSON.parse(savedAuditores) : auditoresList);
            setChoferes(savedChoferes ? JSON.parse(savedChoferes) : []);
        };

        // Cargamos la primera vez
        loadData();

        // 2. MAGIA DE TIEMPO REAL
        const handleStorageChange = (e) => {
            if (!e.key || e.key === 'TCP_SURTIDORES' || e.key === 'TCP_AUDITORES' || e.key === 'TCP_CHOFERES') {
                loadData();
            }
        };

        window.addEventListener('storage', handleStorageChange);
        
        // Simulación de polling local
        const interval = setInterval(loadData, 2000); 

        return () => {
            window.removeEventListener('storage', handleStorageChange);
            clearInterval(interval);
        };
    }, []);

    // 3. GUARDADO 100% LOCAL
    const updatePersonal = (nuevosSurtidores, nuevosAuditores, nuevosChoferes) => {
        if (nuevosSurtidores) {
            setSurtidores(nuevosSurtidores);
            localStorage.setItem('TCP_SURTIDORES', JSON.stringify(nuevosSurtidores));
            window.dispatchEvent(new Event('storage'));
        }
        if (nuevosAuditores) {
            setAuditores(nuevosAuditores);
            localStorage.setItem('TCP_AUDITORES', JSON.stringify(nuevosAuditores));
            window.dispatchEvent(new Event('storage'));
        }
        if (nuevosChoferes) {
            setChoferes(nuevosChoferes);
            localStorage.setItem('TCP_CHOFERES', JSON.stringify(nuevosChoferes));
            window.dispatchEvent(new Event('storage'));
        }
    };

    return { surtidores, auditores, choferes, updatePersonal };
}