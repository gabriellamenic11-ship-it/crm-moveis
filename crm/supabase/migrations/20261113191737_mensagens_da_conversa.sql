-- Conversas: mensagens trocadas com cada contato da loja.
-- Enquanto o WhatsApp oficial não estiver conectado (etapa 5), as mensagens ficam "aguardando_whatsapp".

create table public.mensagens (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas (id) on delete cascade,
  contato_id uuid not null,
  direcao text not null default 'saida' check (direcao in ('saida', 'entrada')), -- saida = loja → cliente
  tipo text not null default 'texto' check (tipo in ('texto', 'orcamento', 'catalogo')),
  texto text not null check (length(texto) between 1 and 4000),
  orcamento_id uuid,
  catalogo_id uuid,
  status text not null default 'aguardando_whatsapp' check (status in ('aguardando_whatsapp', 'enviada', 'entregue', 'lida', 'erro')),
  enviado_por uuid references auth.users (id) on delete set null,
  criada_em timestamptz not null default now(),
  foreign key (contato_id, loja_id) references public.contatos (id, loja_id) on delete cascade,
  foreign key (orcamento_id, loja_id) references public.orcamentos (id, loja_id) on delete set null (orcamento_id),
  check ((tipo = 'orcamento') = (orcamento_id is not null) or orcamento_id is null)
);
create index mensagens_contato_idx on public.mensagens (contato_id, criada_em desc);

-- catalogos_fornecedor precisa de (id, loja_id) único para a mensagem apontar para o catálogo da mesma loja.
alter table public.catalogos_fornecedor add constraint catalogos_fornecedor_id_loja_unico unique (id, loja_id);
alter table public.mensagens add constraint mensagens_catalogo_fkey
  foreign key (catalogo_id, loja_id) references public.catalogos_fornecedor (id, loja_id) on delete set null (catalogo_id);

alter table public.mensagens enable row level security;
revoke all on public.mensagens from anon;
grant select, insert, update, delete on public.mensagens to authenticated;
create policy "membros usam as mensagens" on public.mensagens
  for all to authenticated using (public.eh_membro(loja_id)) with check (public.eh_membro(loja_id));

-- Confere: deve mostrar mensagens com rls_ligado = true.
select tablename as tabela, rowsecurity as rls_ligado from pg_tables where schemaname = 'public' and tablename = 'mensagens';
