import { NextResponse } from 'next/server';
// Importamos tu archivo semilla original
import { initialProductosData } from '../../../models/LogisticaModel';

// Esta es la RAM de tu HP EliteDesk. 
// Al arrancar, toma los datos de tu LogisticaModel automáticamente.
let globalProductos = [...initialProductosData];

export async function GET() {
    return NextResponse.json(globalProductos);
}

export async function POST(request) {
    const data = await request.json();
    globalProductos = data; // Actualiza la base de datos central en 1 milisegundo
    return NextResponse.json({ success: true });
}