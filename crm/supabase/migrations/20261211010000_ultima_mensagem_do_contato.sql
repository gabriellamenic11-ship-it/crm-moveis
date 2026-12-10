-- Conversas mais rápida: cada contato guarda a data da última mensagem (enviada ou recebida).
-- A tela abre só com as conversas mais recentes, sem precisar olhar os milhares de contatos da loja.
alter table public.contatos add column if not exists ultima_mensagem_em timestamptz;

update public.contatos c set ultima_mensagem_em = m.ultima
from (select contato_id, max(criada_em) as ultima from public.mensagens group by contato_id) m
where m.contato_id = c.id and c.ultima_mensagem_em is distinct from m.ultima;

create index if not exists contatos_ultima_mensagem_idx on public.contatos (loja_id, ultima_mensagem_em desc nulls last, id);

-- Toda mensagem nova (equipe, cliente, IA, histórico ou celular) atualiza a data no contato.
create or replace function public.atualizar_ultima_mensagem()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  update public.contatos
  set ultima_mensagem_em = new.criada_em
  where id = new.contato_id and (ultima_mensagem_em is null or ultima_mensagem_em < new.criada_em);
  return new;
end;
$$;
revoke execute on function public.atualizar_ultima_mensagem from public, anon, authenticated;

drop trigger if exists ultima_mensagem_do_contato on public.mensagens;
create trigger ultima_mensagem_do_contato after insert on public.mensagens
  for each row execute function public.atualizar_ultima_mensagem();

-- Conferência: quantos contatos têm conversa (esperado: alguns centenas na Piccolli, não os 3.600).
select l.nome as loja, count(*) filter (where c.ultima_mensagem_em is not null) as com_conversa, count(*) as contatos
from public.contatos c join public.lojas l on l.id = c.loja_id
group by l.nome order by l.nome;
