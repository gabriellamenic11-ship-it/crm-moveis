-- Limite de desconto do vendedor separado: à vista (coluna que já existia) e parcelado (cartão em 2x ou mais).
-- null = sem limite. O parcelado começa igual ao limite que a loja já tinha.
alter table public.lojas add column if not exists desconto_max_vendedor_parcelado numeric(5, 2)
  check (desconto_max_vendedor_parcelado is null or desconto_max_vendedor_parcelado between 0 and 100);
update public.lojas set desconto_max_vendedor_parcelado = desconto_max_vendedor where desconto_max_vendedor_parcelado is null;

-- O banco confere o limite certo: parcelado quando o orçamento tem parcelas > 1 (só existe com cartão).
create or replace function public.verificar_limite_desconto()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_limite numeric;
  v_geral numeric;
  v_parcelas int;
  v_pior numeric;
begin
  if public.eh_dono(new.loja_id) then
    return new;
  end if;

  -- Cada tabela tem os seus campos (lidos em comandos separados: o outro campo não existe nesta tabela).
  if tg_table_name = 'orcamento_itens' then
    select desconto_geral_pct, parcelas into v_geral, v_parcelas from public.orcamentos where id = new.orcamento_id;
  else
    v_parcelas := new.parcelas;
  end if;

  select case when coalesce(v_parcelas, 1) > 1 then desconto_max_vendedor_parcelado else desconto_max_vendedor end
    into v_limite from public.lojas where id = new.loja_id;
  if v_limite is null then
    return new;
  end if;

  if tg_table_name = 'orcamento_itens' then
    v_pior := public.desconto_total_item(new.loja_id, new.produto_id, new.preco_unit, new.desconto_pct, v_geral);
  else
    select coalesce(max(public.desconto_total_item(i.loja_id, i.produto_id, i.preco_unit, i.desconto_pct, new.desconto_geral_pct)), new.desconto_geral_pct)
      into v_pior
    from public.orcamento_itens i where i.orcamento_id = new.id;
  end if;

  if v_pior > v_limite + 0.005 then -- folga de meio centésimo para arredondamento
    raise exception 'DESCONTO_ACIMA_DO_LIMITE:%', v_limite using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function public.verificar_limite_desconto from public, anon, authenticated;

-- Conferência: limites de cada loja.
select nome as loja, desconto_max_vendedor as a_vista, desconto_max_vendedor_parcelado as parcelado from public.lojas order by nome;
