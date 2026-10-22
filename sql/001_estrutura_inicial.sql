-- Setores e níveis
create type public.setor as enum ('adm', 'planejamento', 'criacao', 'cliente');
create type public.nivel as enum ('gestor', 'membro');

-- Dados básicos de cada usuário
create table public.perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null,
  criado_em timestamptz not null default now()
);

-- Os crachás: setor e nível de cada pessoa
create table public.perfil_setores (
  perfil_id uuid not null references public.perfis (id) on delete cascade,
  setor public.setor not null,
  nivel public.nivel not null default 'membro',
  primary key (perfil_id, setor)
);

-- As marcas atendidas pela agência
create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  criado_em timestamptz not null default now()
);

-- Quais usuários do lado do cliente pertencem a cada marca
create table public.cliente_membros (
  cliente_id uuid not null references public.clientes (id) on delete cascade,
  perfil_id uuid not null references public.perfis (id) on delete cascade,
  primary key (cliente_id, perfil_id)
);

-- Funções de apoio para as regras de segurança
create function public.tenho_setor(s public.setor)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfil_setores
    where perfil_id = (select auth.uid()) and setor = s
  )
$$;

create function public.sou_equipe_interna()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfil_setores
    where perfil_id = (select auth.uid()) and setor <> 'cliente'
  )
$$;

-- Liga a segurança por linha em tudo
alter table public.perfis enable row level security;
alter table public.perfil_setores enable row level security;
alter table public.clientes enable row level security;
alter table public.cliente_membros enable row level security;

-- Perfis: cada um vê o seu; a equipe interna vê todos
create policy "Usuário vê o próprio perfil"
  on public.perfis for select to authenticated
  using ((select auth.uid()) = id);

create policy "Equipe interna vê todos os perfis"
  on public.perfis for select to authenticated
  using (public.sou_equipe_interna());

-- Crachás: cada um vê os seus; a equipe interna vê todos
create policy "Usuário vê os próprios setores"
  on public.perfil_setores for select to authenticated
  using ((select auth.uid()) = perfil_id);

create policy "Equipe interna vê todos os setores"
  on public.perfil_setores for select to authenticated
  using (public.sou_equipe_interna());

-- Clientes: equipe interna vê todos; o cliente vê só a própria marca
create policy "Equipe interna vê todos os clientes"
  on public.clientes for select to authenticated
  using (public.sou_equipe_interna());

create policy "Cliente vê a própria marca"
  on public.clientes for select to authenticated
  using (
    id in (
      select cliente_id from public.cliente_membros
      where perfil_id = (select auth.uid())
    )
  );

-- Só o ADM cadastra e edita clientes
create policy "ADM cadastra clientes"
  on public.clientes for insert to authenticated
  with check (public.tenho_setor('adm'));

create policy "ADM edita clientes"
  on public.clientes for update to authenticated
  using (public.tenho_setor('adm'));

-- Vínculos com clientes: cada um vê os seus; a equipe interna vê todos
create policy "Usuário vê os próprios vínculos"
  on public.cliente_membros for select to authenticated
  using (perfil_id = (select auth.uid()));

create policy "Equipe interna vê todos os vínculos"
  on public.cliente_membros for select to authenticated
  using (public.sou_equipe_interna());