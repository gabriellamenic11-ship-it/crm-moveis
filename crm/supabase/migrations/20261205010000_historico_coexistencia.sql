-- Coexistência: quando a loja conecta o WhatsApp Business do celular, a Meta manda UMA VEZ o histórico das conversas
-- (até 6 meses) e os contatos salvos no celular. Estas funções gravam isso no CRM (só o servidor chama).

-- Telefone do WhatsApp ("5511987654321") → como o CRM guarda ("11987654321", celular antigo ganha o 9).
create or replace function public.telefone_nacional(p_wa_id text)
returns text
language sql immutable
set search_path = ''
as $$
  select left(case
    when length(n) = 10 and substr(n, 3, 1) in ('6', '7', '8', '9') then substr(n, 1, 2) || '9' || substr(n, 3)
    else n end, 13)
  from (select case when p_wa_id like '55%' and length(p_wa_id) in (12, 13) then substr(p_wa_id, 3) else p_wa_id end as n) t;
$$;

-- Acha o contato da loja pelo telefone (com e sem o 9, com e sem o 55) ou cria um novo. Não cria negócio no funil:
-- conversas antigas não viram leads novos sozinhas (a equipe decide quem vai para o funil).
create or replace function public.contato_do_whatsapp(p_loja uuid, p_wa_id text, p_nome text)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_contato uuid;
  v_nacional text := public.telefone_nacional(p_wa_id);
begin
  -- Telefone fora do padrão do CRM (ex.: alguns números estrangeiros): pula, sem travar o resto da importação.
  if p_wa_id !~ '^[0-9]{10,15}$' or v_nacional !~ '^[0-9]{10,13}$' then return null; end if;
  select id into v_contato from public.contatos
  where loja_id = p_loja and telefone = any (public.variantes_telefone(p_wa_id))
  order by criado_em limit 1;
  if v_contato is null then
    insert into public.contatos (loja_id, nome, telefone)
    values (p_loja, coalesce(nullif(left(trim(p_nome), 120), ''), v_nacional), v_nacional)
    on conflict (loja_id, telefone) do nothing
    returning id into v_contato;
    if v_contato is null then
      select id into v_contato from public.contatos where loja_id = p_loja and telefone = v_nacional;
    end if;
  elsif nullif(trim(p_nome), '') is not null then
    -- Contato que estava só com o número no lugar do nome ganha o nome salvo no celular.
    update public.contatos set nome = left(trim(p_nome), 120) where id = v_contato and nome ~ '^[0-9]+$';
  end if;
  return v_contato;
end;
$$;

-- Histórico: p_conversas = [{ "telefone": "5511…", "mensagens": [{ "wamid", "saida": bool, "texto", "quando" }] }].
-- Mensagem repetida (mesmo wamid) não entra de novo; foto que chega depois do aviso "[Mídia]" troca o texto.
-- Tudo entra como lido (não acende centenas de bolinhas de mensagem nova).
create or replace function public.importar_historico_whatsapp(p_phone_number_id text, p_conversas jsonb)
returns int
language plpgsql security definer
set search_path = ''
as $$
declare
  v_loja uuid;
  v_conversa jsonb;
  v_contato uuid;
  v_total int := 0;
  v_linhas int;
begin
  select loja_id into v_loja from public.whatsapp_numeros where phone_number_id = p_phone_number_id;
  if v_loja is null or jsonb_typeof(p_conversas) <> 'array' then return 0; end if;

  for v_conversa in select * from jsonb_array_elements(p_conversas) loop
    v_contato := public.contato_do_whatsapp(v_loja, v_conversa ->> 'telefone', null);
    if v_contato is null then continue; end if;

    insert into public.mensagens (loja_id, contato_id, direcao, tipo, texto, status, wamid, criada_em, lida_em)
    select distinct on (m ->> 'wamid') v_loja, v_contato,
      case when (m ->> 'saida')::boolean then 'saida' else 'entrada' end,
      'texto',
      left(coalesce(nullif(trim(m ->> 'texto'), ''), '[mensagem sem texto]'), 4000),
      case when (m ->> 'saida')::boolean then 'enviada' else 'entregue' end,
      left(m ->> 'wamid', 200),
      (m ->> 'quando')::timestamptz,
      (m ->> 'quando')::timestamptz
    from jsonb_array_elements(v_conversa -> 'mensagens') m
    where nullif(m ->> 'wamid', '') is not null
    order by m ->> 'wamid' -- mesma mensagem repetida no mesmo lote entra uma vez só
    on conflict (wamid) where wamid is not null
      do update set texto = excluded.texto where public.mensagens.texto like '[Mídia%';
    get diagnostics v_linhas = row_count;
    v_total := v_total + v_linhas;
  end loop;
  return v_total;
end;
$$;

-- Contatos salvos no celular da loja (ação "add" da Meta: novo ou editado). Remover no celular não apaga do CRM.
create or replace function public.sincronizar_contato_whatsapp(p_phone_number_id text, p_wa_id text, p_nome text)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_loja uuid;
begin
  select loja_id into v_loja from public.whatsapp_numeros where phone_number_id = p_phone_number_id;
  if v_loja is null then return null; end if;
  return public.contato_do_whatsapp(v_loja, p_wa_id, p_nome);
end;
$$;

revoke execute on function public.telefone_nacional, public.contato_do_whatsapp, public.importar_historico_whatsapp,
  public.sincronizar_contato_whatsapp from public, anon, authenticated;
grant execute on function public.importar_historico_whatsapp, public.sincronizar_contato_whatsapp to service_role;

-- Confere: deve listar as duas funções novas.
select proname as funcao from pg_proc
where pronamespace = 'public'::regnamespace and proname in ('importar_historico_whatsapp', 'sincronizar_contato_whatsapp');
