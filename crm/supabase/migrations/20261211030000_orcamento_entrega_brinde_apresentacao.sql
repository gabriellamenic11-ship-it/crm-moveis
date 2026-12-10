-- Orçamento: prazo de entrega e brinde (opcionais), e a apresentação fixa da loja que entra em todo orçamento.
alter table public.orcamentos add column if not exists prazo_entrega text check (prazo_entrega is null or length(prazo_entrega) <= 100);
alter table public.orcamentos add column if not exists brinde text check (brinde is null or length(brinde) <= 200);
alter table public.lojas add column if not exists apresentacao_orcamento text check (apresentacao_orcamento is null or length(apresentacao_orcamento) <= 600);

-- Conferência: deve mostrar 3 linhas.
select table_name as tabela, column_name as coluna from information_schema.columns
where table_schema = 'public'
  and ((table_name = 'orcamentos' and column_name in ('prazo_entrega', 'brinde')) or (table_name = 'lojas' and column_name = 'apresentacao_orcamento'))
order by 1, 2;
