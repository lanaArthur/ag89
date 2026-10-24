-- Cópia do e-mail no perfil, para exibir nas listas
alter table public.perfis add column if not exists email text;

-- Preenche o e-mail de quem já tem perfil
update public.perfis p
set email = u.email
from auth.users u
where u.id = p.id
  and p.email is null;