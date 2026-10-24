-- ============================================================
-- Fase 4: demandas
-- Rode uma vez só (os "create type" não podem ser repetidos)
-- ============================================================

-- Etapas do fluxo e formatos de conteúdo
create type public.etapa_demanda as enum (
  'rascunho',
  'fila_criacao',
  'em_criacao',
  'revisao_interna',
  'com_cliente',
  'em_ajuste',
  'aprovado',
  'agendado',
  'publicado',
  'cancelada'
);

create type public.formato_demanda as enum ('post', 'carrossel', 'reels', 'stories');

-- ---------- Tabelas ----------

-- Cada peça de conteúdo que a agência produz
create table public.demandas (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes (id),
  titulo text not null,
  formato public.formato_demanda not null,
  briefing text,
  legenda text,
  referencias_links text[] not null default '{}',
  data_publicacao date,
  etapa public.etapa_demanda not null default 'rascunho',
  responsavel_id uuid references public.perfis (id),
  criado_por uuid not null default auth.uid() references public.perfis (id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index demandas_cliente_etapa on public.demandas (cliente_id, etapa);

-- Histórico: cada mudança de etapa, com quem fez, quando e por quê
create table public.demanda_eventos (
  id bigint generated always as identity primary key,
  demanda_id uuid not null references public.demandas (id) on delete cascade,
  autor_id uuid not null references public.perfis (id),
  de public.etapa_demanda,
  para public.etapa_demanda,
  comentario text,
  interno boolean not null default true,
  criado_em timestamptz not null default now()
);

create index demanda_eventos_demanda on public.demanda_eventos (demanda_id, criado_em);

-- ---------- Função de apoio ----------

-- Quem está logado é gestor deste setor?
create or replace function public.sou_gestor_de(s public.setor)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfil_setores
    where perfil_id = (select auth.uid()) and setor = s and nivel = 'gestor'
  )
$$;

-- ---------- Segurança: quem vê e quem edita ----------

alter table public.demandas enable row level security;
alter table public.demanda_eventos enable row level security;

-- A equipe interna vê todas as demandas
create policy "Equipe interna vê demandas"
  on public.demandas for select to authenticated
  using (public.sou_equipe_interna());

-- O cliente vê as demandas da própria marca, só depois de enviadas para ele
create policy "Cliente vê as demandas enviadas da marca"
  on public.demandas for select to authenticated
  using (
    etapa in ('com_cliente', 'em_ajuste', 'aprovado', 'agendado', 'publicado')
    and cliente_id in (
      select cliente_id from public.cliente_membros
      where perfil_id = (select auth.uid())
    )
  );

-- Planejamento e ADM criam demandas, sempre como rascunho e em nome próprio
create policy "Planejamento e ADM criam demandas"
  on public.demandas for insert to authenticated
  with check (
    (public.tenho_setor('planejamento') or public.tenho_setor('adm'))
    and etapa = 'rascunho'
    and criado_por = (select auth.uid())
  );

-- Planejamento e ADM editam o briefing enquanto a criação ainda não começou
create policy "Planejamento e ADM editam o briefing"
  on public.demandas for update to authenticated
  using (
    (public.tenho_setor('planejamento') or public.tenho_setor('adm'))
    and etapa in ('rascunho', 'fila_criacao')
  )
  with check (etapa in ('rascunho', 'fila_criacao'));

-- Pela edição direta, só os campos do briefing podem mudar.
-- Etapa e responsável só mudam pela função mover_demanda.
revoke update on public.demandas from authenticated, anon;
grant update (titulo, formato, briefing, legenda, referencias_links, data_publicacao, atualizado_em)
  on public.demandas to authenticated;

-- Histórico: a equipe vê tudo; o cliente vê só os eventos que envolvem ele
create policy "Equipe interna vê o histórico"
  on public.demanda_eventos for select to authenticated
  using (public.sou_equipe_interna());

create policy "Cliente vê o histórico público da marca"
  on public.demanda_eventos for select to authenticated
  using (
    not interno
    and demanda_id in (select id from public.demandas)
  );

-- ---------- Histórico automático da criação ----------

create or replace function public.registrar_criacao_demanda()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.demanda_eventos (demanda_id, autor_id, de, para, interno)
  values (new.id, new.criado_por, null, new.etapa, true);
  return new;
end;
$$;

create trigger demanda_criada
  after insert on public.demandas
  for each row execute function public.registrar_criacao_demanda();

-- ---------- O fluxo: a única forma de mudar a etapa ----------

create or replace function public.mover_demanda(
  p_demanda uuid,
  p_para public.etapa_demanda,
  p_comentario text default null,
  p_responsavel uuid default null
)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_eu uuid := auth.uid();
  v_demanda public.demandas;
  v_transicao text;
  v_permitido boolean;
  v_do_cliente boolean;
  v_sou_responsavel boolean;
  v_comentario text := nullif(trim(p_comentario), '');
begin
  if v_eu is null then
    raise exception 'É preciso estar logado.';
  end if;

  -- Trava a demanda: duas pessoas não movem a mesma demanda ao mesmo tempo
  select * into v_demanda from public.demandas where id = p_demanda for update;
  if not found then
    raise exception 'Demanda não encontrada.';
  end if;

  v_transicao := v_demanda.etapa::text || '>' || p_para::text;

  v_do_cliente := exists (
    select 1 from public.cliente_membros
    where perfil_id = v_eu and cliente_id = v_demanda.cliente_id
  );
  v_sou_responsavel := coalesce(v_demanda.responsavel_id = v_eu, false);

  -- Quem pode fazer cada mudança. Mudança fora da lista fica null.
  v_permitido := case v_transicao
    when 'rascunho>fila_criacao'       then public.tenho_setor('planejamento')
    when 'fila_criacao>em_criacao'     then public.tenho_setor('criacao')
    when 'em_criacao>revisao_interna'  then v_sou_responsavel
    when 'revisao_interna>com_cliente' then public.sou_gestor_de('criacao') or public.sou_gestor_de('planejamento')
    when 'revisao_interna>em_criacao'  then public.sou_gestor_de('criacao') or public.sou_gestor_de('planejamento')
    when 'com_cliente>aprovado'        then v_do_cliente
    when 'com_cliente>em_ajuste'       then v_do_cliente
    when 'em_ajuste>revisao_interna'   then v_sou_responsavel
    when 'aprovado>agendado'           then public.tenho_setor('planejamento')
    when 'agendado>publicado'          then public.tenho_setor('planejamento')
  end;

  -- Cancelar: em qualquer etapa antes da publicação
  if p_para = 'cancelada' and v_demanda.etapa not in ('publicado', 'cancelada') then
    v_permitido := public.sou_gestor_de('planejamento');
  end if;

  if v_permitido is null then
    raise exception 'Essa mudança de etapa não existe no fluxo.';
  end if;

  -- O ADM pode fazer qualquer mudança que exista no fluxo
  if not (v_permitido or public.tenho_setor('adm')) then
    raise exception 'Você não tem permissão para essa mudança de etapa.';
  end if;

  -- Devolução, ajuste e cancelamento precisam de um motivo
  if (v_transicao in ('revisao_interna>em_criacao', 'com_cliente>em_ajuste') or p_para = 'cancelada')
     and v_comentario is null then
    raise exception 'Escreva um comentário explicando o motivo.';
  end if;

  -- Atribuir a demanda a outra pessoa: só gestor da criação ou ADM, e só para alguém da criação
  if v_transicao = 'fila_criacao>em_criacao' and p_responsavel is not null and p_responsavel <> v_eu then
    if not (public.sou_gestor_de('criacao') or public.tenho_setor('adm')) then
      raise exception 'Só o gestor da criação pode atribuir a demanda a outra pessoa.';
    end if;
    if not exists (
      select 1 from public.perfil_setores
      where perfil_id = p_responsavel and setor = 'criacao'
    ) then
      raise exception 'O responsável precisa ser da criação.';
    end if;
  end if;

  update public.demandas
  set etapa = p_para,
      responsavel_id = case
        when v_transicao = 'fila_criacao>em_criacao' then coalesce(p_responsavel, v_eu)
        else responsavel_id
      end,
      atualizado_em = now()
  where id = p_demanda;

  -- Registra no histórico. Os eventos que envolvem o cliente ficam visíveis para ele.
  insert into public.demanda_eventos (demanda_id, autor_id, de, para, comentario, interno)
  values (
    p_demanda,
    v_eu,
    v_demanda.etapa,
    p_para,
    v_comentario,
    v_transicao not in (
      'revisao_interna>com_cliente',
      'com_cliente>aprovado',
      'com_cliente>em_ajuste',
      'aprovado>agendado',
      'agendado>publicado'
    )
  );
end;
$$;

-- Só quem está logado pode chamar a função
revoke execute on function public.mover_demanda(uuid, public.etapa_demanda, text, uuid) from public, anon;
grant execute on function public.mover_demanda(uuid, public.etapa_demanda, text, uuid) to authenticated;
