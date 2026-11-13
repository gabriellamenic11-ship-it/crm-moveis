-- Correções da revisão de segurança (etapa 6). Todas dentro da MESMA loja: nenhuma loja via dados de outra.
-- 1) "Ver só os próprios leads" passa a valer também para contatos, conversas e orçamentos (antes só negócios).
-- 2) O limite de desconto do vendedor considera o preço baixado e os descontos somados (item + geral).
-- 3) Histórico das conversas não pode ser reescrito; autor e datas não podem ser forjados.
-- 4) Funções de permissão só respondem sobre a própria loja.

-- ============ 4) Funções de permissão só falam da loja de quem pergunta ============
create or replace function public.ve_negocio(p_loja uuid, p_vendedor uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select public.eh_membro(p_loja) and (
    public.eh_dono(p_loja)
    or p_vendedor is null
    or p_vendedor = (select auth.uid())
    or not coalesce((select vendedor_ve_so_proprios from public.lojas where id = p_loja), false)
  );
$$;

create or replace function public.pode_editar_funil(p_loja uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select public.eh_membro(p_loja)
     and (public.eh_dono(p_loja) or coalesce((select vendedor_edita_funil from public.lojas where id = p_loja), false));
$$;

-- ============ 1) "Ver só os próprios leads" em contatos, conversas e orçamentos ============
-- Contato visível: dono; ou a regra desligada; ou contato sem negócio (lead novo); ou com negócio do vendedor / sem responsável.
create function public.ve_contato(p_loja uuid, p_contato uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select public.eh_membro(p_loja) and (
    public.eh_dono(p_loja)
    or not coalesce((select vendedor_ve_so_proprios from public.lojas where id = p_loja), false)
    or not exists (select 1 from public.negocios n where n.contato_id = p_contato)
    or exists (
      select 1 from public.negocios n
      where n.contato_id = p_contato and (n.vendedor_id is null or n.vendedor_id = (select auth.uid()))
    )
  );
$$;

-- Orçamento visível: segue o negócio dele; orçamento sem negócio segue quem criou.
create function public.ve_orcamento(p_loja uuid, p_negocio uuid, p_criado_por uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select public.eh_membro(p_loja) and (
    public.eh_dono(p_loja)
    or not coalesce((select vendedor_ve_so_proprios from public.lojas where id = p_loja), false)
    or (p_negocio is not null and exists (
      select 1 from public.negocios n
      where n.id = p_negocio and n.loja_id = p_loja and (n.vendedor_id is null or n.vendedor_id = (select auth.uid()))
    ))
    or (p_negocio is null and (p_criado_por is null or p_criado_por = (select auth.uid())))
  );
$$;

create function public.ve_item_orcamento(p_orcamento uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.orcamentos o
    where o.id = p_orcamento and public.ve_orcamento(o.loja_id, o.negocio_id, o.criado_por)
  );
$$;

revoke execute on function public.ve_contato, public.ve_orcamento, public.ve_item_orcamento from public, anon;
grant execute on function public.ve_contato, public.ve_orcamento, public.ve_item_orcamento to authenticated;

drop policy "membros usam os contatos" on public.contatos;
create policy "membros veem os contatos permitidos" on public.contatos
  for select to authenticated using (public.ve_contato(loja_id, id));
create policy "membros criam contatos" on public.contatos
  for insert to authenticated with check (public.eh_membro(loja_id));
create policy "membros alteram os contatos permitidos" on public.contatos
  for update to authenticated using (public.ve_contato(loja_id, id)) with check (public.eh_membro(loja_id));
create policy "membros apagam os contatos permitidos" on public.contatos
  for delete to authenticated using (public.ve_contato(loja_id, id));

drop policy "membros usam os orcamentos" on public.orcamentos;
create policy "membros veem os orcamentos permitidos" on public.orcamentos
  for select to authenticated using (public.ve_orcamento(loja_id, negocio_id, criado_por));
-- Ao criar: o autor é quem está logado, e o negócio ligado precisa ser um que a pessoa enxerga.
create policy "membros criam orcamentos" on public.orcamentos
  for insert to authenticated
  with check (criado_por = (select auth.uid()) and public.ve_orcamento(loja_id, negocio_id, criado_por));
create policy "membros alteram os orcamentos permitidos" on public.orcamentos
  for update to authenticated
  using (public.ve_orcamento(loja_id, negocio_id, criado_por))
  with check (public.ve_orcamento(loja_id, negocio_id, criado_por));
create policy "membros apagam os orcamentos permitidos" on public.orcamentos
  for delete to authenticated using (public.ve_orcamento(loja_id, negocio_id, criado_por));

drop policy "membros usam os itens do orcamento" on public.orcamento_itens;
create policy "membros usam os itens dos orcamentos permitidos" on public.orcamento_itens
  for all to authenticated
  using (public.eh_membro(loja_id) and public.ve_item_orcamento(orcamento_id))
  with check (public.eh_membro(loja_id) and public.ve_item_orcamento(orcamento_id));

-- ============ 3) Conversas: só leitura e envio; sem reescrever o histórico ============
drop policy "membros usam as mensagens" on public.mensagens;
revoke update, delete on public.mensagens from authenticated;
create policy "membros veem as conversas permitidas" on public.mensagens
  for select to authenticated using (public.ve_contato(loja_id, contato_id));
-- Pelo CRM só se envia mensagem da loja para o cliente, em nome de quem está logado, aguardando o WhatsApp.
-- (Mensagens recebidas e mudanças de status virão do servidor do WhatsApp, na etapa 5.)
create policy "membros enviam mensagens" on public.mensagens
  for insert to authenticated
  with check (
    public.ve_contato(loja_id, contato_id)
    and direcao = 'saida'
    and status = 'aguardando_whatsapp'
    and enviado_por = (select auth.uid())
  );

-- Data da fase: sempre definida pelo banco (o Dashboard usa para saber quando o negócio foi vendido).
create or replace function public.marcar_mudanca_de_fase()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.fase_id is distinct from old.fase_id then
    new.fase_desde := now();
  else
    new.fase_desde := old.fase_desde;
  end if;
  return new;
end;
$$;
drop trigger negocio_fase_desde on public.negocios;
create trigger negocio_fase_desde before insert or update on public.negocios
  for each row execute function public.marcar_mudanca_de_fase();

-- ============ 2) Limite de desconto: preço baixado e descontos somados contam ============
-- Desconto total de um item em %, comparado ao preço de catálogo (item avulso: comparado ao próprio preço).
-- Ex.: catálogo 1.000, vendido a 900 com 5% no item e 5% geral → 1 − 0,9 × 0,95 × 0,95 = 18,8%.
create function public.desconto_total_item(p_loja uuid, p_produto uuid, p_preco numeric, p_desconto numeric, p_geral numeric)
returns numeric
language sql stable security definer
set search_path = ''
as $$
  with ref as (
    select coalesce((select preco from public.produtos where id = p_produto and loja_id = p_loja and preco > 0), p_preco) as preco
  )
  select case when ref.preco <= 0 then coalesce(p_geral, 0)
              else (1 - (p_preco / ref.preco) * (1 - p_desconto / 100) * (1 - coalesce(p_geral, 0) / 100)) * 100 end
  from ref;
$$;
revoke execute on function public.desconto_total_item from public, anon, authenticated;

create or replace function public.verificar_limite_desconto()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_limite numeric;
  v_geral numeric;
  v_pior numeric;
begin
  select desconto_max_vendedor into v_limite from public.lojas where id = new.loja_id;
  if v_limite is null or public.eh_dono(new.loja_id) then
    return new;
  end if;

  -- Cada tabela tem os seus campos (lidos em comandos separados: o outro campo não existe nesta tabela).
  if tg_table_name = 'orcamento_itens' then
    select desconto_geral_pct into v_geral from public.orcamentos where id = new.orcamento_id;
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

-- Confere: as políticas novas estão no lugar.
select tablename as tabela, count(*) as politicas
from pg_policies
where schemaname = 'public' and tablename in ('contatos', 'mensagens', 'orcamentos', 'orcamento_itens')
group by tablename order by tablename;
