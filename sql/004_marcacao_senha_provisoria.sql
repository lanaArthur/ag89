-- Copia a marcação de senha provisória do perfil para a conta de login
update auth.users u
set raw_app_meta_data = coalesce(u.raw_app_meta_data, '{}'::jsonb)
                        || '{"precisa_trocar_senha": true}'::jsonb
from public.perfis p
where p.id = u.id
  and p.precisa_trocar_senha;