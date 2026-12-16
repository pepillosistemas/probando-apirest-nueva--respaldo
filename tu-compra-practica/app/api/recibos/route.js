import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

export async function GET() {
  try {
    const { data, error } = await supabase
      .from('historial_recibos')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200);

    if (error) throw error;
    return NextResponse.json({ ok: true, data: data || [] });
  } catch (error) {
    console.error('Error consultando historial_recibos:', error);
    return NextResponse.json({ ok: false, error: 'Error al obtener historial' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const {
      folio,
      sucursal,
      recibio_nombre,
      total_enviado,
      total_recibido,
      total_faltantes,
      total_mermas,
      estatus_final,
      detalle_productos,
    } = body;

    if (!folio || !sucursal || !recibio_nombre) {
      return NextResponse.json({ ok: false, error: 'Faltan datos obligatorios' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('historial_recibos')
      .insert([
        {
          folio,
          sucursal,
          recibio_nombre,
          total_enviado: Number(total_enviado || 0),
          total_recibido: Number(total_recibido || 0),
          total_faltantes: Number(total_faltantes || 0),
          total_mermas: Number(total_mermas || 0),
          estatus_final: estatus_final || 'COMPLETO',
          detalle_productos: detalle_productos || [],
        },
      ])
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({ ok: true, data });
  } catch (error) {
    console.error('Error guardando historial_recibos:', error);
    return NextResponse.json({ ok: false, error: 'No se pudo guardar el recibo' }, { status: 500 });
  }
}