-- Folgas dos vendedores (escala 5x2): no dia de folga, a distribuição automática pula a pessoa e o lead vai para o próximo da fila.
-- Cada linha é uma folga: toda semana num dia fixo (dia_semana, 0 = domingo) OU numa data só (dia).
create table if not exists public.folgas (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null,
  usuario_id uuid not null,
  dia_semana smallint check (dia_semana between 0 and 6),
  dia date,
  criado_em timestamptz not null default now(),
  check (num_nonnulls(dia_semana, dia) = 1),
  unique (loja_id, usuario_id, dia_semana),
  unique (loja_id, usuario_id, dia),
  -- Saiu da equipe: as folgas dela somem junto.
  foreign key (loja_id, usuario_id) references public.membros (loja_id, usuario_id) on delete cascade
);

-- A equipe vê as folgas da própria loja; só dono e gerente marcam e tiram.
alter table public.folgas enable row level security;
revoke all on public.folgas from anon, authenticated;
grant select, insert, delete on public.folgas to authenticated;
drop policy if exists "equipe ve as folgas" on public.folgas;
create policy "equipe ve as folgas" on public.folgas for select to authenticated using (public.eh_membro(loja_id));
drop policy if exists "dono e gerente marcam folga" on public.folgas;
create policy "dono e gerente marcam folga" on public.folgas for insert to authenticated with check (public.eh_dono(loja_id));
drop policy if exists "dono e gerente tiram folga" on public.folgas;
create policy "dono e gerente tiram folga" on public.folgas for delete to authenticated using (public.eh_dono(loja_id));

-- A mesma função de antes; a única mudança é pular quem está de folga na hora de escolher o vendedor.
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
  v_mensagem uuid;
  v_vendedor uuid;
  v_ultimo uuid;
  v_modo text;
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
    -- Lead novo cai sozinho na primeira etapa do funil da loja (na ordem da tela Funil), sem nenhuma tag.
    select id into v_fase from public.fases where loja_id = v_loja and tipo = 'aberta' order by ordem limit 1;
    if v_fase is not null then
      -- Distribuição automática: um lead para cada vendedor, em ordem (quem entrou primeiro na equipe começa);
      -- depois do último, volta ao primeiro. "for update" faz dois leads chegando juntos esperarem a vez.
      select distribuicao, ultimo_vendedor_lead into v_modo, v_ultimo from public.lojas where id = v_loja for update;
      if v_modo = 'automatica' then
        select m.usuario_id into v_vendedor
        from public.membros m
        where m.loja_id = v_loja and m.papel = 'vendedor'
          -- De folga hoje (horário de Brasília): pula para o próximo. Todos de folga: o lead chega sem responsável.
          and not exists (
            select 1 from public.folgas f
            where f.loja_id = v_loja and f.usuario_id = m.usuario_id
              and (f.dia = (now() at time zone 'America/Sao_Paulo')::date
                or f.dia_semana = extract(dow from now() at time zone 'America/Sao_Paulo'))
          )
        order by (m.criado_em, m.usuario_id) <= coalesce(
                   (select (u.criado_em, u.usuario_id) from public.membros u where u.loja_id = v_loja and u.usuario_id = v_ultimo and u.papel = 'vendedor'),
                   (null::timestamptz, null::uuid)) is true,
                 m.criado_em, m.usuario_id
        limit 1;
        if v_vendedor is not null then
          update public.lojas set ultimo_vendedor_lead = v_vendedor where id = v_loja;
        end if;
      end if;
      insert into public.negocios (loja_id, contato_id, fase_id, vendedor_id, ultima_resposta)
      values (v_loja, v_contato, v_fase, v_vendedor, p_quando);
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

-- Conferência: as duas colunas devem mostrar true.
select
  (select rowsecurity from pg_tables where schemaname = 'public' and tablename = 'folgas') as rls_ligado,
  (select prosrc like '%public.folgas%' from pg_proc where proname = 'receber_mensagem_whatsapp') as fila_pula_folga;
