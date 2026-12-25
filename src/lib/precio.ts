/** Cálculo de precio y duración. La base de datos hace el cálculo definitivo al reservar;
 *  esto es la vista previa que ve la persona, y una prueba comprueba que coinciden. */
export type Tamano = "pequeno" | "mediano" | "grande";
export const TAMANOS: { valor: Tamano; etiqueta: string }[] = [
  { valor: "pequeno", etiqueta: "Pequeño" },
  { valor: "mediano", etiqueta: "Mediano" },
  { valor: "grande", etiqueta: "Grande" },
];

export type ServicioWeb = {
  id: string;
  nombre: string;
  tipo: "bano" | "corte" | "consulta";
  descripcion: string | null;
  imagen: string | null;
  precio_base: number;
  duracion_min: number;
  orden: number;
  tamanos: { tamano: Tamano; recargo: number; minutos_extra: number }[];
};
export type ExtraWeb = { id: string; nombre: string; precio: number; minutos: number };

export function calcular(servicio: ServicioWeb, tamano: Tamano, extras: ExtraWeb[]) {
  const t = servicio.tamanos.find((x) => x.tamano === tamano);
  const precio =
    Number(servicio.precio_base) +
    Number(t?.recargo ?? 0) +
    extras.reduce((a, e) => a + Number(e.precio), 0);
  const minutos =
    servicio.duracion_min + (t?.minutos_extra ?? 0) + extras.reduce((a, e) => a + e.minutos, 0);
  return { precio: Math.round(precio * 100) / 100, minutos };
}

export function dinero(n: number): string {
  const entero = Number.isInteger(n);
  return (
    "$" +
    n.toLocaleString("es-EC", { minimumFractionDigits: entero ? 0 : 2, maximumFractionDigits: 2 })
  );
}

export function duracion(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** Precio mínimo de un servicio (el del tamaño más barato). */
export function desde(servicio: ServicioWeb): number {
  const recargos = servicio.tamanos.map((t) => Number(t.recargo));
  return Number(servicio.precio_base) + (recargos.length ? Math.min(...recargos) : 0);
}
