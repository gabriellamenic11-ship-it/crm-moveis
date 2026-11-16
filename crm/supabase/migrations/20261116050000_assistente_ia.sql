-- Assistente de IA no WhatsApp: cada loja liga/desliga, escolhe quando ela responde e quais funções usa.
-- Quem responde é a função "whatsapp-webhook" (servidor), com a chave da Anthropic guardada nos segredos da Supabase.

-- ============ Configuração da assistente (uma por loja) ============
create table if not exists public.ia_config (
  loja_id uuid primary key references public.lojas (id) on delete cascade,
  ligada boolean not null default false,
  -- sempre | fora_horario (só com a loja fechada) | primeiro_contato (até alguém da equipe responder)
  modo text not null default 'fora_horario' check (modo in ('sempre', 'fora_horario', 'primeiro_contato')),
  -- Funções que o dono liberou: qualificar o cliente, informar preços, montar orçamento, agendar visita.
  funcoes text[] not null default array['qualificar', 'precos', 'orcamento', 'agendar']
    check (funcoes <@ array['qualificar', 'precos', 'orcamento', 'agendar']),
  -- Horários por dia da semana (0 = domingo … 6 = sábado): {"1": ["09:00", "18:00"], ...}. Dia ausente = fechado.
  horario_loja jsonb not null default '{"1":["09:00","18:00"],"2":["09:00","18:00"],"3":["09:00","18:00"],"4":["09:00","18:00"],"5":["09:00","18:00"],"6":["09:00","13:00"]}'
    check (jsonb_typeof(horario_loja) = 'object' and length(horario_loja::text) <= 500),
  horario_visitas jsonb not null default '{"1":["09:00","17:00"],"2":["09:00","17:00"],"3":["09:00","17:00"],"4":["09:00","17:00"],"5":["09:00","17:00"],"6":["09:00","12:00"]}'
    check (jsonb_typeof(horario_visitas) = 'object' and length(horario_visitas::text) <= 500),
  nome text not null default 'Lia' check (length(trim(nome)) between 1 and 40),
  -- O que a IA pode contar sobre a loja: endereço, formas de pagamento, entrega, prazos, garantia…
  sobre_loja text not null default '' check (length(sobre_loja) <= 3000),
  atualizado_em timestamptz not null default now()
);

alter table public.ia_config enable row level security;
revoke all on public.ia_config from anon, authenticated;
grant select, insert, update on public.ia_config to authenticated;
drop policy if exists "equipe ve a configuracao da ia" on public.ia_config;
create policy "equipe ve a configuracao da ia" on public.ia_config
  for select to authenticated using (public.eh_membro(loja_id));
drop policy if exists "dono cria a configuracao da ia" on public.ia_config;
create policy "dono cria a configuracao da ia" on public.ia_config
  for insert to authenticated with check (public.eh_dono(loja_id));
drop policy if exists "dono altera a configuracao da ia" on public.ia_config;
create policy "dono altera a configuracao da ia" on public.ia_config
  for update to authenticated using (public.eh_dono(loja_id)) with check (public.eh_dono(loja_id));

-- ============ Visitas agendadas pela IA (só os donos veem) ============
create table if not exists public.agendamentos (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas (id) on delete cascade,
  contato_id uuid not null,
  quando timestamptz not null,
  observacao text not null default '' check (length(observacao) <= 500),
  situacao text not null default 'marcada' check (situacao in ('marcada', 'compareceu', 'faltou', 'cancelada')),
  criado_em timestamptz not null default now(),
  foreign key (contato_id, loja_id) references public.contatos (id, loja_id) on delete cascade
);
create index if not exists agendamentos_loja_idx on public.agendamentos (loja_id, quando);

alter table public.agendamentos enable row level security;
revoke all on public.agendamentos from anon, authenticated;
grant select, update, delete on public.agendamentos to authenticated;
drop policy if exists "donos cuidam das visitas" on public.agendamentos;
create policy "donos cuidam das visitas" on public.agendamentos
  for all to authenticated using (public.eh_dono(loja_id)) with check (public.eh_dono(loja_id));

-- ============ Conversa: IA pausada ("Assumir conversa") e selo "IA" nas mensagens ============
alter table public.contatos add column if not exists ia_pausada boolean not null default false;
alter table public.mensagens add column if not exists pela_ia boolean not null default false;

-- Pelo CRM ninguém grava mensagem "da IA" (só o servidor).
drop policy if exists "membros enviam mensagens" on public.mensagens;
create policy "membros enviam mensagens" on public.mensagens
  for insert to authenticated
  with check (
    public.ve_contato(loja_id, contato_id)
    and direcao = 'saida'
    and status = 'aguardando_whatsapp'
    and enviado_por = (select auth.uid())
    and not pela_ia
  );

-- Confere: deve mostrar ia_config e agendamentos com rls_ligado = true.
select tablename as tabela, rowsecurity as rls_ligado from pg_tables
where schemaname = 'public' and tablename in ('ia_config', 'agendamentos');
