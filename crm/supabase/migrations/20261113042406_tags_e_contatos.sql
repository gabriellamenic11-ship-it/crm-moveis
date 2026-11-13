-- Etapa 3: tags editáveis por loja (aba Funil) e novos campos do contato (painel "Novo contato").

-- ============ Tags da loja ============
create table public.tags (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas (id) on delete cascade,
  grupo text not null check (grupo in ('andamento', 'origem')),
  nome text not null check (length(trim(nome)) between 1 and 40),
  criada_em timestamptz not null default now(),
  unique (loja_id, grupo, nome)
);

alter table public.tags enable row level security;
revoke all on public.tags from anon;
grant select, insert, delete on public.tags to authenticated;
create policy "membros usam as tags" on public.tags
  for all to authenticated using (public.eh_membro(loja_id)) with check (public.eh_membro(loja_id));

-- Tags padrão para as lojas que já existem.
insert into public.tags (loja_id, grupo, nome)
select l.id, t.grupo, t.nome
from public.lojas l
cross join (values
  ('andamento', 'Primeiro contato'), ('andamento', 'Agendado'), ('andamento', 'Follow-up'),
  ('origem', 'Meta'), ('origem', 'Google'), ('origem', 'Site'), ('origem', 'Indicação')
) as t (grupo, nome)
on conflict do nothing;

-- Origem e andamento passam a aceitar as tags criadas pela loja (antes eram listas fixas).
-- shortcut: o banco não confere se o texto é uma tag existente; tag apagada continua aparecendo como texto nos negócios antigos.
alter table public.contatos drop constraint if exists contatos_origem_check;
alter table public.contatos add constraint contatos_origem_tamanho check (origem is null or length(origem) <= 40);
alter table public.negocios drop constraint if exists negocios_andamento_check;
alter table public.negocios add constraint negocios_andamento_tamanho check (andamento is null or length(andamento) <= 40);

-- ============ Novos campos do contato ============
alter table public.contatos add column interesse text check (interesse in ('planejado', 'convencional'));
alter table public.contatos add column observacao text not null default '' check (length(observacao) <= 500);

-- ============ criar_loja também cria as tags padrão ============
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
  insert into public.tags (loja_id, grupo, nome) values
    (v_loja, 'andamento', 'Primeiro contato'), (v_loja, 'andamento', 'Agendado'), (v_loja, 'andamento', 'Follow-up'),
    (v_loja, 'origem', 'Meta'), (v_loja, 'origem', 'Google'), (v_loja, 'origem', 'Site'), (v_loja, 'origem', 'Indicação');
  return v_loja;
end;
$$;

-- Mostra como ficou: cada loja com 7 tags.
select l.nome as loja, (select count(*) from public.tags t where t.loja_id = l.id) as tags
from public.lojas l
order by l.criada_em;
