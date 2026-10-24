-- Bucket privado para os arquivos das marcas (até 20 MB por arquivo)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'marcas',
  'marcas',
  false,
  20971520,
  array['image/png', 'image/jpeg', 'image/webp', 'application/pdf']
)
on conflict (id) do nothing;

-- Equipe interna abre os arquivos
drop policy if exists "Equipe interna vê arquivos das marcas" on storage.objects;
create policy "Equipe interna vê arquivos das marcas"
  on storage.objects for select to authenticated
  using (bucket_id = 'marcas' and public.sou_equipe_interna());

-- Gestores e ADM enviam e removem
drop policy if exists "Gestores e ADM enviam arquivos das marcas" on storage.objects;
create policy "Gestores e ADM enviam arquivos das marcas"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'marcas' and public.posso_editar_ficha());

drop policy if exists "Gestores e ADM removem arquivos das marcas" on storage.objects;
create policy "Gestores e ADM removem arquivos das marcas"
  on storage.objects for delete to authenticated
  using (bucket_id = 'marcas' and public.posso_editar_ficha());

-- Na ficha, o caminho dos arquivos no lugar da URL
alter table public.cliente_fichas drop column if exists logo_url;
alter table public.cliente_fichas add column if not exists logo_arquivo text;
alter table public.cliente_fichas add column if not exists manual_arquivo text;
