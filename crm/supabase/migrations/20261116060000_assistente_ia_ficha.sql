-- Assistente IA, parte 2: ficha guiada (instruções), resposta automática, passar para a equipe, agendamento,
-- retomar cliente parado, base de conhecimento e consumo.

-- ============ Configuração: novos campos ============
alter table public.ia_config
  -- Respostas da ficha guiada (nome, endereço, o que a loja oferece, perguntas, regras…).
  add column if not exists ficha jsonb not null default '{}' check (jsonb_typeof(ficha) = 'object' and length(ficha::text) <= 20000),
  -- Instruções que a IA lê antes de cada resposta: geradas pela ficha ou escritas à mão ("texto livre").
  add column if not exists instrucoes text not null default '' check (length(instrucoes) <= 30000),
  add column if not exists modo_instrucoes text not null default 'ficha' check (modo_instrucoes in ('ficha', 'livre')),
  add column if not exists tamanho text not null default 'curta' check (tamanho in ('curta', 'media')),
  add column if not exists espera_segundos int not null default 6 check (espera_segundos between 0 and 60),
  add column if not exists max_respostas int not null default 15 check (max_respostas between 0 and 100), -- 0 = sem limite
  add column if not exists passar_para uuid, -- vendedor que recebe a conversa (vazio = fila, qualquer um pega)
  add column if not exists etapa_agendado uuid, -- etapa do funil quando a IA agenda (vazio = não mexe no funil)
  add column if not exists retomar boolean not null default false,
  add column if not exists retomar_minutos int not null default 60 check (retomar_minutos between 30 and 1380),
  add column if not exists retomar_max int not null default 2 check (retomar_max between 1 and 3);

-- Vendedor e etapa precisam ser da MESMA loja.
alter table public.ia_config drop constraint if exists ia_config_passar_para_fkey;
alter table public.ia_config add constraint ia_config_passar_para_fkey
  foreign key (loja_id, passar_para) references public.membros (loja_id, usuario_id) on delete set null (passar_para);
alter table public.ia_config drop constraint if exists ia_config_etapa_agendado_fkey;
alter table public.ia_config add constraint ia_config_etapa_agendado_fkey
  foreign key (etapa_agendado, loja_id) references public.fases (id, loja_id) on delete set null (etapa_agendado);

-- O texto "sobre a loja" agora fica dentro da ficha.
update public.ia_config set ficha = jsonb_build_object('sobre', sobre_loja) where sobre_loja <> '' and ficha = '{}';
alter table public.ia_config drop column if exists sobre_loja;

-- ============ Base de conhecimento: textos que a IA consulta ============
create table if not exists public.ia_documentos (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas (id) on delete cascade,
  titulo text not null check (length(trim(titulo)) between 1 and 120),
  conteudo text not null check (length(trim(conteudo)) between 1 and 8000),
  criado_em timestamptz not null default now()
);
create index if not exists ia_documentos_loja_idx on public.ia_documentos (loja_id, criado_em);

alter table public.ia_documentos enable row level security;
revoke all on public.ia_documentos from anon, authenticated;
grant select, insert, update, delete on public.ia_documentos to authenticated;
drop policy if exists "equipe ve a base da ia" on public.ia_documentos;
create policy "equipe ve a base da ia" on public.ia_documentos
  for select to authenticated using (public.eh_membro(loja_id));
drop policy if exists "dono cuida da base da ia" on public.ia_documentos;
create policy "dono cuida da base da ia" on public.ia_documentos
  for all to authenticated using (public.eh_dono(loja_id)) with check (public.eh_dono(loja_id));

-- ============ Consumo: o que a IA fez (só a contagem, sem o conteúdo das mensagens) ============
create table if not exists public.ia_eventos (
  id bigint generated always as identity primary key,
  loja_id uuid not null references public.lojas (id) on delete cascade,
  contato_id uuid,
  tipo text not null check (tipo in ('resposta', 'teste', 'retomada', 'passou', 'agendou')),
  tokens_entrada int not null default 0,
  tokens_saida int not null default 0,
  criado_em timestamptz not null default now()
);
create index if not exists ia_eventos_loja_idx on public.ia_eventos (loja_id, criado_em desc);
create index if not exists ia_eventos_contato_idx on public.ia_eventos (contato_id, tipo, criado_em desc) where contato_id is not null;

alter table public.ia_eventos enable row level security;
revoke all on public.ia_eventos from anon, authenticated;
grant select on public.ia_eventos to authenticated; -- quem grava é só o servidor
drop policy if exists "dono ve o consumo da ia" on public.ia_eventos;
create policy "dono ve o consumo da ia" on public.ia_eventos
  for select to authenticated using (public.eh_dono(loja_id));

-- Confere: deve mostrar ia_documentos e ia_eventos com rls_ligado = true.
select tablename as tabela, rowsecurity as rls_ligado from pg_tables
where schemaname = 'public' and tablename in ('ia_documentos', 'ia_eventos');
