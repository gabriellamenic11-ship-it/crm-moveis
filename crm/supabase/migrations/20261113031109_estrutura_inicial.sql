-- Estrutura inicial do CRM Móveis.
-- Regra principal: cada loja só enxerga e altera os PRÓPRIOS dados (Row Level Security em todas as tabelas).

-- O projeto foi criado com "Automatically expose new tables" marcado. Isto desfaz esse padrão:
-- tabelas, funções e sequências NOVAS não ficam liberadas para a API; cada uma recebe acesso explícito abaixo.
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;

-- ============ Tabelas ============

create table public.lojas (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) between 2 and 120),
  criada_em timestamptz not null default now()
);

-- Quem trabalha em cada loja e com qual papel.
create table public.membros (
  loja_id uuid not null references public.lojas (id) on delete cascade,
  usuario_id uuid not null references auth.users (id) on delete cascade,
  nome text not null check (length(trim(nome)) between 1 and 120),
  papel text not null check (papel in ('dono', 'vendedor')),
  criado_em timestamptz not null default now(),
  primary key (loja_id, usuario_id)
);
create index membros_usuario_idx on public.membros (usuario_id);

-- Etapas do funil, editáveis por loja (aba Funil).
create table public.fases (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas (id) on delete cascade,
  nome text not null check (length(trim(nome)) between 1 and 60),
  ordem int not null,
  alerta_dias int check (alerta_dias is null or alerta_dias > 0), -- dias sem resposta até o lead contar como "parado"
  tipo text not null default 'aberta' check (tipo in ('aberta', 'vendido', 'perdido')),
  unique (id, loja_id)
);

create table public.contatos (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas (id) on delete cascade,
  nome text not null check (length(trim(nome)) between 1 and 120),
  telefone text not null check (telefone ~ '^[0-9]{10,13}$'), -- só dígitos, com DDD (e DDI opcional)
  origem text check (origem in ('Meta', 'Google', 'Site', 'Indicação')),
  criado_em timestamptz not null default now(),
  unique (id, loja_id),
  unique (loja_id, telefone) -- o telefone identifica o cliente dentro da loja
);

create table public.negocios (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas (id) on delete cascade,
  contato_id uuid not null,
  fase_id uuid not null,
  valor numeric(12, 2) check (valor is null or valor >= 0),
  nota text not null default '' check (length(nota) <= 500),
  andamento text check (andamento in ('Primeiro contato', 'Agendado', 'Follow-up')),
  vendedor_id uuid,
  ultima_resposta timestamptz not null default now(),
  criado_em timestamptz not null default now(),
  -- As chaves compostas impedem ligar um negócio a contato, fase ou vendedor de OUTRA loja.
  foreign key (contato_id, loja_id) references public.contatos (id, loja_id) on delete cascade,
  foreign key (fase_id, loja_id) references public.fases (id, loja_id),
  foreign key (loja_id, vendedor_id) references public.membros (loja_id, usuario_id) on delete set null (vendedor_id)
);
create index negocios_loja_idx on public.negocios (loja_id);

-- ============ Funções de permissão ============

create function public.eh_membro(p_loja uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.membros
    where loja_id = p_loja and usuario_id = (select auth.uid())
  );
$$;

create function public.eh_dono(p_loja uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.membros
    where loja_id = p_loja and usuario_id = (select auth.uid()) and papel = 'dono'
  );
$$;

-- Cria a loja de quem acabou de se cadastrar, com a pessoa como dona e as fases padrão.
create function public.criar_loja(p_nome_loja text, p_seu_nome text)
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

revoke execute on function public.eh_membro, public.eh_dono, public.criar_loja from public, anon;
grant execute on function public.eh_membro, public.eh_dono, public.criar_loja to authenticated;

-- ============ Row Level Security ============

alter table public.lojas enable row level security;
alter table public.membros enable row level security;
alter table public.fases enable row level security;
alter table public.contatos enable row level security;
alter table public.negocios enable row level security;

revoke all on public.lojas, public.membros, public.fases, public.contatos, public.negocios from anon;
grant select, update on public.lojas to authenticated;
grant select on public.membros to authenticated;
grant select, insert, update, delete on public.fases, public.contatos, public.negocios to authenticated;

-- Loja: membros veem; só o dono altera. Criação só pela função criar_loja.
create policy "membros veem a loja" on public.lojas
  for select to authenticated using (public.eh_membro(id));
create policy "dono altera a loja" on public.lojas
  for update to authenticated using (public.eh_dono(id)) with check (public.eh_dono(id));

-- Membros: cada um vê a equipe da própria loja. Convites e mudança de papel chegam na etapa 6 (Admin).
create policy "membros veem a equipe" on public.membros
  for select to authenticated using (public.eh_membro(loja_id));

-- Fases, contatos e negócios: qualquer membro da loja lê e altera (dono e vendedor).
create policy "membros usam as fases" on public.fases
  for all to authenticated using (public.eh_membro(loja_id)) with check (public.eh_membro(loja_id));
create policy "membros usam os contatos" on public.contatos
  for all to authenticated using (public.eh_membro(loja_id)) with check (public.eh_membro(loja_id));
create policy "membros usam os negocios" on public.negocios
  for all to authenticated using (public.eh_membro(loja_id)) with check (public.eh_membro(loja_id));
