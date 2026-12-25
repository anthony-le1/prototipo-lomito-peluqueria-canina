// Respaldo de la base local y limpieza de los de más de 30 días (plazo de CUMPLIMIENTO.md).
// Uso: node scripts/respaldo.mjs [carpeta]   ·   Para otra base, usa `supabase db dump --db-url ...`.
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, statSync, unlinkSync, existsSync } from "node:fs";
import { join } from "node:path";

const carpeta = process.argv[2] ?? "backups";
const DIAS = 30;
mkdirSync(carpeta, { recursive: true });
const marca = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const archivo = join(carpeta, `lomito-${marca}.sql`);

// Esquema y datos del esquema public (los usuarios de acceso se vuelven a invitar)
execFileSync(
  "npx",
  ["supabase", "db", "dump", "--local", "--data-only", "--schema", "public", "-f", archivo],
  { stdio: "inherit", shell: true },
);
if (!existsSync(archivo) || statSync(archivo).size === 0)
  throw new Error("El respaldo quedó vacío");
console.log(`Respaldo creado: ${archivo} (${Math.round(statSync(archivo).size / 1024)} KB)`);

const limite = Date.now() - DIAS * 864e5;
for (const f of readdirSync(carpeta)) {
  const ruta = join(carpeta, f);
  if (/^lomito-.*\.sql$/.test(f) && statSync(ruta).mtimeMs < limite) {
    unlinkSync(ruta);
    console.log(`Borrado por antiguo: ${f}`);
  }
}
