# Supabase keep-alive

Supabase's Free plan **pauses the project** after about 7 days without database activity
([documentation](https://supabase.com/docs/guides/platform/free-project-pausing)). While it is paused,
the project's address stops existing and Online Versus mode shows "CONNECTION ERROR".

The game only uses Realtime (it has no tables), so the job
[`.github/workflows/supabase-keepalive.yml`](../.github/workflows/supabase-keepalive.yml) reads one row
of a minimal table, `keep_alive`, every 3 days.

## Setup (one time only)

In Supabase: **SQL Editor → New query**, paste and run:

```sql
create table if not exists public.keep_alive (
    id int primary key,
    note text not null default 'ping'
);
insert into public.keep_alive (id) values (1) on conflict (id) do nothing;

-- Read-only for the game's public key: nobody can write or delete.
-- (New projects don't give `anon` automatic permissions on new tables.)
grant select on public.keep_alive to anon;
alter table public.keep_alive enable row level security;
drop policy if exists "keep_alive public read" on public.keep_alive;
create policy "keep_alive public read" on public.keep_alive
    for select to anon using (true);
```

The table only contains `{ id: 1, note: 'ping' }` and is public by design. It stores no player data.

## Checking that it works

GitHub → **Actions** tab → **Supabase keep-alive** → **Run workflow**. It should finish green.

## If something fails

- **Red job:** the project is paused or the table was deleted. Restore the project in the Supabase dashboard
  (or run the SQL again) and rerun the job.
- **GitHub disables scheduled jobs** in a repository with no commits for 60 days. It sends an email,
  and it is re-enabled from the Actions tab with **Enable workflow**.
- **Permanent alternative:** Supabase's Pro plan does not pause projects.
