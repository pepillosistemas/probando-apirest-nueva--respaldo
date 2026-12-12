import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';


const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

export async function GET() {
  try {
    const { data, error } = await supabase
      .from('estado_logistica')
      .select('datos')
      .eq('id', 'productos')
      .single();

    if (error) throw error;

    return NextResponse.json(data?.datos || [], {
      headers: { 'Cache-Control': 'no-store, max-age=0' },
    });
  } catch (error) {
    console.error('Error GET /api/productos:', error);
    return NextResponse.json([], { status: 500 });
  }
}

export async function POST(request) {
  try {
    const nuevosProductos = await request.json();

    const { error } = await supabase
      .from('estado_logistica')
      .upsert({
        id: 'productos',
        datos: Array.isArray(nuevosProductos) ? nuevosProductos : [],
        actualizado_en: new Date().toISOString(),
      });

    if (error) throw error;

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Error POST /api/productos:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}