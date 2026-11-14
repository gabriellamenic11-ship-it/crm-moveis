-- O CRM passa a focar em lojas de produto pronto (móveis convencionais, decoração, luminárias, tapetes,
-- cortinas, marmorarias, materiais de construção…). O campo "Interesse" (planejado/convencional) sai.
alter table public.contatos drop column if exists interesse;

-- Confere: deve voltar vazio (a coluna não existe mais).
select column_name from information_schema.columns where table_schema = 'public' and table_name = 'contatos' and column_name = 'interesse';
