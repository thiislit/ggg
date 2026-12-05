# Supabase keep-alive

El plan Free de Supabase **pausa el proyecto** si pasa unos 7 días sin actividad en la base de datos
([documentación](https://supabase.com/docs/guides/platform/free-project-pausing)). Mientras está pausado,
la dirección del proyecto deja de existir y el modo Online Versus muestra "CONNECTION ERROR".

El juego solo usa Realtime (no tiene tablas), así que la tarea
[`.github/workflows/supabase-keepalive.yml`](../.github/workflows/supabase-keepalive.yml) lee cada 3 días
una fila de una tabla mínima, `keep_alive`.

## Configuración (una sola vez)

En Supabase: **SQL Editor → New query**, pegar y ejecutar:

```sql
create table if not exists public.keep_alive (
    id int primary key,
    note text not null default 'ping'
);
insert into public.keep_alive (id) values (1) on conflict (id) do nothing;

-- Solo lectura para la clave pública del juego: nadie puede escribir ni borrar.
-- (Los proyectos nuevos no dan permisos automáticos a `anon` sobre tablas nuevas.)
grant select on public.keep_alive to anon;
alter table public.keep_alive enable row level security;
drop policy if exists "keep_alive public read" on public.keep_alive;
create policy "keep_alive public read" on public.keep_alive
    for select to anon using (true);
```

La tabla solo contiene `{ id: 1, note: 'ping' }` y es pública por diseño. No guarda datos de jugadores.

## Comprobar que funciona

GitHub → pestaña **Actions** → **Supabase keep-alive** → **Run workflow**. Debe terminar en verde.

## Si algo falla

- **Job en rojo:** el proyecto está pausado o la tabla se borró. Restaurar el proyecto en el panel de Supabase
  (o volver a ejecutar el SQL) y relanzar el job.
- **GitHub desactiva las tareas programadas** de un repositorio sin commits durante 60 días. Avisa por correo
  y se reactiva desde la pestaña Actions con **Enable workflow**.
- **Alternativa definitiva:** el plan Pro de Supabase no pausa proyectos.
