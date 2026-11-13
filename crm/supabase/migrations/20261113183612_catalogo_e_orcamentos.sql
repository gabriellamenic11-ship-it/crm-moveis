-- Etapa 4: dados da empresa (Admin), catálogo com Categoria → Tipo, e orçamentos.
-- Todas as tabelas com RLS por loja; chaves compostas impedem ligar dados de lojas diferentes.

-- ============ Dados da empresa (razão social e CNPJ da loja) ============
create table public.empresas (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas (id) on delete cascade,
  razao_social text not null check (length(trim(razao_social)) between 2 and 150),
  cnpj text not null check (cnpj ~ '^[0-9]{14}$'), -- só dígitos
  criada_em timestamptz not null default now(),
  unique (id, loja_id),
  unique (loja_id, cnpj)
);

-- ============ Catálogo ============
create table public.categorias (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas (id) on delete cascade,
  nome text not null check (length(trim(nome)) between 1 and 60),
  unique (id, loja_id),
  unique (loja_id, nome)
);

create table public.tipos (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null,
  categoria_id uuid not null,
  nome text not null check (length(trim(nome)) between 1 and 60),
  unique (id, loja_id),
  unique (categoria_id, nome),
  foreign key (categoria_id, loja_id) references public.categorias (id, loja_id) on delete cascade
);

create table public.produtos (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas (id) on delete cascade,
  nome text not null check (length(trim(nome)) between 1 and 150),
  descricao text not null default '' check (length(descricao) <= 300),
  sku text not null check (length(trim(sku)) between 1 and 40),
  categoria_id uuid,
  tipo_id uuid,
  ambiente text check (ambiente is null or length(ambiente) <= 40),
  estoque int not null default 0 check (estoque >= 0),
  preco numeric(12, 2) not null check (preco >= 0),
  criado_em timestamptz not null default now(),
  unique (id, loja_id),
  unique (loja_id, sku),
  foreign key (categoria_id, loja_id) references public.categorias (id, loja_id) on delete set null (categoria_id),
  foreign key (tipo_id, loja_id) references public.tipos (id, loja_id) on delete set null (tipo_id)
);

-- ============ Orçamentos ============
-- negocios precisa de (id, loja_id) único para a chave composta de orcamentos.
alter table public.negocios add constraint negocios_id_loja_unico unique (id, loja_id);

create table public.orcamentos (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas (id) on delete cascade,
  numero int not null, -- sequência própria de cada loja (#1, #2…), definida pelo gatilho abaixo
  negocio_id uuid,
  cliente_nome text not null check (length(trim(cliente_nome)) between 1 and 120),
  arquiteto text check (arquiteto is null or length(arquiteto) <= 120),
  empresa_id uuid,
  forma_pagamento text not null default 'pix' check (forma_pagamento in ('pix', 'cartao', 'boleto', 'dinheiro')),
  parcelas int not null default 1 check (parcelas between 1 and 24),
  validade date not null,
  desconto_geral_pct numeric(5, 2) not null default 0 check (desconto_geral_pct between 0 and 100),
  frete numeric(12, 2) not null default 0 check (frete >= 0),
  status text not null default 'rascunho' check (status in ('rascunho', 'enviado')),
  enviado_em timestamptz,
  criado_por uuid references auth.users (id) on delete set null,
  criado_em timestamptz not null default now(),
  unique (id, loja_id),
  unique (loja_id, numero),
  foreign key (negocio_id, loja_id) references public.negocios (id, loja_id) on delete set null (negocio_id),
  foreign key (empresa_id, loja_id) references public.empresas (id, loja_id) on delete set null (empresa_id)
);

create table public.orcamento_itens (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null,
  orcamento_id uuid not null,
  produto_id uuid,
  descricao text not null check (length(trim(descricao)) between 1 and 200),
  quantidade int not null check (quantidade between 1 and 9999),
  preco_unit numeric(12, 2) not null check (preco_unit >= 0),
  desconto_pct numeric(5, 2) not null default 0 check (desconto_pct between 0 and 100),
  ordem int not null default 0,
  foreign key (orcamento_id, loja_id) references public.orcamentos (id, loja_id) on delete cascade,
  foreign key (produto_id, loja_id) references public.produtos (id, loja_id) on delete set null (produto_id)
);
create index orcamento_itens_orcamento_idx on public.orcamento_itens (orcamento_id);

-- Número do orçamento: próximo da loja, com trava para dois orçamentos criados ao mesmo tempo não repetirem o número.
create function public.definir_numero_orcamento()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('orcamento:' || new.loja_id::text));
  select coalesce(max(numero), 0) + 1 into new.numero from public.orcamentos where loja_id = new.loja_id;
  return new;
end;
$$;
revoke execute on function public.definir_numero_orcamento from public, anon, authenticated;

create trigger orcamento_numero before insert on public.orcamentos
  for each row execute function public.definir_numero_orcamento();

-- ============ Catálogos de fornecedores (PDF) ============
-- O PDF fica no Storage do Supabase (pasta da loja); esta tabela guarda fornecedor, categoria e tipo para filtrar.
create table public.catalogos_fornecedor (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas (id) on delete cascade,
  fornecedor text not null check (length(trim(fornecedor)) between 1 and 80),
  titulo text not null check (length(trim(titulo)) between 1 and 120),
  categoria_id uuid,
  tipo_id uuid,
  arquivo text not null unique, -- caminho no Storage: <loja_id>/<id>.pdf
  tamanho_bytes bigint not null check (tamanho_bytes > 0),
  enviado_por uuid references auth.users (id) on delete set null,
  criado_em timestamptz not null default now(),
  check (arquivo like loja_id::text || '/%'), -- o arquivo sempre fica na pasta da própria loja
  foreign key (categoria_id, loja_id) references public.categorias (id, loja_id) on delete set null (categoria_id),
  foreign key (tipo_id, loja_id) references public.tipos (id, loja_id) on delete set null (tipo_id)
);

-- Pasta privada de PDFs (máx. 50 MB por arquivo, só PDF).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('catalogos', 'catalogos', false, 52428800, array['application/pdf'])
on conflict (id) do nothing;

-- Cada loja só lê, envia e apaga arquivos dentro da própria pasta (<loja_id>/...).
create policy "loja le os proprios catalogos" on storage.objects
  for select to authenticated
  using (bucket_id = 'catalogos' and public.eh_membro(((storage.foldername(name))[1])::uuid));
create policy "loja envia catalogos na propria pasta" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'catalogos' and public.eh_membro(((storage.foldername(name))[1])::uuid));
create policy "loja apaga os proprios catalogos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'catalogos' and public.eh_membro(((storage.foldername(name))[1])::uuid));

-- ============ Permissões (RLS) ============
alter table public.empresas enable row level security;
alter table public.categorias enable row level security;
alter table public.tipos enable row level security;
alter table public.produtos enable row level security;
alter table public.orcamentos enable row level security;
alter table public.orcamento_itens enable row level security;
alter table public.catalogos_fornecedor enable row level security;

revoke all on public.empresas, public.categorias, public.tipos, public.produtos, public.orcamentos, public.orcamento_itens, public.catalogos_fornecedor from anon;
grant select, insert, update, delete on public.empresas, public.categorias, public.tipos, public.produtos, public.orcamentos, public.orcamento_itens, public.catalogos_fornecedor to authenticated;

-- Empresa: toda a equipe vê (para escolher no orçamento); só o dono cadastra, altera ou apaga.
create policy "membros veem as empresas" on public.empresas
  for select to authenticated using (public.eh_membro(loja_id));
create policy "dono cadastra empresas" on public.empresas
  for insert to authenticated with check (public.eh_dono(loja_id));
create policy "dono altera empresas" on public.empresas
  for update to authenticated using (public.eh_dono(loja_id)) with check (public.eh_dono(loja_id));
create policy "dono apaga empresas" on public.empresas
  for delete to authenticated using (public.eh_dono(loja_id));

create policy "membros usam as categorias" on public.categorias
  for all to authenticated using (public.eh_membro(loja_id)) with check (public.eh_membro(loja_id));
create policy "membros usam os tipos" on public.tipos
  for all to authenticated using (public.eh_membro(loja_id)) with check (public.eh_membro(loja_id));
create policy "membros usam os produtos" on public.produtos
  for all to authenticated using (public.eh_membro(loja_id)) with check (public.eh_membro(loja_id));
create policy "membros usam os orcamentos" on public.orcamentos
  for all to authenticated using (public.eh_membro(loja_id)) with check (public.eh_membro(loja_id));
create policy "membros usam os catalogos de fornecedor" on public.catalogos_fornecedor
  for all to authenticated using (public.eh_membro(loja_id)) with check (public.eh_membro(loja_id));
create policy "membros usam os itens do orcamento" on public.orcamento_itens
  for all to authenticated using (public.eh_membro(loja_id)) with check (public.eh_membro(loja_id));

-- Mostra as tabelas novas e se o RLS está ligado em cada uma (todas devem estar "true").
select tablename as tabela, rowsecurity as rls_ligado
from pg_tables
where schemaname = 'public' and tablename in ('empresas', 'categorias', 'tipos', 'produtos', 'orcamentos', 'orcamento_itens', 'catalogos_fornecedor')
order by tablename;
