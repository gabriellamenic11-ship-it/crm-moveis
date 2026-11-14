-- Numeração dos orçamentos começa em #1000 em cada loja (#0001 parecia "o primeiro cliente da loja").
-- Orçamentos que já existem mantêm o número; o próximo passa a ser pelo menos #1000.
create or replace function public.definir_numero_orcamento()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('orcamento:' || new.loja_id::text));
  select greatest(coalesce(max(numero), 0) + 1, 1000) into new.numero from public.orcamentos where loja_id = new.loja_id;
  return new;
end;
$$;

-- Confere: deve mostrar 1000 (ou mais, se a loja já tiver passado disso).
select greatest(coalesce(max(numero), 0) + 1, 1000) as proximo_numero from public.orcamentos;
