-- Etapa 5 (parte 1): receber as mensagens do WhatsApp (API oficial da Meta) nas Conversas.
-- Quem grava é a função "whatsapp-webhook" da Supabase, depois de conferir a assinatura da Meta.

-- ============ Número de WhatsApp de cada loja ============
-- Uma loja tem um número; um número pertence a uma loja só. O token de acesso NÃO fica aqui.
create table if not exists public.whatsapp_numeros (
  loja_id uuid primary key references public.lojas (id) on delete cascade,
  phone_number_id text not null unique check (phone_number_id ~ '^[0-9]{5,30}$'),
  waba_id text not null check (waba_id ~ '^[0-9]{5,30}$'),
  telefone text not null check (telefone ~ '^[0-9]{8,15}$'),
  modo text not null default 'api' check (modo in ('coexistencia', 'api')),
  conectado_em timestamptz not null default now()
);

alter table public.whatsapp_numeros enable row level security;
revoke all on public.whatsapp_numeros from anon, authenticated;
-- A equipe só consulta (para a tela mostrar "Conectado"). Ligar e desligar o número é feito pelo servidor.
grant select on public.whatsapp_numeros to authenticated;
drop policy if exists "membros veem o whatsapp da loja" on public.whatsapp_numeros;
create policy "membros veem o whatsapp da loja" on public.whatsapp_numeros
  for select to authenticated using (public.eh_membro(loja_id));

-- ============ Mensagens: identificador da Meta ============
-- O "wamid" evita gravar a mesma mensagem duas vezes (a Meta pode reenviar o aviso).
alter table public.mensagens add column if not exists wamid text;
create unique index if not exists mensagens_wamid_unico on public.mensagens (wamid) where wamid is not null;

-- ============ Telefones: o mesmo celular com e sem o 9 ============
-- O WhatsApp manda "5511987654321"; no CRM o telefone pode estar como "11987654321", com ou sem o 9 e com ou sem o 55.
create or replace function public.variantes_telefone(p_wa_id text)
returns text[]
language sql immutable
set search_path = ''
as $$
  with n as (
    select case when p_wa_id like '55%' and length(p_wa_id) in (12, 13) then substr(p_wa_id, 3) else p_wa_id end as nacional
  ), v as (
    select nacional from n
    union select substr(nacional, 1, 2) || '9' || substr(nacional, 3) from n where length(nacional) = 10
    union select substr(nacional, 1, 2) || substr(nacional, 4) from n where length(nacional) = 11 and substr(nacional, 3, 1) = '9'
  )
  select array_agg(x) from (select nacional as x from v union select '55' || nacional from v) t;
$$;

-- ============ Receber uma mensagem ============
-- Acha (ou cria) o contato e o negócio da loja e grava a mensagem. Tudo numa transação só.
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

-- ============ Status das mensagens enviadas (✓ enviada, ✓✓ entregue, ✓✓ lida) ============
create or replace function public.atualizar_status_whatsapp(p_phone_number_id text, p_wamid text, p_status text)
returns void
language sql security definer
set search_path = ''
as $$
  update public.mensagens m
  set status = p_status
  from public.whatsapp_numeros w
  where w.phone_number_id = p_phone_number_id
    and m.loja_id = w.loja_id
    and m.wamid = p_wamid
    and m.direcao = 'saida'
    -- não volta atrás (ex.: "entregue" chegando depois de "lida")
    and array_position(array['aguardando_whatsapp', 'enviada', 'entregue', 'lida'], m.status)
      < coalesce(array_position(array['aguardando_whatsapp', 'enviada', 'entregue', 'lida'], p_status), 99);
$$;

-- Só a função do servidor (service_role) chama estas funções; o navegador não.
revoke execute on function public.receber_mensagem_whatsapp, public.atualizar_status_whatsapp from public, anon, authenticated;
grant execute on function public.receber_mensagem_whatsapp, public.atualizar_status_whatsapp to service_role;

-- Confere: deve mostrar a tabela whatsapp_numeros com rls_ligado = true.
select tablename as tabela, rowsecurity as rls_ligado from pg_tables where schemaname = 'public' and tablename = 'whatsapp_numeros';
