-- Nova origem padrão "Porta": cliente que entrou na loja física.
-- A origem é uma tag (aba Funil): a loja pode renomear ou apagar depois.

-- 1. Lojas que já existem ganham a tag.
insert into public.tags (loja_id, grupo, nome)
select id, 'origem', 'Porta' from public.lojas
on conflict do nothing;

-- 2. Lojas novas já nascem com ela (mesma função de antes, só com "Porta" a mais).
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
  insert into public.membros (loja_id, usuario_id, nome, papel, email)
    values (v_loja, v_usuario, trim(p_seu_nome), 'dono', lower((select auth.jwt()) ->> 'email'));
  insert into public.fases (loja_id, nome, ordem, alerta_dias, tipo) values
    (v_loja, 'Primeiro contato', 1, 1, 'aberta'),
    (v_loja, 'Em contato', 2, 5, 'aberta'),
    (v_loja, 'Proposta enviada', 3, 3, 'aberta'),
    (v_loja, 'Em negociação', 4, 3, 'aberta'),
    (v_loja, 'Follow-up', 5, 2, 'aberta'),
    (v_loja, 'Vendido', 6, null, 'vendido'),
    (v_loja, 'Perdido', 7, null, 'perdido');
  insert into public.tags (loja_id, grupo, nome) values
    (v_loja, 'andamento', 'Primeiro contato'), (v_loja, 'andamento', 'Agendado'), (v_loja, 'andamento', 'Follow-up'),
    (v_loja, 'origem', 'Meta'), (v_loja, 'origem', 'Google'), (v_loja, 'origem', 'Site'), (v_loja, 'origem', 'Indicação'), (v_loja, 'origem', 'Porta');
  return v_loja;
end;
$$;

-- Confere: quantas lojas ficaram sem a tag (esperado: 0).
select count(*) as lojas_sem_porta from public.lojas l
where not exists (select 1 from public.tags t where t.loja_id = l.id and t.grupo = 'origem' and t.nome = 'Porta');
