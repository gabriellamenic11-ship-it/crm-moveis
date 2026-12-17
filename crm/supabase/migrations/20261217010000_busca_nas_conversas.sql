-- Busca por palavra dentro das conversas (como no WhatsApp): "preço", "itaim", "sofá 3.000".
-- Sem diferença de acento e de maiúscula, e rápida mesmo com milhares de mensagens (índice de trechos de texto).
create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- Texto sem acento e em minúsculas ("Preço" → "preco"). Imutável para poder virar índice.
create or replace function public.sem_acento(p_texto text)
returns text
language sql immutable parallel safe
set search_path = ''
as $$
  select lower(extensions.unaccent('extensions.unaccent'::regdictionary, coalesce(p_texto, '')));
$$;

create index if not exists mensagens_texto_busca_idx on public.mensagens using gin (public.sem_acento(texto) extensions.gin_trgm_ops);

-- Conversas da loja com a palavra: devolve o contato e a mensagem mais recente que tem o texto.
-- Só para quem é da loja, e só as conversas que a pessoa pode ver (vendedor que vê só os seus, por exemplo).
create or replace function public.buscar_nas_conversas(p_loja uuid, p_termo text)
returns table (contato_id uuid, texto text)
language sql stable security definer
set search_path = ''
as $$
  with achadas as (
    select m.contato_id, m.texto, m.criada_em
    from public.mensagens m
    where public.eh_membro(p_loja)
      and length(trim(coalesce(p_termo, ''))) >= 2
      and m.loja_id = p_loja
      and public.sem_acento(m.texto) like '%' || replace(replace(replace(public.sem_acento(trim(p_termo)), '\', '\\'), '%', '\%'), '_', '\_') || '%'
  ),
  por_conversa as (
    select distinct on (a.contato_id) a.contato_id, a.texto, a.criada_em
    from achadas a
    order by a.contato_id, a.criada_em desc
  )
  select p.contato_id, p.texto
  from por_conversa p
  where public.ve_contato(p_loja, p.contato_id)
  order by p.criada_em desc
  limit 100;
$$;

revoke execute on function public.buscar_nas_conversas from public, anon;
grant execute on function public.buscar_nas_conversas to authenticated;
revoke execute on function public.sem_acento from anon;

-- Conferência: "Preço" sem acento vira "preco", e a função nova existe.
select public.sem_acento('Preço no Itaim Paulista') as exemplo,
  exists (select 1 from pg_proc where proname = 'buscar_nas_conversas') as busca_criada;
