'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';

export default function MainLayout({ children }) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  if (!isMounted) return <div className="bg-[#0b0f19] h-screen"></div>;

  return (
    <div className="flex flex-col h-screen bg-[#0b0f19] text-white overflow-hidden font-sans">
      
      {/* HEADER GLOBAL SUPERIOR (MENÚ HAMBURGUESA LÍMPIO) */}
      <header className="bg-[#131b2c] border-b border-[#1e293b] px-3 py-2 flex justify-between items-center shadow-lg shrink-0 z-40">
        <div className="flex items-center space-x-3">
          <button onClick={() => setIsSidebarOpen(true)} className="text-white hover:text-[#00f0b5] text-xl p-1 transition">
            ☰
          </button>
          <div className="flex flex-col">
            <span className="font-black text-[#00f0b5] text-xs leading-none tracking-widest">TCP LOGÍSTICA</span>
            <span className="font-bold text-slate-400 font-mono text-[10px] mt-0.5">SISTEMA DE CONTROL 360</span>
          </div>
        </div>
      </header>

      {isSidebarOpen && (
        <div className="fixed inset-0 bg-black/80 z-50 transition-opacity">
          <div className="w-64 bg-[#131b2c] h-full border-r border-[#1e293b] flex flex-col shadow-2xl">
            <div className="p-4 border-b border-[#1e293b] flex justify-between items-center">
              <span className="font-black text-white text-lg">MENÚ</span>
              <button onClick={() => setIsSidebarOpen(false)} className="text-slate-400 hover:text-white text-xl p-1">✕</button>
            </div>
            <div className="p-4 flex flex-col space-y-4 flex-1">
              <div className="flex flex-col space-y-2">
                <span className="text-[10px] text-slate-400 font-bold uppercase mb-1">Módulos Operativos</span>
                
                <Link href="/surtidor" onClick={() => setIsSidebarOpen(false)} className="px-3.5 py-3 rounded-lg text-xs transition bg-[#1e293b] text-slate-300 hover:bg-[#00f0b5] hover:text-slate-900 font-bold flex items-center space-x-3">
                  <span className="text-base">📦</span>
                  <span>Surtidor 360</span>
                </Link>
                
                <Link href="/auditoria" onClick={() => setIsSidebarOpen(false)} className="px-3.5 py-3 rounded-lg text-xs transition bg-[#1e293b] text-slate-300 hover:bg-amber-400 hover:text-slate-900 font-bold flex items-center space-x-3">
                  <span className="text-base">🛡️</span>
                  <span>Auditoría Surtido </span>
                </Link>

                {/* NUEVO ENLACE AL MÓDULO DE EMBARQUE */}
                <Link href="/embarque" onClick={() => setIsSidebarOpen(false)} className="px-3.5 py-3 rounded-lg text-xs transition bg-[#1e293b] text-slate-300 hover:bg-blue-500 hover:text-white font-bold flex items-center space-x-3">
                  <span className="text-base">🚚</span>
                  <span>Auditoría Embarques </span>
                </Link>
                
                <Link href="/entrega" onClick={() => setIsSidebarOpen(false)} className="px-3.5 py-3 rounded-lg text-xs transition bg-[#1e293b] text-slate-300 hover:bg-violet-600 hover:text-white font-bold flex items-center space-x-3 mt-2">
                  <span className="text-base">🚐</span>
                  <span>Entrega a Tienda (Chofer)</span>
                </Link>

                {/* NUEVO ENLACE A RECIBO SUCURSAL */}
                <Link href="/recibo-sucursal" onClick={() => setIsSidebarOpen(false)} className="px-3.5 py-3 rounded-lg text-xs transition bg-[#1e293b] text-slate-300 hover:bg-emerald-500 hover:text-slate-900 font-bold flex items-center space-x-3">
                  <span className="text-base">🏪</span>
                  <span>Recibo Sucursal</span>
                </Link>
 
                <Link href="/direccion" onClick={() => setIsSidebarOpen(false)} className="px-3.5 py-3 rounded-lg text-xs transition bg-[#1e293b] text-slate-300 hover:bg-cyan-400 hover:text-slate-900 font-bold flex items-center space-x-3">
                  <span className="text-base">📊</span>
                  <span>Panel Dirección</span>
                </Link>
                
              </div>
            </div>
            <div className="p-4 border-t border-[#1e293b] text-center">
              <span className="text-[9px] text-slate-500">Tu Compra Práctica v2.0</span>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-hidden">
        {children}
      </div>
    </div>
  );
}