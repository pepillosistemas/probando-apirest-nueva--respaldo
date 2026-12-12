import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';


const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

const DEFAULT_PERSONAL = { surtidores: [], auditores: [], choferes: [] };

export async function GET() {
  try {
    const { data, error } = await supabase
      .from('estado_logistica')
      .select('datos')
      .eq('id', 'personal')
      .single();

    if (error && error.code !== 'PGRST116') throw error;

    const personal = data?.datos || DEFAULT_PERSONAL;
    return NextResponse.json(
      {
        surtidores: Array.isArray(personal.surtidores) ? personal.surtidores : [],
        auditores: Array.isArray(personal.auditores) ? personal.auditores : [],
        choferes: Array.isArray(personal.choferes) ? personal.choferes : [],
      },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (error) {
    console.error('Error GET /api/personal:', error);
    return NextResponse.json(DEFAULT_PERSONAL, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const datos = {
      surtidores: Array.isArray(body.surtidores) ? body.surtidores : [],
      auditores: Array.isArray(body.auditores) ? body.auditores : [],
      choferes: Array.isArray(body.choferes) ? body.choferes : [],
    };

    const { error } = await supabase
      .from('estado_logistica')
      .upsert({
        id: 'personal',
        datos,
        actualizado_en: new Date().toISOString(),
      });

    if (error) throw error;

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Error POST /api/personal:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}