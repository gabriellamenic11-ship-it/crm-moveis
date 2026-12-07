-- Conversas: "Arquivar conversa" e "Marcar como não lida" (menu ⋮ de cada conversa).

-- Arquivar: guarda QUANDO foi arquivada. A conversa some da lista até chegar mensagem nova depois disso
-- (cliente que volta a falar reaparece sozinho). Quem pode alterar o contato (RLS de contatos) pode arquivar.
alter table public.contatos add column if not exists arquivada_em timestamptz;

-- Não lida: volta a última mensagem do cliente para "não aberta" (a bolinha aparece de novo para a equipe).
-- Só em conversa que a pessoa pode ver. Devolve false se o cliente ainda não mandou mensagem.
create or replace function public.marcar_conversa_nao_lida(p_contato uuid)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  select m.id into v_id from public.mensagens m
  where m.contato_id = p_contato and m.direcao = 'entrada' and public.ve_contato(m.loja_id, p_contato)
  order by m.criada_em desc limit 1;
  if v_id is null then return false; end if;
  update public.mensagens set lida_em = null where id = v_id;
  return true;
end;
$$;
revoke execute on function public.marcar_conversa_nao_lida from public, anon;
grant execute on function public.marcar_conversa_nao_lida to authenticated;

-- Confere: deve mostrar a coluna arquivada_em e a função nova.
select 'arquivada_em' as criado from information_schema.columns
where table_schema = 'public' and table_name = 'contatos' and column_name = 'arquivada_em'
union all
select proname from pg_proc where pronamespace = 'public'::regnamespace and proname = 'marcar_conversa_nao_lida';
