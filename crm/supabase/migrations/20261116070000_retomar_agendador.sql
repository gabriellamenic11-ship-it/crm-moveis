-- Assistente IA: "Retomar cliente parado". A cada 10 minutos o banco chama a função whatsapp-webhook (rota /retomar),
-- que confere quais clientes sumiram e decide se vale escrever de novo.
-- O segredo da chamada fica no Vault da Supabase (nome "ia_cron_segredo") e na função (IA_CRON_SEGREDO);
-- ele é criado à parte, na hora de publicar, e NUNCA entra no GitHub.
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule('ia-retomar') where exists (select 1 from cron.job where jobname = 'ia-retomar');
select cron.schedule(
  'ia-retomar',
  '*/10 * * * *',
  $$
  select net.http_post(
    url := 'https://tewlcdmgfjlbahrzzacg.supabase.co/functions/v1/whatsapp-webhook/retomar',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-lumi-cron', (select decrypted_secret from vault.decrypted_secrets where name = 'ia_cron_segredo')
    ),
    body := '{}'::jsonb
  )
  -- Só chama quando alguma loja ligou a retomada (sem gasto à toa).
  where exists (select 1 from public.ia_config where ligada and retomar);
  $$
);

-- Confere: deve mostrar a tarefa ia-retomar a cada 10 minutos.
select jobname as tarefa, schedule as quando from cron.job where jobname = 'ia-retomar';
