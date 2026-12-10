-- Nome que o cliente colocou no perfil do WhatsApp, guardado à parte do nome que a loja usa no CRM.
-- O CRM mostra o nome da loja; a ficha da conversa mostra também o do WhatsApp e deixa a loja trocar o nome.
alter table public.contatos add column if not exists nome_whatsapp text check (nome_whatsapp is null or length(nome_whatsapp) <= 120);

-- Os contatos que já existem ganham o nome do WhatsApp na próxima mensagem (o histórico e a agenda do celular não trazem o nome do perfil).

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
    insert into public.contatos (loja_id, nome, nome_whatsapp, telefone, origem)
    values (v_loja, coalesce(nullif(left(trim(p_nome), 120), ''), v_nacional), nullif(left(trim(p_nome), 120), ''), left(v_nacional, 13), case when p_veio_de_anuncio then 'Meta' end)
    returning id into v_contato;
  elsif nullif(trim(p_nome), '') is not null then
    -- Guarda sempre o nome atual do perfil; o nome da loja só é trocado se ainda for o número.
    update public.contatos
    set nome_whatsapp = left(trim(p_nome), 120),
        nome = case when nome ~ '^[0-9]+$' then left(trim(p_nome), 120) else nome end
    where id = v_contato;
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

-- Conferência: a coluna nova existe.
select column_name as coluna_nova from information_schema.columns
where table_schema = 'public' and table_name = 'contatos' and column_name = 'nome_whatsapp';
