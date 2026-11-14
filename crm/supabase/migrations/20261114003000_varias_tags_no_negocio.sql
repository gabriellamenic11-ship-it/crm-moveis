-- Várias tags por negócio (ex.: "Porta", "Follow-up 1", "Quer à vista").
-- Antes cada negócio tinha uma só tag (coluna andamento); ela é copiada para a lista nova e a coluna antiga sai.
alter table public.negocios add column if not exists tags text[] not null default '{}' check (cardinality(tags) <= 20);

update public.negocios set tags = array[andamento] where andamento is not null and cardinality(tags) = 0;

alter table public.negocios drop column andamento;

-- Confere: quantos negócios têm tag (deve bater com os que tinham antes).
select count(*) filter (where cardinality(tags) > 0) as negocios_com_tag, count(*) as total from public.negocios;
