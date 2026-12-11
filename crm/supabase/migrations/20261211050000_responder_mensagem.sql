-- "Responder" uma mensagem específica (como no WhatsApp): a nova mensagem aponta para a que está sendo respondida.
-- Vale para a equipe (pelo CRM) e para o cliente (quando ele responde citando uma mensagem).
-- Apagar a mensagem original não apaga a resposta: só some a citação.
alter table public.mensagens
  add column if not exists responde_a uuid references public.mensagens (id) on delete set null;

create index if not exists mensagens_responde_a_idx on public.mensagens (responde_a) where responde_a is not null;

select column_name from information_schema.columns
where table_schema = 'public' and table_name = 'mensagens' and column_name = 'responde_a';
