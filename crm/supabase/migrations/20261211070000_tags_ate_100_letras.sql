-- Nomes de tags (andamento, origem e agência) com até 100 letras (antes 40).
-- A origem e a agência também ficam guardadas no contato: o limite lá acompanha.
alter table public.tags drop constraint if exists tags_nome_check;
alter table public.tags add constraint tags_nome_check check (length(trim(nome)) between 1 and 100);

alter table public.contatos drop constraint if exists contatos_origem_tamanho;
alter table public.contatos add constraint contatos_origem_tamanho check (origem is null or length(origem) <= 100);

alter table public.contatos drop constraint if exists contatos_agencia_check;
alter table public.contatos add constraint contatos_agencia_check check (agencia is null or length(agencia) <= 100);

-- Conferência: as 3 regras com o novo limite.
select conrelid::regclass as tabela, conname as regra, pg_get_constraintdef(oid) as definicao
from pg_constraint
where conname in ('tags_nome_check', 'contatos_origem_tamanho', 'contatos_agencia_check')
order by 1, 2;
