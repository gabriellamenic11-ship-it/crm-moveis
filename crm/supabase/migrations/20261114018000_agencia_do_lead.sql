-- Agência de marketing que trouxe o lead (para lojas que trabalham com mais de uma agência).
-- Cada loja cadastra as próprias agências na aba Funil (grupo "agencia" das tags); o CRM não traz nomes prontos.
alter table public.tags drop constraint if exists tags_grupo_check;
alter table public.tags add constraint tags_grupo_check check (grupo in ('andamento', 'origem', 'agencia'));

alter table public.contatos add column if not exists agencia text check (agencia is null or length(agencia) <= 40);

-- Confere: deve mostrar a coluna agencia.
select column_name from information_schema.columns where table_schema = 'public' and table_name = 'contatos' and column_name = 'agencia';
