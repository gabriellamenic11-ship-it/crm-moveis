-- Lembretes na conversa: "falar com o cliente amanhã às 11h". Na hora marcada, a pessoa que criou recebe a notificação
-- no celular/computador (a função whatsapp-webhook, rota /lembretes, chamada pelo agendador do banco a cada minuto).
create table if not exists public.lembretes (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null,
  contato_id uuid not null references public.contatos (id) on delete cascade,
  usuario_id uuid not null default auth.uid(),
  texto text not null check (length(trim(texto)) between 1 and 300),
  quando timestamptz not null,
  avisado_em timestamptz,
  criado_em timestamptz not null default now(),
  -- Saiu da equipe: os lembretes dela somem junto.
  foreign key (loja_id, usuario_id) references public.membros (loja_id, usuario_id) on delete cascade
);
create index if not exists lembretes_pendentes_idx on public.lembretes (quando) where avisado_em is null;
create index if not exists lembretes_contato_idx on public.lembretes (contato_id);

-- Cada pessoa vê e mexe só nos próprios lembretes, da loja dela e de conversas que ela pode ver.
alter table public.lembretes enable row level security;
revoke all on public.lembretes from anon, authenticated;
grant select, insert, delete on public.lembretes to authenticated;
drop policy if exists "cada um cuida dos proprios lembretes" on public.lembretes;
create policy "cada um cuida dos proprios lembretes" on public.lembretes
  for all to authenticated
  using (usuario_id = (select auth.uid()) and public.eh_membro(loja_id))
  with check (
    usuario_id = (select auth.uid())
    and public.ve_contato(loja_id, contato_id)
    and exists (select 1 from public.contatos c where c.id = contato_id and c.loja_id = lembretes.loja_id)
  );

-- Agendador: a cada minuto, só quando tem lembrete vencendo, chama a função que manda as notificações.
-- Usa o mesmo segredo da retomada da IA (Vault "ia_cron_segredo" e segredo IA_CRON_SEGREDO da função).
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.unschedule('lembretes-avisar') where exists (select 1 from cron.job where jobname = 'lembretes-avisar');
select cron.schedule(
  'lembretes-avisar',
  '* * * * *',
  $$
  select net.http_post(
    url := 'https://tewlcdmgfjlbahrzzacg.supabase.co/functions/v1/whatsapp-webhook/lembretes',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-lumi-cron', (select decrypted_secret from vault.decrypted_secrets where name = 'ia_cron_segredo')
    ),
    body := '{}'::jsonb
  )
  where exists (select 1 from public.lembretes where avisado_em is null and quando <= now());
  $$
);

-- Conferência: a tabela com RLS, a tarefa a cada minuto e se o segredo do agendador já existe.
select
  (select rowsecurity from pg_tables where schemaname = 'public' and tablename = 'lembretes') as rls_ligado,
  (select schedule from cron.job where jobname = 'lembretes-avisar') as agendador,
  exists (select 1 from vault.secrets where name = 'ia_cron_segredo') as segredo_existe;
