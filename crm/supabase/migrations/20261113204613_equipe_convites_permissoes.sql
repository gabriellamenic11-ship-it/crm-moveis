-- Etapa 6: equipe (papéis e convites), permissões dos vendedores e data em que o negócio mudou de fase (Dashboard).

-- ============ Data da fase (para o Dashboard saber quando o negócio foi vendido/perdido) ============
alter table public.negocios add column fase_desde timestamptz not null default now();
update public.negocios set fase_desde = criado_em;

create function public.marcar_mudanca_de_fase()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.fase_id is distinct from old.fase_id then
    new.fase_desde := now();
  end if;
  return new;
end;
$$;
create trigger negocio_fase_desde before update on public.negocios
  for each row execute function public.marcar_mudanca_de_fase();

-- ============ E-mail de cada membro (para a lista da equipe) ============
alter table public.membros add column email text;
update public.membros m set email = u.email from auth.users u where u.id = m.usuario_id;

-- ============ Permissões dos vendedores (definidas pelo dono no Admin) ============
alter table public.lojas
  add column vendedor_ve_so_proprios boolean not null default false,   -- vendedor não vê leads de outros vendedores
  add column vendedor_edita_funil boolean not null default true,       -- vendedor muda etapas e tags do funil
  add column desconto_max_vendedor numeric(5, 2) default 10            -- acima disso só o dono (null = sem limite)
    check (desconto_max_vendedor is null or desconto_max_vendedor between 0 and 100),
  add column vendedor_exporta boolean not null default false;          -- vendedor baixa a planilha de contatos

-- O vendedor enxerga este negócio? (dono vê tudo; com "ver só os próprios", vendedor vê os dele e os sem responsável)
create function public.ve_negocio(p_loja uuid, p_vendedor uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select public.eh_dono(p_loja)
      or p_vendedor is null
      or p_vendedor = (select auth.uid())
      or not coalesce((select vendedor_ve_so_proprios from public.lojas where id = p_loja), false);
$$;

create function public.pode_editar_funil(p_loja uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select public.eh_dono(p_loja)
      or (public.eh_membro(p_loja) and coalesce((select vendedor_edita_funil from public.lojas where id = p_loja), false));
$$;

revoke execute on function public.ve_negocio, public.pode_editar_funil from public, anon;
grant execute on function public.ve_negocio, public.pode_editar_funil to authenticated;

-- Negócios: com "ver só os próprios", o vendedor não lê nem altera negócios de outro vendedor.
drop policy "membros usam os negocios" on public.negocios;
create policy "membros veem os negocios permitidos" on public.negocios
  for select to authenticated using (public.eh_membro(loja_id) and public.ve_negocio(loja_id, vendedor_id));
create policy "membros criam negocios" on public.negocios
  for insert to authenticated with check (public.eh_membro(loja_id));
create policy "membros alteram os negocios permitidos" on public.negocios
  for update to authenticated using (public.eh_membro(loja_id) and public.ve_negocio(loja_id, vendedor_id)) with check (public.eh_membro(loja_id));
create policy "membros apagam os negocios permitidos" on public.negocios
  for delete to authenticated using (public.eh_membro(loja_id) and public.ve_negocio(loja_id, vendedor_id));

-- Fases e tags: toda a equipe lê; alterar só o dono ou, se o dono permitir, os vendedores.
drop policy "membros usam as fases" on public.fases;
create policy "membros veem as fases" on public.fases for select to authenticated using (public.eh_membro(loja_id));
create policy "quem pode edita as fases" on public.fases for insert to authenticated with check (public.pode_editar_funil(loja_id));
create policy "quem pode altera as fases" on public.fases for update to authenticated using (public.pode_editar_funil(loja_id)) with check (public.pode_editar_funil(loja_id));
create policy "quem pode apaga as fases" on public.fases for delete to authenticated using (public.pode_editar_funil(loja_id));

drop policy "membros usam as tags" on public.tags;
create policy "membros veem as tags" on public.tags for select to authenticated using (public.eh_membro(loja_id));
create policy "quem pode cria tags" on public.tags for insert to authenticated with check (public.pode_editar_funil(loja_id));
create policy "quem pode apaga tags" on public.tags for delete to authenticated using (public.pode_editar_funil(loja_id));

-- Desconto acima do limite: só o dono. Vale para o desconto de cada item e para o desconto geral.
create function public.verificar_limite_desconto()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_limite numeric;
  v_desconto numeric;
begin
  -- Cada tabela tem o seu campo de desconto (lido em comandos separados: o outro campo não existe nesta tabela).
  if tg_table_name = 'orcamento_itens' then
    v_desconto := new.desconto_pct;
  else
    v_desconto := new.desconto_geral_pct;
  end if;
  select desconto_max_vendedor into v_limite from public.lojas where id = new.loja_id;
  if v_limite is not null and v_desconto > v_limite and not public.eh_dono(new.loja_id) then
    raise exception 'DESCONTO_ACIMA_DO_LIMITE:%', v_limite using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function public.verificar_limite_desconto from public, anon, authenticated;
create trigger limite_desconto_item before insert or update on public.orcamento_itens
  for each row execute function public.verificar_limite_desconto();
create trigger limite_desconto_geral before insert or update on public.orcamentos
  for each row execute function public.verificar_limite_desconto();

-- ============ Convites ============
create table public.convites (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas (id) on delete cascade,
  email text not null check (email = lower(trim(email)) and email like '%_@_%'),
  papel text not null default 'vendedor' check (papel in ('dono', 'vendedor')),
  token uuid not null unique default gen_random_uuid(), -- vai no link do convite; impossível de adivinhar
  criado_por uuid references auth.users (id) on delete set null,
  criado_em timestamptz not null default now(),
  expira_em timestamptz not null default now() + interval '7 days',
  aceito_em timestamptz
);
alter table public.convites enable row level security;
revoke all on public.convites from anon;
grant select, insert, delete on public.convites to authenticated;
create policy "dono ve os convites" on public.convites for select to authenticated using (public.eh_dono(loja_id));
create policy "dono convida" on public.convites for insert to authenticated with check (public.eh_dono(loja_id));
create policy "dono cancela convites" on public.convites for delete to authenticated using (public.eh_dono(loja_id));

-- Mostra na página do convite o nome da loja e o e-mail convidado (quem tem o link já sabe para quem é).
create function public.info_convite(p_token uuid)
returns table (loja text, email text, papel text, valido boolean)
language sql stable security definer
set search_path = ''
as $$
  select l.nome, c.email, c.papel, (c.aceito_em is null and c.expira_em > now())
  from public.convites c join public.lojas l on l.id = c.loja_id
  where c.token = p_token;
$$;
revoke execute on function public.info_convite from public;
grant execute on function public.info_convite to anon, authenticated;

-- Aceitar o convite: só quem está logado com o MESMO e-mail convidado, dentro da validade, e que ainda não tem loja.
create function public.aceitar_convite(p_token uuid)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_usuario uuid := (select auth.uid());
  v_email text := lower((select auth.jwt()) ->> 'email');
  v_nome text := coalesce(nullif(trim((select auth.jwt()) -> 'user_metadata' ->> 'nome'), ''), split_part(v_email, '@', 1));
  v_convite public.convites;
begin
  if v_usuario is null then raise exception 'NAO_LOGADO'; end if;
  perform pg_advisory_xact_lock(hashtext(v_usuario::text));

  select * into v_convite from public.convites where token = p_token for update;
  if v_convite.id is null or v_convite.aceito_em is not null or v_convite.expira_em <= now() then
    raise exception 'CONVITE_INVALIDO';
  end if;
  if v_email is null or v_convite.email <> v_email then raise exception 'CONVITE_DE_OUTRO_EMAIL'; end if;
  if exists (select 1 from public.membros where usuario_id = v_usuario) then raise exception 'JA_TEM_LOJA'; end if;

  insert into public.membros (loja_id, usuario_id, nome, papel, email) values (v_convite.loja_id, v_usuario, v_nome, v_convite.papel, v_email);
  update public.convites set aceito_em = now() where id = v_convite.id;
  return v_convite.loja_id;
end;
$$;
revoke execute on function public.aceitar_convite from public, anon;
grant execute on function public.aceitar_convite to authenticated;

-- ============ Gerenciar a equipe (só o dono; a loja nunca fica sem dono) ============
create function public.alterar_papel(p_loja uuid, p_usuario uuid, p_papel text)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not public.eh_dono(p_loja) then raise exception 'SO_DONO'; end if;
  if p_papel not in ('dono', 'vendedor') then raise exception 'PAPEL_INVALIDO'; end if;
  perform pg_advisory_xact_lock(hashtext('equipe:' || p_loja::text));
  if p_papel = 'vendedor' and (select count(*) from public.membros where loja_id = p_loja and papel = 'dono' and usuario_id <> p_usuario) = 0 then
    raise exception 'ULTIMO_DONO';
  end if;
  update public.membros set papel = p_papel where loja_id = p_loja and usuario_id = p_usuario;
end;
$$;

create function public.remover_membro(p_loja uuid, p_usuario uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not public.eh_dono(p_loja) then raise exception 'SO_DONO'; end if;
  perform pg_advisory_xact_lock(hashtext('equipe:' || p_loja::text));
  if (select count(*) from public.membros where loja_id = p_loja and papel = 'dono' and usuario_id <> p_usuario) = 0 then
    raise exception 'ULTIMO_DONO';
  end if;
  delete from public.membros where loja_id = p_loja and usuario_id = p_usuario;
end;
$$;
revoke execute on function public.alterar_papel, public.remover_membro from public, anon;
grant execute on function public.alterar_papel, public.remover_membro to authenticated;

-- ============ criar_loja guarda o e-mail do dono e não cria loja para quem veio por convite ============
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
    (v_loja, 'origem', 'Meta'), (v_loja, 'origem', 'Google'), (v_loja, 'origem', 'Site'), (v_loja, 'origem', 'Indicação');
  return v_loja;
end;
$$;

-- Confere: convites com RLS ligado e a equipe com e-mail preenchido.
select (select rowsecurity from pg_tables where schemaname = 'public' and tablename = 'convites') as convites_rls,
       (select count(*) from public.membros where email is null) as membros_sem_email;
