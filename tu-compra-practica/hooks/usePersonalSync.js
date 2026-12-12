'use client';
import { useState, useEffect } from 'react';
import { surtidoresList, auditoresList } from '../models/LogisticaModel';

export function usePersonalSync() {
  const [surtidores, setSurtidores] = useState(surtidoresList || []);
  const [auditores, setAuditores] = useState(auditoresList || []);
  const [choferes, setChoferes] = useState([]);

  useEffect(() => {
    const cargarPersonal = async () => {
      try {
        const res = await fetch('/api/personal', { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();

        if (Array.isArray(data.surtidores) && data.surtidores.length > 0) {
          setSurtidores(data.surtidores);
        }
        if (Array.isArray(data.auditores) && data.auditores.length > 0) {
          setAuditores(data.auditores);
        }
        if (Array.isArray(data.choferes)) {
          setChoferes(data.choferes);
        }
      } catch (e) {
        console.error('Error sincronizando personal desde Supabase:', e);
      }
    };

    cargarPersonal();
    const interval = setInterval(cargarPersonal, 3000);
    return () => clearInterval(interval);
  }, []);

  return { surtidores, auditores, choferes };
}