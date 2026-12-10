-- 1) Contato que está só com o número ganha o nome do perfil do WhatsApp na próxima mensagem que mandar.
create or replace function public.receber_mensagem_whatsapp(
  p_phone_number_id text,
  p_wa_id text,
  p_nome text,
  p_wamid text,
  p_texto text,
  p_quando timestamptz,
  p_veio_de_anuncio boolean
)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_loja uuid;
  v_contato uuid;
  v_nacional text;
  v_fase uuid;
  v_tags text[] := '{}';
  v_mensagem uuid;
begin
  select loja_id into v_loja from public.whatsapp_numeros where phone_number_id = p_phone_number_id;
  if v_loja is null then return null; end if; -- número que não é de nenhuma loja: ignora

  if exists (select 1 from public.mensagens where wamid = p_wamid) then return null; end if; -- aviso repetido

  select id into v_contato from public.contatos
  where loja_id = v_loja and telefone = any (public.variantes_telefone(p_wa_id))
  order by criado_em limit 1;

  if v_contato is null then
    v_nacional := case when p_wa_id like '55%' and length(p_wa_id) in (12, 13) then substr(p_wa_id, 3) else p_wa_id end;
    -- Celular antigo sem o 9 (DDD + 8 dígitos começando em 6 a 9): guarda já com o 9.
    if length(v_nacional) = 10 and substr(v_nacional, 3, 1) in ('6', '7', '8', '9') then
      v_nacional := substr(v_nacional, 1, 2) || '9' || substr(v_nacional, 3);
    end if;
    insert into public.contatos (loja_id, nome, telefone, origem)
    values (v_loja, coalesce(nullif(left(trim(p_nome), 120), ''), v_nacional), left(v_nacional, 13), case when p_veio_de_anuncio then 'Meta' end)
    returning id into v_contato;
  elsif nullif(trim(p_nome), '') is not null then
    update public.contatos set nome = left(trim(p_nome), 120) where id = v_contato and nome ~ '^[0-9]+$';
  end if;

  if exists (select 1 from public.negocios where contato_id = v_contato) then
    update public.negocios set ultima_resposta = p_quando where contato_id = v_contato and ultima_resposta < p_quando;
  else
    -- Lead novo cai sozinho na primeira etapa do funil, com a tag "Primeiro contato" (se a loja tiver).
    select id into v_fase from public.fases where loja_id = v_loja and tipo = 'aberta' order by ordem limit 1;
    if exists (select 1 from public.tags where loja_id = v_loja and grupo = 'andamento' and nome = 'Primeiro contato') then
      v_tags := array['Primeiro contato'];
    end if;
    if v_fase is not null then
      insert into public.negocios (loja_id, contato_id, fase_id, tags, ultima_resposta)
      values (v_loja, v_contato, v_fase, v_tags, p_quando);
    end if;
  end if;

  insert into public.mensagens (loja_id, contato_id, direcao, tipo, texto, status, wamid, criada_em)
  values (v_loja, v_contato, 'entrada', 'texto', left(coalesce(nullif(trim(p_texto), ''), '[mensagem sem texto]'), 4000), 'entregue', p_wamid, p_quando)
  returning id into v_mensagem;
  return v_mensagem;
end;
$$;

revoke execute on function public.receber_mensagem_whatsapp from public, anon, authenticated;
grant execute on function public.receber_mensagem_whatsapp to service_role;

-- 2) Conserta os acentos quebrados nos textos automáticos ("[MÃ­dia do histÃ³rico]" -> "[Mídia do histórico]").
update public.mensagens
set texto = '[Mensagem que o WhatsApp não conseguiu trazer para o CRM. Veja no celular.]'
where texto like '[Mensagem do tipo "errors"%';

do $$
declare r record;
begin
  for r in select id, texto from public.mensagens where texto like '[%' and texto like '%Ã%' loop
    begin
      update public.mensagens set texto = convert_from(convert_to(r.texto, 'WIN1252'), 'UTF8') where id = r.id;
    exception when others then
      update public.mensagens set texto =
        replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(r.texto,
          'Ã¡', 'á'), 'Ã©', 'é'), 'Ã' || chr(173), 'í'), 'Ã³', 'ó'), 'Ãº', 'ú'), 'Ã£', 'ã'),
          'Ãµ', 'õ'), 'Ã§', 'ç'), 'Ãª', 'ê'), 'Ã¢', 'â'), 'Ã' || chr(129), 'Á'), 'Ã‰', 'É')
      where id = r.id;
    end;
  end loop;
end $$;

-- Conferência: quantas mensagens ainda têm acento quebrado (esperado: 0).
select count(*) as ainda_quebradas from public.mensagens where texto like '[%' and texto like '%Ã%';
