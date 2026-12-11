# Cómo trabajamos en Trafiker

## Ramas
- `main` está **siempre estable**: nunca se hace push directo a `main`.
- Cada cambio va en su propia rama, con un prefijo:
  - `feat/...` para funcionalidad nueva (ej. `feat/recolector-rss`)
  - `fix/...` para corregir errores (ej. `fix/fechas-gdelt`)
  - `docs/...` para documentación (ej. `docs/readme-instalacion`)

```bash
git switch main && git pull          # parte de main actualizado
git switch -c feat/mi-cambio         # crea la rama
```

## Especificaciones (OpenSpec)
Todo cambio de lógica o funcionalidad se escribe antes de programarlo, con [OpenSpec](https://openspec.dev).

Instalación, una vez por computador (requiere Node 22.20 o más nuevo):
```bash
npm install -g @fission-ai/openspec@latest
openspec config set telemetry.enabled false   # el proyecto es privado
```
Las skills de Claude Code (`/openspec-*`) ya vienen en el repo, en `.agents/skills/` y `.claude/skills/`. Si faltan o se desactualizan: `openspec update`.

Ciclo de un cambio, en la misma rama y el mismo PR:

| Paso | En Claude Code | Qué pasa |
|---|---|---|
| 1. Explorar | `/openspec-explore` | Se piensa la idea, sin tocar código. |
| 2. Proponer | `/openspec-propose` | Crea `openspec/changes/<nombre>/`: `proposal.md`, `specs/`, `design.md` y `tasks.md`. Se sube como PR en borrador. |
| 3. Revisar | — | La autora (y la otra persona, si quiere) lee y ajusta la propuesta. |
| 4. Aplicar | `/openspec-apply-change` | Se programa y se marcan las casillas de `tasks.md`. |
| 5. Archivar | `/openspec-archive-change` | Los requisitos pasan a `openspec/specs/` y la carpeta se mueve a `openspec/changes/archive/`. Se hace antes del merge. |

Comandos útiles: `openspec list` (cambios en curso), `openspec show <nombre>`, `openspec validate --all`.

Se puede saltar OpenSpec en arreglos pequeños sin cambio de comportamiento: erratas, estilos o dependencias.

## Variables de entorno
Las claves nunca van en git ni en el chat. Cada carpeta tiene un `.env.example` con los **nombres** de las variables. Cópialo y pon los valores en la copia, que git ignora:
- `web/.env.example` → `web/.env.local` (la app web)
- `.env.example` → `.env` (la recolección y el análisis)

| Variable | Dónde | Qué es | ¿Llega al navegador? |
|---|---|---|---|
| `DATA_SOURCE` | `web/` | De dónde lee la app: `mocks` (datos de ejemplo, el valor por defecto) o `supabase`. | No |
| `NEXT_PUBLIC_SUPABASE_URL` | `web/` | Dirección de la base de datos. En local la da `supabase status`. | Sí: no es secreta |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `web/` | Llave pública. Solo deja hacer lo que permiten las reglas de la base (RLS). | Sí: no es secreta |
| `SUPABASE_SERVICE_ROLE_KEY` | `web/` y raíz | Llave del servidor. **Se salta las reglas de la base**: solo la usa código de servidor. | **Nunca** |
| `SUPABASE_URL` | raíz | Dirección de la base de datos, para la recolección y el análisis. | No |
| `GOOGLE_FACTCHECK_API_KEY` | raíz | Google Fact Check Tools, para buscar verificaciones. | No |

Ambientes:
- **Local:** valores de `supabase status`, después de `supabase start`.
- **Vercel (previews y producción):** mientras no se conecte el proyecto remoto, `DATA_SOURCE=mocks` y sin llaves de Supabase.

## Commits (Conventional Commits)
Formato: `tipo: descripción corta en minúscula`

| Tipo | Cuándo | Ejemplo |
|---|---|---|
| `feat:` | algo nuevo | `feat: leer feeds de medios.yaml` |
| `fix:` | corrige un error | `fix: quitar duplicados por URL canónica` |
| `docs:` | solo documentación | `docs: explicar variables de .env` |
| `chore:` | mantenimiento | `chore: actualizar dependencias` |
| `refactor:` | reorganiza sin cambiar el resultado | `refactor: separar parser de GDELT` |

Un commit = un cambio con sentido propio.

## Pull Requests
```bash
git push -u origin feat/mi-cambio    # sube la rama
gh pr create --fill                  # abre el PR con el título/cuerpo del commit
gh pr view --web                     # revísalo en GitHub
gh pr merge --squash --delete-branch # al aprobarlo: une a main y borra la rama
git switch main && git pull          # trae main actualizado
```

Antes de pedir revisión: ningún `.env`, clave ni dato de `data/` o `reportes/` en el diff.

## Ver una rama sin bajarla (previews de Vercel)
Vercel publica cada rama que se sube a GitHub en su propio enlace. Así se revisa el trabajo de la otra persona en el navegador, sin `git switch` ni `npm run dev`.

- **En el PR:** el bot de Vercel deja un comentario con el enlace **Preview**, y en la página del PR aparece el botón *View deployment*. Cada push nuevo a la rama actualiza ese enlace.
- **Desde la terminal:** `gh pr view <número> --comments` muestra el comentario de Vercel con el enlace.
- **Enlace fijo de la rama:** `https://trafiker-git-<rama>-atraffic.vercel.app` siempre muestra el último push de esa rama (las `/` del nombre se vuelven `-`). Ej.: `alejo/feat-interfaz-visual` → `https://trafiker-git-alejo-feat-interfaz-visual-atraffic.vercel.app`.
- **`main` es producción:** al unir un PR, Vercel publica `main` en `https://trafiker.vercel.app`.
- **Quién los ve:** los previews piden iniciar sesión en Vercel con una cuenta del equipo `atraffic`. Ojo: en el plan gratis (Hobby) el enlace de producción `trafiker.vercel.app` **es público**.

Configuración en Vercel (equipo `atraffic`, proyecto `trafiker`): **Root Directory = `web`**, rama de producción `main`, conectado a GitHub. El resto está en `web/vercel.json`.

## Versiones (SemVer: `vMAYOR.MENOR.PARCHE`)
- **PARCHE** (`v0.1.1`): correcciones.
- **MENOR** (`v0.2.0`): funcionalidad nueva compatible.
- **MAYOR** (`v1.0.0`): cambios que rompen lo anterior. Mientras estemos en `0.x`, el proyecto es piloto.

Hitos previstos:
- `v0.1.0`: primer prototipo del reporte diario.

Publicar una versión (siempre desde `main` actualizado):
```bash
git switch main && git pull
git tag -a v0.1.0 -m "v0.1.0: primer prototipo del reporte diario"
git push origin v0.1.0
gh release create v0.1.0 --title "v0.1.0" --notes "Qué cambió: ..."
```
Las notas del release listan los cambios desde la versión anterior (`gh release create --generate-notes` las arma a partir de los PR).

## Protección de `main`
Regla: no hay push directo a `main`; todo entra por PR. Si el plan de GitHub lo permite, se refuerza en Settings > Branches.
