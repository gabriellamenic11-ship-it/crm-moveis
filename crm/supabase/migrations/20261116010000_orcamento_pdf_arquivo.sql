-- Orçamento em PDF: o CRM monta o arquivo e guarda na pasta privada da conversa ("anexos"),
-- para ele ir ao cliente pelo WhatsApp como documento. Antes, só mensagens do tipo "arquivo" tinham anexo.
alter table public.mensagens drop constraint if exists mensagens_arquivo_check;
alter table public.mensagens add constraint mensagens_arquivo_check
  check ((tipo <> 'arquivo' or anexo is not null) and (anexo is null or tipo in ('arquivo', 'orcamento_pdf')));

-- Confere: deve mostrar a regra nova.
select conname as regra from pg_constraint where conrelid = 'public.mensagens'::regclass and conname = 'mensagens_arquivo_check';
