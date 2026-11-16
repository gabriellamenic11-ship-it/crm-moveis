-- Bolinha de mensagens novas nas Conversas: quando alguém da equipe abre a conversa, as mensagens do cliente ficam "lidas"
-- para a equipe toda (assim ninguém responde em dobro).
alter table public.mensagens add column if not exists lida_em timestamptz;

-- O que já existia conta como lido (a bolinha começa zerada).
update public.mensagens set lida_em = criada_em where direcao = 'entrada' and lida_em is null;

-- Busca rápida das não lidas de cada conversa.
create index if not exists mensagens_nao_lidas_idx on public.mensagens (contato_id) where direcao = 'entrada' and lida_em is null;

-- A equipe não altera mensagens diretamente (segurança); esta função só marca como lidas as mensagens
-- de uma conversa que a pessoa pode ver (mesma regra do RLS: loja certa e "ver só os próprios").
create or replace function public.marcar_conversa_lida(p_contato uuid)
returns void
language sql security definer
set search_path = ''
as $$
  update public.mensagens m
  set lida_em = now()
  where m.contato_id = p_contato
    and m.direcao = 'entrada'
    and m.lida_em is null
    and public.ve_contato(m.loja_id, p_contato);
$$;
revoke execute on function public.marcar_conversa_lida from public, anon;
grant execute on function public.marcar_conversa_lida to authenticated;

-- Confere: deve mostrar a coluna lida_em.
select column_name as coluna_nova from information_schema.columns
where table_schema = 'public' and table_name = 'mensagens' and column_name = 'lida_em';
