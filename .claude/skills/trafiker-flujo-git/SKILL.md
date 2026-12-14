---
name: trafiker-flujo-git
description: Úsala SIEMPRE al empezar una sesión en el repo de Trafiker y antes de cualquier cambio de código, commit, push, rebase, merge o Pull Request. Contiene el contexto del proyecto, la rutina para revisar los últimos cambios en origin y las reglas para no pisar el trabajo de la otra persona.
---

# Trafiker: flujo de trabajo con git

En el repo trabajan dos personas, **Majo** y **Alejandro**, cada una con su propio Claude Code. Esta skill sirve para que ninguna pise el trabajo de la otra y para que `main` siempre funcione.

Explica cada paso en español y en lenguaje simple. Majo está aprendiendo, así que cuando aparezca un concepto (rama, rebase, PR, skill, agente…) explícalo en una frase.

---

## 1. Contexto de Trafiker

**Qué es:** un radar diario de noticias y tendencias políticas en Colombia, con IA. Es un proyecto privado de uso interno.

**Flujo del radar** (según el `README.md`):
1. **Recolectar:** cada madrugada trae notas de medios colombianos (RSS, GDELT) → `data/AAAA-MM-DD.json`.
2. **Agrupar por hecho:** junta las notas que hablan del mismo suceso.
3. **Detectar tendencias:** marca los temas que están subiendo.
4. **Verificar:** marca los datos dudosos cruzándolos con fact-checkers, siempre con el enlace a la fuente.
5. **Reportar:** genera un resumen en Markdown → `reportes/AAAA-MM-DD.md`.
6. **Ideas de contenido:** el reporte incluye propuestas de contenido para el día.

> Pendiente: el plan habla de 7 pasos, pero el repo todavía no los tiene escritos. Cuando Majo los defina, hay que reemplazar esta lista.

**Estado actual** (diciembre de 2026):
- `main` tiene la app web en Next.js (`web/`) con datos de ejemplo (`web/src/mocks/`), OpenSpec (`openspec/`) y el criterio de selección calibrado.
- La rama `majo/feat-base-de-datos` (PR #11) agrega la base de datos Supabase (`supabase/`): tablas, permisos (RLS), datos de ejemplo, cuentas de prueba y Hoy leyendo de la base con `DATA_SOURCE=supabase`.
- Todavía faltan la recolección real (`scripts/`) y conectar a la base las demás pantallas.

**Reglas del producto** (vienen de `CLAUDE.md`):
- *Privacidad:* nada se publica ni se envía a nadie. La única excepción es el código, que va al repo **privado** `trafiker` en GitHub. `data/` y `reportes/` nunca se suben.
- *Fuentes:* los RSS de El Tiempo y Google News son solo para uso personal no comercial, dentro de este piloto. Nada de scraping de X/Twitter: X queda para una fase posterior con su API oficial.
- *GDELT:* como máximo, 1 petición cada 5 segundos.
- *Veracidad:* no inventar datos, cifras ni citas. Cada hallazgo lleva el enlace de su fuente. No asignar línea editorial por cuenta propia: se deja `a validar` hasta que la usuaria la ponga.
- *Secretos:* nunca pedir ni pegar claves o tokens en el chat. Las claves van en `.env`, que git ignora. `.env.example` solo lleva los nombres de las variables, sin valores.
- *Forma de trabajo:* paso a paso, y pedir OK antes de instalar cosas, crear archivos grandes o hacer cambios en GitHub.

---

## 2. Rutina de inicio de sesión

Haz esto al empezar, antes de tocar cualquier archivo:

```bash
git status                                   # ¿en qué rama estoy? ¿hay cambios sin guardar?
git fetch --prune origin                     # trae lo nuevo de GitHub y olvida las ramas que ya se borraron allá
git log --format='%h %an (%ar): %s' main..origin/main   # commits nuevos en main que aún no tengo
git diff --stat main origin/main             # qué archivos cambiaron
gh pr list                                   # PRs abiertos y de quién son
```

Después **cuéntale a la usuaria en lenguaje simple** qué hay de nuevo. Por ejemplo: "Alejandro unió ayer un PR que agrega el recolector de RSS; cambió `scripts/recolectar.py` y `config/medios.yaml`". Si no hay nada nuevo, dilo también.

Luego actualiza `main`:

- **Si estás en `main` y no hay cambios sin guardar:** `git pull --rebase origin main`.
- **Si estás en tu rama sin cambios sin guardar:** `git fetch origin main:main` actualiza `main` sin cambiar de rama. Después ofrece `git rebase origin/main` para traer esos cambios a tu rama.
- **Si hay cambios sin guardar:** no cambies de rama ni hagas rebase. Pregunta antes si se commitean o se guardan con `git stash`.

Si `gh` no está instalado, avisa y pide OK antes de instalarlo (`brew install gh` y luego `gh auth login`). Mientras tanto, los PRs se ven en https://github.com/almanma/trafiker/pulls.

---

## 3. Flujo para cada cambio

1. **Una rama por cambio, con el prefijo de su autor:** `majo/<tipo>-<tema>` o `alejo/<tipo>-<tema>`. Los tipos son los de `CONTRIBUTING.md`: `feat`, `fix`, `docs`, `chore`, `refactor`. Ejemplos: `majo/feat-recolector-rss`, `alejo/fix-fechas-gdelt`.
   ```bash
   git switch main && git pull --rebase origin main
   git switch -c majo/feat-mi-cambio
   ```
2. **Antes de editar, revisa si algún PR abierto toca los mismos archivos:**
   ```bash
   gh pr list --json number,title,author,headRefName
   gh pr diff <número> --name-only          # archivos que toca ese PR
   ```
   Si coinciden, avisa a la usuaria antes de seguir. Lo mejor es coordinarse con la otra persona o esperar a que se una su PR.

   Para **ver** cómo va la rama de la otra persona, no hagas `git switch` a su rama: dale a la usuaria el enlace del preview de Vercel que está en el PR (`gh pr view <número> --comments`). Ver "Ver una rama sin bajarla" en `CONTRIBUTING.md`.
3. **Si el cambio toca lógica o funcionalidad, primero la propuesta de OpenSpec.** OpenSpec es la forma de escribir un cambio antes de programarlo, y todo queda en la carpeta `openspec/`.
   - `/openspec-propose` crea `openspec/changes/<nombre>/` con `proposal.md` (por qué y qué), `specs/` (requisitos con escenarios CUANDO → ENTONCES), `design.md` si hace falta, y `tasks.md` (tareas con casillas).
   - Haz commit de la propuesta (`docs: propuesta <nombre>`) y ábrela como **PR en borrador**. Así la otra persona ve qué viene antes de que exista el código.
   - Espera el OK de la usuaria sobre la propuesta. Luego programa con `/openspec-apply-change`, que va marcando las casillas de `tasks.md`.
   - Antes de pedir el merge, cierra el cambio con `/openspec-archive-change`. Ese paso pasa los requisitos a `openspec/specs/` y mueve la carpeta a `openspec/changes/archive/`. Así `main` siempre tiene las specs al día.
   - `openspec validate --all` revisa que todo esté bien escrito. `openspec list` muestra los cambios en curso. Si la otra persona tiene un cambio en curso que toca la misma capacidad (la misma carpeta dentro de `specs/`), avisa antes de seguir.
   - Se puede saltar OpenSpec en arreglos pequeños sin cambio de comportamiento: erratas, estilos o dependencias.
4. **Commits con Conventional Commits:** `tipo: descripción corta en minúscula`, por ejemplo `feat: leer feeds de medios.yaml`. Un commit es un cambio con sentido propio. Agrega los archivos por nombre (`git add ruta/archivo`), nunca con `git add -A` a ciegas.
5. **Antes de cada push, haz rebase sobre `origin/main`:**
   ```bash
   git fetch origin
   git rebase origin/main
   ```
   Si hay conflictos, para y explícale a la usuaria qué choca con qué. No los resuelvas borrando el cambio de la otra persona.
6. **Sube solo tu propia rama:**
   ```bash
   git push -u origin majo/feat-mi-cambio
   ```
   Si la rama ya estaba en GitHub y le hiciste rebase, usa `git push --force-with-lease`, que es la versión segura del force push. Solo se puede en tu propia rama, nunca en `main` ni en ramas ajenas.
7. **Abre el PR con `gh`:**
   ```bash
   gh pr create --fill                      # usa --draft si está a medias
   ```
   **Vista previa sin localhost:** Vercel publica cada rama sola en cada push, con una URL fija por rama (la `/` del nombre pasa a `-`):
   `https://trafiker-git-<rama>-atraffic.vercel.app`, por ejemplo `https://trafiker-git-alejo-feat-interfaz-visual-atraffic.vercel.app`.
   Pon esa URL en el cuerpo del PR para que la otra persona pruebe sin correr nada en local. Mientras «Deployment Protection» esté activa en Vercel, pide iniciar sesión con una cuenta del equipo `atraffic`.
8. **Une el PR con squash merge** (`gh pr merge --squash --delete-branch`) solo si la otra persona lo revisó y aprobó, o si la usuaria da un OK explícito en ese momento. Nunca lo unas por iniciativa propia. Después: `git switch main && git pull --rebase origin main`.

---

## 4. Base de datos local (Supabase)

La guía paso a paso está en el `README.md` («La web con la base local»). Lo esencial:

- **Arrancar:** abre Docker Desktop, y desde la raíz del repo `supabase start`. Luego `supabase db reset` crea las tablas y carga los datos de ejemplo (`supabase/seed.sql` y `supabase/seeds/*.sql`).
- **`web/.env.local`:** se arma con `supabase status -o env` y `sed`, como dice el README, para que las llaves nunca aparezcan en pantalla ni en el chat. `DATA_SOURCE=mocks` usa los datos de ejemplo del código; `DATA_SOURCE=supabase`, la base local con login.
- **Cuentas de prueba:** sus contraseñas están solo en `supabase/seed.sql`. Nunca las escribas en el chat.
- **Si cambias el esquema:** crea una migración nueva (`supabase migration new <nombre>`), nunca edites una que ya está en `main`. Después `supabase db reset`, `supabase test db` y regenera los tipos (`supabase gen types typescript --local > web/src/lib/db/database.types.ts`). Si cambian los mocks, regenera el seed con `npm run seed:generar` (en `web/`).
- **Proyecto remoto (`Atraffiker`):** `supabase db push` solo con OK explícito de la usuaria, y primero `--dry-run`. Nada de datos reales hasta decidir la región.
- La CLI de `supabase` a veces se queda esperando después de terminar: si ya mostró el resultado, ciérrala con Ctrl + C.

---

## 5. Prohibido

- Hacer force push a `main`, o cualquier push directo a `main`.
- Usar `git reset --hard`, `git clean` o `git checkout -- .` sin un OK explícito de la usuaria, porque borran trabajo sin vuelta atrás.
- Borrar ramas ajenas, locales o remotas (`alejo/…` si eres Majo, `majo/…` si eres Alejandro).
- Commitear `.env`, claves, tokens o datos de `data/` y `reportes/`.
- Reescribir el historial de `main` (rebase, amend o reset sobre commits que ya están en `origin/main`).

Si alguna de estas acciones parece necesaria, detente, explica por qué y espera instrucciones.

---

## 6. Cierre de sesión

1. Haz commit de lo que esté listo y súbelo a tu rama (siguiendo el paso 5 del flujo).
2. Si el trabajo está a medias, abre o deja el PR **en borrador**: `gh pr create --draft --fill`. Así la otra persona ve en qué estás trabajando.
3. Deja un resumen de 3 líneas:
   - **Hecho:** qué cambió hoy.
   - **Pendiente:** qué falta y en qué rama o PR está.
   - **Ojo:** posibles choques con el trabajo de la otra persona, o decisiones por tomar.

---

## 7. Checklist antes de cada push

- [ ] Estoy en mi propia rama (`majo/…` o `alejo/…`), no en `main`.
- [ ] Hice `git fetch` y `git rebase origin/main` sin conflictos pendientes.
- [ ] Ningún PR abierto de la otra persona toca los mismos archivos, o ya lo hablamos.
- [ ] Los commits siguen Conventional Commits (`feat:`, `fix:`, `docs:`, …).
- [ ] `git diff --cached` no tiene `.env`, claves, tokens ni nada de `data/` o `reportes/`.
- [ ] No hay archivos ajenos al cambio (revisé `git status`).
- [ ] Lo que cambié funciona o está marcado como borrador.
- [ ] `npx next build` (en `web/`) pasa: Vercel compila en producción y falla con cosas que `npm run dev` no detecta.
- [ ] Si reescribí la rama, uso `--force-with-lease`, y nunca contra `main`.
- [ ] Si el cambio toca lógica, tiene su propuesta en `openspec/changes/` y `openspec validate --all` pasa.
- [ ] Antes del merge, el cambio está archivado con `/openspec-archive-change`.
- [ ] Si toqué `supabase/`, `supabase db reset` corre limpio y `supabase test db` pasa; si toqué `web/src/datos/` o `web/src/servicios/`, también `npm run test:base`.
