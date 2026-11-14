-- Avisos de mensagem nova: o CRM aberto passa a receber as mensagens na hora (Supabase Realtime).
-- O Realtime respeita o RLS: cada pessoa só recebe as mensagens das conversas que pode ver.
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'mensagens') then
    alter publication supabase_realtime add table public.mensagens;
  end if;
end $$;

-- Confere: deve mostrar mensagens.
select tablename as tabela_em_tempo_real from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'mensagens';
