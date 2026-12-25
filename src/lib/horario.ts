export type FilaHorario = { dia_semana: number; abre: string | null; cierra: string | null };
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const hm = (t: string) => t.slice(0, 5);

/** Agrupa días seguidos con el mismo horario: «Lunes a sábado: 09:00–19:00», «Domingo: cerrado». */
export function resumenHorario(filas: FilaHorario[]): string[] {
  const orden = [1, 2, 3, 4, 5, 6, 0];
  const por = new Map(filas.map((f) => [f.dia_semana, f]));
  const texto = (d: number) => {
    const f = por.get(d);
    return f?.abre && f.cierra ? `${hm(f.abre)}–${hm(f.cierra)}` : "cerrado";
  };
  const grupos: { dias: number[]; texto: string }[] = [];
  for (const d of orden) {
    const t = texto(d);
    const ultimo = grupos.at(-1);
    if (ultimo && ultimo.texto === t) ultimo.dias.push(d);
    else grupos.push({ dias: [d], texto: t });
  }
  const mayus = (s: string) => s[0].toUpperCase() + s.slice(1);
  return grupos.map((g) => {
    const nombre =
      g.dias.length === 1
        ? DIAS[g.dias[0]]
        : g.dias.length === 2
          ? `${DIAS[g.dias[0]]} y ${DIAS[g.dias[1]]}`
          : `${DIAS[g.dias[0]]} a ${DIAS[g.dias.at(-1)!]}`;
    return `${mayus(nombre)}: ${g.texto}`;
  });
}
