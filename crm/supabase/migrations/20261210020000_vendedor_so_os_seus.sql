-- "Ver só os próprios leads" fica mais rígido: o vendedor vê só os clientes em que ele é o responsável.
-- Antes ele via também os leads sem responsável e os contatos sem negócio (ex.: todo o histórico do WhatsApp).
-- Agora quem distribui os leads é o dono ou o gerente. Exceção: o contato que o próprio vendedor cadastrou.

-- Quem cadastrou o contato (null = veio do WhatsApp ou de antes desta mudança).
alter table public.contatos add column if not exists criado_por uuid default auth.uid();

create or replace function public.ve_negocio(p_loja uuid, p_vendedor uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select public.eh_membro(p_loja) and (
    public.eh_dono(p_loja)
    or p_vendedor = (select auth.uid())
    or not coalesce((select vendedor_ve_so_proprios from public.lojas where id = p_loja), false)
  );
$$;

create or replace function public.ve_contato(p_loja uuid, p_contato uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select public.eh_membro(p_loja) and (
    public.eh_dono(p_loja)
    or not coalesce((select vendedor_ve_so_proprios from public.lojas where id = p_loja), false)
    or exists (select 1 from public.negocios n where n.contato_id = p_contato and n.vendedor_id = (select auth.uid()))
    or (
      not exists (select 1 from public.negocios n where n.contato_id = p_contato)
      and exists (select 1 from public.contatos c where c.id = p_contato and c.criado_por = (select auth.uid()))
    )
  );
$$;

create or replace function public.ve_orcamento(p_loja uuid, p_negocio uuid, p_criado_por uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select public.eh_membro(p_loja) and (
    public.eh_dono(p_loja)
    or not coalesce((select vendedor_ve_so_proprios from public.lojas where id = p_loja), false)
    or (p_negocio is not null and exists (
      select 1 from public.negocios n
      where n.id = p_negocio and n.loja_id = p_loja and n.vendedor_id = (select auth.uid())
    ))
    or (p_negocio is null and (p_criado_por is null or p_criado_por = (select auth.uid())))
  );
$$;

-- Conferência: lojas com a regra ligada.
select nome as loja, vendedor_ve_so_proprios as vendedor_ve_so_os_seus from public.lojas order by nome;
