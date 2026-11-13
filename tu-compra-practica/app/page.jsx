'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    // Redirigimos automáticamente al Surtidor al abrir la app
    router.push('/surtidor');
  }, [router]);

  return (
    <div className="flex items-center justify-center h-screen bg-[#0b0f19] text-slate-400 font-bold">
      <p>Cargando Suite Logística...</p>
    </div>
  );
}