// Esta línea apaga la validación experimental de Next.js para esta ruta,
// quitando el error de "Instant Server / dropped from rendering".
export const instant = false;

export default function DireccionLayout({ children }) {
  return <>{children}</>;
}


