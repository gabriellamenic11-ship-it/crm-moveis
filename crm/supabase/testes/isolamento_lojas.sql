-- Teste de isolamento entre lojas. Rodar no SQL Editor do Supabase.
-- Cria duas lojas de teste (A e B), tenta "invadir" a loja A estando logado na B e apaga tudo no final.
-- Resultado esperado: "Success. No rows returned". Qualquer falha aparece como erro começando com "FALHOU".
-- Se der erro, nada fica salvo (o bloco inteiro é desfeito).

do $$
declare
  usuario_a uuid := gen_random_uuid();
  usuario_b uuid := gen_random_uuid();
  loja_a uuid;
  loja_b uuid;
  fase_a uuid;
  contato_a uuid;
  negocio_a uuid;
  produto_a uuid;
  orcamento_a uuid;
  orcamento_b uuid;
  n int;
begin
  insert into auth.users (id, email, aud, role) values
    (usuario_a, 'teste-a@exemplo.invalid', 'authenticated', 'authenticated'),
    (usuario_b, 'teste-b@exemplo.invalid', 'authenticated', 'authenticated');

  -- ===== Logado como A: cria a loja A com um cliente e um negócio =====
  perform set_config('request.jwt.claims', json_build_object('sub', usuario_a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';

  loja_a := public.criar_loja('Loja Teste A', 'Ana');
  select id into fase_a from public.fases where loja_id = loja_a order by ordem limit 1;
  insert into public.contatos (loja_id, nome, telefone) values (loja_a, 'Cliente A', '11900000001') returning id into contato_a;
  insert into public.negocios (loja_id, contato_id, fase_id) values (loja_a, contato_a, fase_a) returning id into negocio_a;

  select count(*) into n from public.fases;
  if n <> 7 then raise exception 'FALHOU: a loja A deveria ter 7 fases, tem %', n; end if;
  select count(*) into n from public.tags;
  if n <> 7 then raise exception 'FALHOU: a loja A deveria ter 7 tags, tem %', n; end if;
  -- Clique duplo em "Criar minha loja" não pode criar outra loja.
  if public.criar_loja('Loja Teste A de novo', 'Ana') <> loja_a then raise exception 'FALHOU: criou loja duplicada'; end if;

  -- Catálogo, empresa e orçamento da loja A
  insert into public.empresas (loja_id, razao_social, cnpj) values (loja_a, 'Loja A Ltda', '12345678000190');
  insert into public.produtos (loja_id, nome, sku, preco) values (loja_a, 'Mesa A', 'MESA-A', 1000) returning id into produto_a;
  insert into public.orcamentos (loja_id, negocio_id, cliente_nome, validade) values (loja_a, negocio_a, 'Cliente A', current_date + 7)
    returning id into orcamento_a;
  insert into public.orcamento_itens (loja_id, orcamento_id, produto_id, descricao, quantidade, preco_unit)
    values (loja_a, orcamento_a, produto_a, 'Mesa A', 1, 1000);
  select numero into n from public.orcamentos where id = orcamento_a;
  if n <> 1 then raise exception 'FALHOU: o primeiro orçamento da loja A deveria ser o nº 1, foi %', n; end if;
  insert into public.catalogos_fornecedor (loja_id, fornecedor, titulo, arquivo, tamanho_bytes)
    values (loja_a, 'Fornecedor A', 'Catálogo A', loja_a::text || '/teste.pdf', 1000);
  insert into public.mensagens (loja_id, contato_id, texto) values (loja_a, contato_a, 'Olá, cliente A!');

  -- ===== Logado como B: tenta ver e mexer na loja A =====
  perform set_config('request.jwt.claims', json_build_object('sub', usuario_b, 'role', 'authenticated')::text, true);
  loja_b := public.criar_loja('Loja Teste B', 'Bruno');

  select count(*) into n from public.lojas;
  if n <> 1 then raise exception 'FALHOU: B enxerga % loja(s), deveria ver só a dele', n; end if;
  select count(*) into n from public.membros;
  if n <> 1 then raise exception 'FALHOU: B enxerga % membro(s), deveria ver só ele', n; end if;
  select count(*) into n from public.contatos;
  if n <> 0 then raise exception 'FALHOU: B enxerga % contato(s) da loja A', n; end if;
  select count(*) into n from public.negocios;
  if n <> 0 then raise exception 'FALHOU: B enxerga % negócio(s) da loja A', n; end if;
  select count(*) into n from public.fases where loja_id = loja_a;
  if n <> 0 then raise exception 'FALHOU: B enxerga as fases da loja A'; end if;
  select count(*) into n from public.tags where loja_id = loja_a;
  if n <> 0 then raise exception 'FALHOU: B enxerga as tags da loja A'; end if;

  update public.fases set nome = 'invadida' where loja_id = loja_a;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHOU: B renomeou fases da loja A'; end if;

  begin
    insert into public.tags (loja_id, grupo, nome) values (loja_a, 'origem', 'Intrusa');
    raise exception 'FALHOU: B criou uma tag na loja A';
  exception when insufficient_privilege then null;
  end;

  -- Catálogo, empresa e orçamentos da loja A ficam invisíveis para B
  select count(*) into n from public.empresas;
  if n <> 0 then raise exception 'FALHOU: B enxerga a empresa (CNPJ) da loja A'; end if;
  select count(*) into n from public.produtos;
  if n <> 0 then raise exception 'FALHOU: B enxerga produtos da loja A'; end if;
  select count(*) into n from public.orcamentos;
  if n <> 0 then raise exception 'FALHOU: B enxerga orçamentos da loja A'; end if;
  select count(*) into n from public.orcamento_itens;
  if n <> 0 then raise exception 'FALHOU: B enxerga itens de orçamento da loja A'; end if;
  select count(*) into n from public.catalogos_fornecedor;
  if n <> 0 then raise exception 'FALHOU: B enxerga catálogos de fornecedor da loja A'; end if;
  select count(*) into n from public.mensagens;
  if n <> 0 then raise exception 'FALHOU: B enxerga mensagens das conversas da loja A'; end if;

  begin
    insert into public.mensagens (loja_id, contato_id, texto) values (loja_a, contato_a, 'mensagem intrusa');
    raise exception 'FALHOU: B escreveu na conversa de um cliente da loja A';
  exception when insufficient_privilege then null;
  end;

  begin
    insert into public.mensagens (loja_id, contato_id, texto) values (loja_b, contato_a, 'mensagem intrusa');
    raise exception 'FALHOU: B ligou uma mensagem dele a um cliente da loja A';
  exception when foreign_key_violation then null;
  end;

  begin
    -- Mesmo na loja dele, B não pode registrar um arquivo que está na pasta da loja A.
    insert into public.catalogos_fornecedor (loja_id, fornecedor, titulo, arquivo, tamanho_bytes)
      values (loja_b, 'X', 'X', loja_a::text || '/teste.pdf', 1000);
    raise exception 'FALHOU: B registrou um PDF da pasta da loja A';
  exception when check_violation or unique_violation then null;
  end;

  update public.produtos set preco = 1 where id = produto_a;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHOU: B mudou o preço de um produto da loja A'; end if;

  begin
    insert into public.produtos (loja_id, nome, sku, preco) values (loja_a, 'Intruso', 'X-1', 1);
    raise exception 'FALHOU: B criou um produto na loja A';
  exception when insufficient_privilege then null;
  end;

  -- B monta o próprio orçamento: numeração começa em 1 e não pode usar produto nem negócio da loja A
  insert into public.orcamentos (loja_id, cliente_nome, validade) values (loja_b, 'Cliente B', current_date + 7) returning id into orcamento_b;
  select numero into n from public.orcamentos where id = orcamento_b;
  if n <> 1 then raise exception 'FALHOU: o primeiro orçamento da loja B deveria ser o nº 1, foi %', n; end if;

  begin
    insert into public.orcamento_itens (loja_id, orcamento_id, produto_id, descricao, quantidade, preco_unit)
      values (loja_b, orcamento_b, produto_a, 'Mesa A', 1, 1000);
    raise exception 'FALHOU: B colocou um produto da loja A no orçamento dele';
  exception when foreign_key_violation then null;
  end;

  begin
    update public.orcamentos set negocio_id = negocio_a where id = orcamento_b;
    raise exception 'FALHOU: B ligou o orçamento dele a um negócio da loja A';
  exception when foreign_key_violation then null;
  end;

  update public.negocios set nota = 'invadido' where id = negocio_a;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHOU: B alterou um negócio da loja A'; end if;

  delete from public.contatos where id = contato_a;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHOU: B apagou um contato da loja A'; end if;

  update public.lojas set nome = 'invadida' where id = loja_a;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHOU: B renomeou a loja A'; end if;

  begin
    insert into public.contatos (loja_id, nome, telefone) values (loja_a, 'Intruso', '11900000002');
    raise exception 'FALHOU: B criou um contato dentro da loja A';
  exception when insufficient_privilege then null; -- bloqueado pelo RLS: correto
  end;

  begin
    insert into public.negocios (loja_id, contato_id, fase_id)
      select loja_b, contato_a, id from public.fases where loja_id = loja_b limit 1;
    raise exception 'FALHOU: B ligou um negócio dele a um cliente da loja A';
  exception when foreign_key_violation then null; -- bloqueado pela chave composta: correto
  end;

  -- ===== Visitante sem login =====
  perform set_config('request.jwt.claims', '', true);
  execute 'set local role anon';
  begin
    perform count(*) from public.negocios;
    raise exception 'FALHOU: visitante sem login leu negócios';
  exception when insufficient_privilege then null;
  end;

  -- ===== Limpeza: apaga as lojas e os usuários de teste =====
  execute 'reset role';
  delete from public.lojas where id in (loja_a, loja_b);
  delete from auth.users where id in (usuario_a, usuario_b);
end
$$;
