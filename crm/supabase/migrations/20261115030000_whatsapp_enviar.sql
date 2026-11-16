-- Etapa 5 (parte 2): enviar mensagens pelo CRM usando a API oficial do WhatsApp.

-- ============ Token de acesso de cada loja ============
-- Guardado à parte e SEM acesso pelo navegador (nenhuma permissão para anon/authenticated):
-- só as funções do servidor (service_role) leem. Nem o dono da loja vê o token pela tela.
create table if not exists public.whatsapp_tokens (
  loja_id uuid primary key references public.lojas (id) on delete cascade,
  token text not null check (length(token) between 20 and 2000),
  atualizado_em timestamptz not null default now()
);
alter table public.whatsapp_tokens enable row level security;
revoke all on public.whatsapp_tokens from anon, authenticated;

-- ============ Motivo quando a mensagem não vai ============
alter table public.mensagens add column if not exists erro text check (erro is null or length(erro) <= 300);

-- Status vindo da Meta: agora também guarda o motivo da falha.
drop function if exists public.atualizar_status_whatsapp(text, text, text);
create or replace function public.atualizar_status_whatsapp(p_phone_number_id text, p_wamid text, p_status text, p_erro text default null)
returns void
language sql security definer
set search_path = ''
as $$
  update public.mensagens m
  set status = p_status, erro = case when p_status = 'erro' then left(p_erro, 300) else m.erro end
  from public.whatsapp_numeros w
  where w.phone_number_id = p_phone_number_id
    and m.loja_id = w.loja_id
    and m.wamid = p_wamid
    and m.direcao = 'saida'
    and array_position(array['aguardando_whatsapp', 'enviada', 'entregue', 'lida'], m.status)
      < coalesce(array_position(array['aguardando_whatsapp', 'enviada', 'entregue', 'lida'], p_status), 99);
$$;
revoke execute on function public.atualizar_status_whatsapp from public, anon, authenticated;
grant execute on function public.atualizar_status_whatsapp to service_role;

-- O ✓✓ muda na tela na hora: a tela ouve as atualizações das mensagens (o Realtime respeita o RLS).
alter table public.mensagens replica identity default;

-- Confere: deve mostrar whatsapp_tokens com rls_ligado = true e 0 permissões para o navegador.
select t.tablename as tabela, t.rowsecurity as rls_ligado,
  (select count(*) from information_schema.role_table_grants g
   where g.table_schema = 'public' and g.table_name = 'whatsapp_tokens' and g.grantee in ('anon', 'authenticated')) as permissoes_navegador
from pg_tables t where t.schemaname = 'public' and t.tablename = 'whatsapp_tokens';
