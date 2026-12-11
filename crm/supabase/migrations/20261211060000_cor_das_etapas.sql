-- Cor de cada etapa do funil, escolhida pela loja (vazio = cor automática pela posição, como antes).
alter table public.fases
  add column if not exists cor text check (cor is null or cor ~ '^#[0-9a-f]{6}$');

select column_name from information_schema.columns
where table_schema = 'public' and table_name = 'fases' and column_name = 'cor';
