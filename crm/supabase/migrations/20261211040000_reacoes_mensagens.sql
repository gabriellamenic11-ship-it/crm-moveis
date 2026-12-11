-- Reações com emoji nas mensagens da conversa (como no WhatsApp).
-- reacao_loja: emoji que a equipe pôs (pelo CRM ou pelo celular da loja).
-- reacao_cliente: emoji que o cliente pôs.
-- Só o servidor grava (função whatsapp-enviar e webhook); a equipe continua sem "update" em mensagens.
alter table public.mensagens
  add column if not exists reacao_loja text check (char_length(reacao_loja) <= 16),
  add column if not exists reacao_cliente text check (char_length(reacao_cliente) <= 16);

select column_name from information_schema.columns
where table_schema = 'public' and table_name = 'mensagens' and column_name like 'reacao%';
