-- Perfis: apelido, troca de senha obrigatória e situação
alter table public.perfis add column if not exists apelido text;
alter table public.perfis add column if not exists precisa_trocar_senha boolean not null default false;
alter table public.perfis add column if not exists ativo boolean not null default true;

-- Clientes: arquivamento
alter table public.clientes add column if not exists arquivado boolean not null default false;

-- Regras do ADM (apaga e recria, caso já existam)
drop policy if exists "ADM cadastra perfis" on public.perfis;
create policy "ADM cadastra perfis"
  on public.perfis for insert to authenticated
  with check (public.tenho_setor('adm'));

drop policy if exists "ADM edita perfis" on public.perfis;
create policy "ADM edita perfis"
  on public.perfis for update to authenticated
  using (public.tenho_setor('adm'));

drop policy if exists "ADM gerencia setores" on public.perfil_setores;
create policy "ADM gerencia setores"
  on public.perfil_setores for all to authenticated
  using (public.tenho_setor('adm'))
  with check (public.tenho_setor('adm'));

drop policy if exists "ADM gerencia vínculos com clientes" on public.cliente_membros;
create policy "ADM gerencia vínculos com clientes"
  on public.cliente_membros for all to authenticated
  using (public.tenho_setor('adm'))
  with check (public.tenho_setor('adm'));