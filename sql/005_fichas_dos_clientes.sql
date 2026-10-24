-- Quem pode editar a ficha: ADM, ou gestor de planejamento ou criação
create or replace function public.posso_editar_ficha()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfil_setores
    where perfil_id = (select auth.uid())
      and (
        setor = 'adm'
        or (setor in ('planejamento', 'criacao') and nivel = 'gestor')
      )
  )
$$;

-- A ficha de cada marca: uma por cliente
create table if not exists public.cliente_fichas (
  cliente_id uuid primary key references public.clientes (id) on delete cascade,
  instagram text,
  logo_url text,
  cores text[] not null default '{}',
  tom_de_voz text,
  observacoes text,
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid references public.perfis (id)
);

alter table public.cliente_fichas enable row level security;

-- Equipe interna consulta; usuários do cliente não veem
drop policy if exists "Equipe interna vê fichas" on public.cliente_fichas;
create policy "Equipe interna vê fichas"
  on public.cliente_fichas for select to authenticated
  using (public.sou_equipe_interna());

-- Gestores e ADM criam e editam
drop policy if exists "Gestores e ADM criam fichas" on public.cliente_fichas;
create policy "Gestores e ADM criam fichas"
  on public.cliente_fichas for insert to authenticated
  with check (public.posso_editar_ficha());

drop policy if exists "Gestores e ADM editam fichas" on public.cliente_fichas;
create policy "Gestores e ADM editam fichas"
  on public.cliente_fichas for update to authenticated
  using (public.posso_editar_ficha())
  with check (public.posso_editar_ficha());