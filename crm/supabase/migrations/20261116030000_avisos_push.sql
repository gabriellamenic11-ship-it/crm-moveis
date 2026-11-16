-- Avisos com o CRM fechado (Web Push): cada aparelho em que a pessoa ativou as notificações.
-- Quando chega mensagem pelo WhatsApp, a função "whatsapp-webhook" manda o aviso para esses aparelhos.
create table if not exists public.push_inscricoes (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null,
  usuario_id uuid not null default auth.uid(),
  endpoint text not null unique check (endpoint like 'https://%' and length(endpoint) <= 1000),
  p256dh text not null check (length(p256dh) between 20 and 200),
  auth text not null check (length(auth) between 10 and 100),
  criado_em timestamptz not null default now(),
  -- Só quem é da equipe da loja; sai da equipe → os aparelhos dela param de receber.
  foreign key (loja_id, usuario_id) references public.membros (loja_id, usuario_id) on delete cascade
);

alter table public.push_inscricoes enable row level security;
revoke all on public.push_inscricoes from anon, authenticated;
grant select, insert, update, delete on public.push_inscricoes to authenticated;
-- Cada pessoa só vê e mexe nos próprios aparelhos.
drop policy if exists "cada um cuida dos proprios aparelhos" on public.push_inscricoes;
create policy "cada um cuida dos proprios aparelhos" on public.push_inscricoes
  for all to authenticated
  using (usuario_id = (select auth.uid()))
  with check (usuario_id = (select auth.uid()) and public.eh_membro(loja_id));

-- Confere: deve mostrar push_inscricoes com rls_ligado = true.
select tablename as tabela, rowsecurity as rls_ligado from pg_tables where schemaname = 'public' and tablename = 'push_inscricoes';
