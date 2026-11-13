-- Corrige loja criada duas vezes (clique duplo em "Criar minha loja").

-- 1) criar_loja passa a criar a loja só uma vez: se a pessoa já tem loja, devolve a que existe.
create or replace function public.criar_loja(p_nome_loja text, p_seu_nome text)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_usuario uuid := (select auth.uid());
  v_loja uuid;
begin
  if v_usuario is null then
    raise exception 'É preciso estar logado para criar uma loja';
  end if;

  -- Trava por usuário: dois cliques ao mesmo tempo esperam um pelo outro em vez de criar duas lojas.
  perform pg_advisory_xact_lock(hashtext(v_usuario::text));

  select loja_id into v_loja from public.membros where usuario_id = v_usuario order by criado_em limit 1;
  if v_loja is not null then
    return v_loja;
  end if;

  insert into public.lojas (nome) values (trim(p_nome_loja)) returning id into v_loja;
  insert into public.membros (loja_id, usuario_id, nome, papel) values (v_loja, v_usuario, trim(p_seu_nome), 'dono');
  insert into public.fases (loja_id, nome, ordem, alerta_dias, tipo) values
    (v_loja, 'Primeiro contato', 1, 1, 'aberta'),
    (v_loja, 'Em contato', 2, 5, 'aberta'),
    (v_loja, 'Proposta enviada', 3, 3, 'aberta'),
    (v_loja, 'Em negociação', 4, 3, 'aberta'),
    (v_loja, 'Follow-up', 5, 2, 'aberta'),
    (v_loja, 'Vendido', 6, null, 'vendido'),
    (v_loja, 'Perdido', 7, null, 'perdido');
  return v_loja;
end;
$$;

-- 2) Apaga lojas duplicadas VAZIAS (sem nenhum contato) de quem tem outra loja com dados ou mais antiga.
delete from public.lojas l
using public.membros m
where m.loja_id = l.id
  and m.papel = 'dono'
  and not exists (select 1 from public.contatos c where c.loja_id = l.id)
  and exists (
    select 1
    from public.membros m2
    join public.lojas l2 on l2.id = m2.loja_id
    where m2.usuario_id = m.usuario_id
      and l2.id <> l.id
      and (exists (select 1 from public.contatos c2 where c2.loja_id = l2.id) or l2.criada_em < l.criada_em)
  );

-- 3) Mostra como ficou: deve aparecer 1 loja por pessoa, com 7 fases.
select l.nome as loja,
       (select count(*) from public.fases f where f.loja_id = l.id) as fases,
       (select count(*) from public.negocios n where n.loja_id = l.id) as negocios
from public.lojas l
order by l.criada_em;
