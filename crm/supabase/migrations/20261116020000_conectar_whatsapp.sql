-- Etapa 5 (parte 6): botão "Conectar com a Meta" (Embedded Signup) e modo coexistência.

-- PIN de segurança do número (só no modo "número só para o CRM"): a Meta pede para registrar o número na API.
-- Fica junto do token, na tabela que o navegador não lê.
alter table public.whatsapp_tokens add column if not exists pin text check (pin is null or pin ~ '^[0-9]{6}$');

-- Coexistência: o que a loja manda pelo WhatsApp Business do CELULAR também aparece na conversa do CRM ("eco").
create or replace function public.registrar_eco_whatsapp(
  p_phone_number_id text,
  p_para text,
  p_wamid text,
  p_texto text,
  p_quando timestamptz
)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_loja uuid;
  v_contato uuid;
  v_nacional text;
  v_mensagem uuid;
begin
  select loja_id into v_loja from public.whatsapp_numeros where phone_number_id = p_phone_number_id;
  if v_loja is null or p_para is null then return null; end if;
  if exists (select 1 from public.mensagens where wamid = p_wamid) then return null; end if; -- aviso repetido

  select id into v_contato from public.contatos
  where loja_id = v_loja and telefone = any (public.variantes_telefone(p_para))
  order by criado_em limit 1;

  if v_contato is null then
    v_nacional := case when p_para like '55%' and length(p_para) in (12, 13) then substr(p_para, 3) else p_para end;
    if length(v_nacional) = 10 and substr(v_nacional, 3, 1) in ('6', '7', '8', '9') then
      v_nacional := substr(v_nacional, 1, 2) || '9' || substr(v_nacional, 3);
    end if;
    insert into public.contatos (loja_id, nome, telefone) values (v_loja, v_nacional, left(v_nacional, 13)) returning id into v_contato;
  end if;

  insert into public.mensagens (loja_id, contato_id, direcao, tipo, texto, status, wamid, criada_em)
  values (v_loja, v_contato, 'saida', 'texto', left(coalesce(nullif(trim(p_texto), ''), '[mensagem enviada pelo celular]'), 4000), 'enviada', p_wamid, p_quando)
  returning id into v_mensagem;
  return v_mensagem;
end;
$$;
revoke execute on function public.registrar_eco_whatsapp from public, anon, authenticated;
grant execute on function public.registrar_eco_whatsapp to service_role;

-- Confere: deve mostrar a coluna pin.
select column_name as coluna_nova from information_schema.columns
where table_schema = 'public' and table_name = 'whatsapp_tokens' and column_name = 'pin';
