import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const sucursal = searchParams.get('sucursal') || 'SK TAL';

    const TAMANO_PAGINA = 1000;
    let desde = 0;
    let todos = [];

    while (true) {
      const { data, error } = await supabase
        .from('existencias_central')
        .select(
          'clave, descripcion, ubicacion, existencia, minimo, maximo, cant_x_unidad, venta_diaria, venta_mensual, estatus_cat, emp, mer, vol_val, frac, abas, claves_alternas, presentaciones'
        )
        .eq('sucursal', sucursal)
        .order('clave', { ascending: true })
        .range(desde, desde + TAMANO_PAGINA - 1);

      if (error) throw error;
      if (!data || data.length === 0) break;

      todos = todos.concat(data);
      if (data.length < TAMANO_PAGINA) break;
      desde += TAMANO_PAGINA;
    }

    const formateado = todos.map((row) => ({
      clave: row.clave,
      desc: row.descripcion,
      ubicacion: row.ubicacion,
      existencia: Number(row.existencia || 0),
      minimo: Number(row.minimo || 0),
      maximo: Number(row.maximo || 0),
      cantXunidad: Number(row.cant_x_unidad || 1),
      ventaDiaria: Number(row.venta_diaria || 0),
      ventaMensual: Number(row.venta_mensual || 0),
      estatusCat: row.estatus_cat || '🟢',
      emp: row.emp || '🥫',
      mer: row.mer || '',
      volVal: row.vol_val || '',
      frac: Number(row.frac || 1),
      abas: Number(row.abas || 0.25),
      clavesAlternas: row.claves_alternas || [],
      presentaciones: row.presentaciones || [],
    }));

    return NextResponse.json({
      ok: true,
      total: formateado.length,
      data: formateado,
    });
  } catch (error) {
    console.error('Error consultando Supabase:', error);
    return NextResponse.json(
      { ok: false, error: 'No se pudieron obtener las existencias desde Supabase.' },
      { status: 500 }
    );
  }
}