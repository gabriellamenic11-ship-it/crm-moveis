-- Logo da loja: aparece no orçamento em PDF, antes do nome da loja.
-- O arquivo fica na pasta pública "fotos-produtos", dentro da pasta da própria loja (<loja_id>/logo-....png),
-- com nome aleatório. Só o dono altera a loja (política "dono altera a loja" já existente).
alter table public.lojas add column if not exists logo text check (logo is null or logo like id::text || '/%');

-- Confere: deve mostrar a coluna logo.
select column_name from information_schema.columns where table_schema = 'public' and table_name = 'lojas' and column_name = 'logo';
