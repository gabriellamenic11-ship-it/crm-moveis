-- Teste de isolamento entre lojas. Rodar no SQL Editor do Supabase.
-- Cria duas lojas de teste (A e B), tenta "invadir" a loja A estando logado na B e apaga tudo no final.
-- Resultado esperado: "Success. No rows returned". Qualquer falha aparece como erro começando com "FALHOU".
-- Se der erro, nada fica salvo (o bloco inteiro é desfeito).

do $$
declare
  usuario_a uuid := gen_random_uuid();
  usuario_b uuid := gen_random_uuid();
  usuario_c uuid := gen_random_uuid(); -- vendedor convidado para a loja A
  token_convite uuid;
  loja_a uuid;
  token_fila text;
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
    (usuario_b, 'teste-b@exemplo.invalid', 'authenticated', 'authenticated'),
    (usuario_c, 'teste-c@exemplo.invalid', 'authenticated', 'authenticated');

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
  if n <> 8 then raise exception 'FALHOU: a loja A deveria ter 8 tags (3 de andamento e 5 de origem), tem %', n; end if;
  -- Clique duplo em "Criar minha loja" não pode criar outra loja.
  if public.criar_loja('Loja Teste A de novo', 'Ana') <> loja_a then raise exception 'FALHOU: criou loja duplicada'; end if;

  -- Catálogo, empresa e orçamento da loja A
  insert into public.empresas (loja_id, razao_social, cnpj) values (loja_a, 'Loja A Ltda', '12345678000190');
  insert into public.produtos (loja_id, nome, sku, preco) values (loja_a, 'Mesa A', 'MESA-A', 1000) returning id into produto_a;
  insert into public.orcamentos (loja_id, negocio_id, cliente_nome, validade, criado_por) values (loja_a, negocio_a, 'Cliente A', current_date + 7, usuario_a)
    returning id into orcamento_a;
  insert into public.orcamento_itens (loja_id, orcamento_id, produto_id, descricao, quantidade, preco_unit)
    values (loja_a, orcamento_a, produto_a, 'Mesa A', 1, 1000);
  select numero into n from public.orcamentos where id = orcamento_a;
  if n <> 1000 then raise exception 'FALHOU: o primeiro orçamento da loja A deveria ser o nº 1000, foi %', n; end if;
  insert into public.catalogos_fornecedor (loja_id, fornecedor, titulo, arquivo, tamanho_bytes)
    values (loja_a, 'Fornecedor A', 'Catálogo A', loja_a::text || '/teste.pdf', 1000);
  insert into public.mensagens (loja_id, contato_id, texto, enviado_por) values (loja_a, contato_a, 'Olá, cliente A!', usuario_a);
  insert into public.lembretes (loja_id, contato_id, texto, quando) values (loja_a, contato_a, 'Ligar para o cliente A', now() + interval '1 day');

  -- Dono A: vendedores só veem os próprios leads e não editam o funil; o negócio A é da Ana; convida o vendedor C.
  update public.lojas set vendedor_ve_so_proprios = true, vendedor_edita_funil = false where id = loja_a;
  update public.negocios set vendedor_id = usuario_a where id = negocio_a;
  -- Leads que ninguém distribuiu: um sem negócio (veio do WhatsApp) e um no funil sem responsável.
  insert into public.contatos (loja_id, nome, telefone, criado_por) values (loja_a, 'Lead sem negócio', '11900000012', null);
  insert into public.contatos (loja_id, nome, telefone) values (loja_a, 'Lead sem responsável', '11900000013');
  insert into public.negocios (loja_id, contato_id, fase_id)
    select loja_a, id, fase_a from public.contatos where loja_id = loja_a and telefone = '11900000013';
  insert into public.convites (loja_id, email, papel) values (loja_a, 'teste-c@exemplo.invalid', 'vendedor') returning token into token_convite;

  -- ===== Logado como B: tenta ver e mexer na loja A =====
  perform set_config('request.jwt.claims', json_build_object('sub', usuario_b, 'role', 'authenticated', 'email', 'teste-b@exemplo.invalid')::text, true);
  loja_b := public.criar_loja('Loja Teste B', 'Bruno');

  -- Convites da loja A: B não vê e não consegue usar o convite que é para outro e-mail.
  select count(*) into n from public.convites;
  if n <> 0 then raise exception 'FALHOU: B enxerga convites da loja A'; end if;
  begin
    perform public.aceitar_convite(token_convite);
    raise exception 'FALHOU: B aceitou um convite feito para outro e-mail';
  exception when others then
    if sqlerrm like 'FALHOU%' then raise; end if; -- só aceita o erro esperado do convite
  end;
  begin
    perform public.alterar_papel(loja_a, usuario_a, 'vendedor');
    raise exception 'FALHOU: B mudou o papel de alguém da loja A';
  exception when others then
    if sqlerrm like 'FALHOU%' then raise; end if;
  end;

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
  update public.tags set cor = 'vermelho' where loja_id = loja_a;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHOU: B mudou a cor das tags da loja A'; end if;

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

  -- Lembretes: B não vê os da loja A nem cria lembrete para cliente da loja A.
  select count(*) into n from public.lembretes;
  if n <> 0 then raise exception 'FALHOU: B enxerga lembretes da loja A'; end if;
  begin
    insert into public.lembretes (loja_id, contato_id, texto, quando) values (loja_a, contato_a, 'intruso', now() + interval '1 day');
    raise exception 'FALHOU: B criou lembrete na loja A';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.lembretes (loja_id, contato_id, texto, quando) values (loja_b, contato_a, 'intruso', now() + interval '1 day');
    raise exception 'FALHOU: B criou lembrete dele para um cliente da loja A';
  exception when insufficient_privilege then null;
  end;

  begin
    insert into public.mensagens (loja_id, contato_id, texto, enviado_por) values (loja_a, contato_a, 'mensagem intrusa', usuario_b);
    raise exception 'FALHOU: B escreveu na conversa de um cliente da loja A';
  exception when insufficient_privilege then null;
  end;

  begin
    insert into public.mensagens (loja_id, contato_id, texto, enviado_por) values (loja_b, contato_a, 'mensagem intrusa', usuario_b);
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
  insert into public.orcamentos (loja_id, cliente_nome, validade, criado_por) values (loja_b, 'Cliente B', current_date + 7, usuario_b) returning id into orcamento_b;
  select numero into n from public.orcamentos where id = orcamento_b;
  if n <> 1000 then raise exception 'FALHOU: o primeiro orçamento da loja B deveria ser o nº 1000, foi %', n; end if;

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

  -- ===== Vendedor C aceita o convite da loja A e testa as permissões =====
  perform set_config('request.jwt.claims', json_build_object('sub', usuario_c, 'role', 'authenticated', 'email', 'teste-c@exemplo.invalid')::text, true);
  if public.aceitar_convite(token_convite) <> loja_a then raise exception 'FALHOU: o convite não levou C para a loja A'; end if;
  begin
    perform public.aceitar_convite(token_convite);
    raise exception 'FALHOU: o mesmo convite foi usado duas vezes';
  exception when others then
    if sqlerrm like 'FALHOU%' then raise; end if;
  end;

  select count(*) into n from public.negocios;
  if n <> 0 then raise exception 'FALHOU: com "ver só os próprios", o vendedor C viu o negócio da Ana'; end if;
  update public.negocios set nota = 'mexido' where id = negocio_a;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHOU: o vendedor C alterou o negócio da Ana'; end if;

  update public.fases set nome = 'mudada' where loja_id = loja_a;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHOU: o vendedor C mudou o funil sem permissão'; end if;
  begin
    insert into public.tags (loja_id, grupo, nome) values (loja_a, 'origem', 'Nova');
    raise exception 'FALHOU: o vendedor C criou tag sem permissão';
  exception when insufficient_privilege then null;
  end;
  update public.tags set cor = 'vermelho' where loja_id = loja_a;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHOU: o vendedor C mudou a cor das tags sem permissão'; end if;

  -- Catálogo: o vendedor vê os produtos e os catálogos, mas não cadastra, altera nem apaga.
  select count(*) into n from public.produtos where id = produto_a;
  if n <> 1 then raise exception 'FALHOU: o vendedor C não vê o catálogo da loja'; end if;
  select count(*) into n from public.catalogos_fornecedor where loja_id = loja_a;
  if n <> 1 then raise exception 'FALHOU: o vendedor C não vê os catálogos de fornecedor'; end if;
  begin
    insert into public.produtos (loja_id, nome, sku, preco) values (loja_a, 'Produto do C', 'C-1', 1);
    raise exception 'FALHOU: o vendedor C cadastrou produto no catálogo';
  exception when insufficient_privilege then null;
  end;
  update public.produtos set preco = 1 where id = produto_a;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHOU: o vendedor C mudou o preço de um produto'; end if;
  delete from public.catalogos_fornecedor where loja_id = loja_a;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHOU: o vendedor C apagou um catálogo de fornecedor'; end if;
  begin
    insert into public.categorias (loja_id, nome) values (loja_a, 'Categoria do C');
    raise exception 'FALHOU: o vendedor C criou categoria no catálogo';
  exception when insufficient_privilege then null;
  end;

  -- "Ver só os próprios leads": lead sem responsável ou sem negócio só aparece depois que o dono distribui.
  select count(*) into n from public.contatos where telefone in ('11900000012', '11900000013');
  if n <> 0 then raise exception 'FALHOU: o vendedor C viu % lead(s) que ninguém distribuiu para ele', n; end if;
  -- Mas o contato que o próprio vendedor cadastra continua visível para ele.
  insert into public.contatos (loja_id, nome, telefone) values (loja_a, 'Cliente do C', '11900000014');
  select count(*) into n from public.contatos where telefone = '11900000014';
  if n <> 1 then raise exception 'FALHOU: o vendedor C não viu o contato que ele mesmo cadastrou'; end if;

  -- "Ver só os próprios leads" também esconde o cliente, a conversa e o orçamento do negócio da Ana.
  select count(*) into n from public.contatos where id = contato_a;
  if n <> 0 then raise exception 'FALHOU: o vendedor C viu o cliente de um negócio da Ana'; end if;
  select count(*) into n from public.mensagens where contato_id = contato_a;
  if n <> 0 then raise exception 'FALHOU: o vendedor C leu a conversa de um cliente da Ana'; end if;
  select count(*) into n from public.orcamentos where id = orcamento_a;
  if n <> 0 then raise exception 'FALHOU: o vendedor C viu o orçamento da Ana'; end if;
  select count(*) into n from public.orcamento_itens where orcamento_id = orcamento_a;
  if n <> 0 then raise exception 'FALHOU: o vendedor C viu os itens do orçamento da Ana'; end if;
  begin
    insert into public.orcamento_itens (loja_id, orcamento_id, descricao, quantidade, preco_unit)
      values (loja_a, orcamento_a, 'Item intruso', 1, 100);
    raise exception 'FALHOU: o vendedor C colocou item no orçamento da Ana';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.orcamentos (loja_id, negocio_id, cliente_nome, validade, criado_por)
      values (loja_a, negocio_a, 'Cliente A', current_date + 7, usuario_c);
    raise exception 'FALHOU: o vendedor C criou orçamento num negócio da Ana';
  exception when insufficient_privilege then null;
  end;

  -- Limite de desconto (10%): vale para desconto no item, desconto geral somado e preço baixado.
  insert into public.orcamentos (loja_id, cliente_nome, validade, criado_por)
    values (loja_a, 'Cliente do C', current_date + 7, usuario_c) returning id into orcamento_b;
  insert into public.orcamento_itens (loja_id, orcamento_id, produto_id, descricao, quantidade, preco_unit, desconto_pct)
    values (loja_a, orcamento_b, produto_a, 'Mesa A', 1, 1000, 10); -- exatamente 10%: permitido
  begin
    insert into public.orcamento_itens (loja_id, orcamento_id, descricao, quantidade, preco_unit, desconto_pct)
      values (loja_a, orcamento_b, 'Item com desconto alto', 1, 100, 50);
    raise exception 'FALHOU: o vendedor C deu 50%% de desconto no item (limite é 10%%)';
  exception when others then
    if sqlerrm not like 'DESCONTO_ACIMA_DO_LIMITE%' then raise; end if;
  end;
  begin
    insert into public.orcamento_itens (loja_id, orcamento_id, produto_id, descricao, quantidade, preco_unit)
      values (loja_a, orcamento_b, produto_a, 'Mesa A', 1, 500);
    raise exception 'FALHOU: o vendedor C vendeu a mesa de 1.000 por 500 baixando o preço (limite é 10%%)';
  exception when others then
    if sqlerrm not like 'DESCONTO_ACIMA_DO_LIMITE%' then raise; end if;
  end;
  begin
    update public.orcamentos set desconto_geral_pct = 5 where id = orcamento_b; -- 10% no item + 5% geral = 14,5%
    raise exception 'FALHOU: o vendedor C somou desconto geral ao do item passando de 10%%';
  exception when others then
    if sqlerrm not like 'DESCONTO_ACIMA_DO_LIMITE%' then raise; end if;
  end;

  -- Conversas: não dá para forjar mensagem do cliente, nem mudar ou apagar mensagens já enviadas.
  begin
    insert into public.mensagens (loja_id, contato_id, texto, direcao, enviado_por)
      values (loja_a, contato_a, 'falsa', 'entrada', usuario_c);
    raise exception 'FALHOU: o vendedor C registrou uma mensagem falsa como se fosse do cliente';
  exception when insufficient_privilege then null;
  end;

  begin
    perform public.remover_membro(loja_a, usuario_a);
    raise exception 'FALHOU: o vendedor C removeu o dono da equipe';
  exception when others then
    if sqlerrm like 'FALHOU%' then raise; end if;
  end;

  -- Dono A não pode deixar a loja sem dono
  perform set_config('request.jwt.claims', json_build_object('sub', usuario_a, 'role', 'authenticated')::text, true);
  begin
    perform public.alterar_papel(loja_a, usuario_a, 'vendedor');
    raise exception 'FALHOU: a loja ficou sem dono';
  exception when others then
    if sqlerrm not like 'ULTIMO_DONO%' then raise; end if;
  end;
  select count(*) into n from public.negocios;
  if n <> 2 then raise exception 'FALHOU: o dono deveria ver os 2 negócios da loja (viu %)', n; end if;

  -- Nem o dono reescreve o histórico da conversa nem forja a data em que o negócio mudou de fase.
  begin
    update public.mensagens set texto = 'reescrita' where contato_id = contato_a;
    raise exception 'FALHOU: a mensagem enviada foi reescrita';
  exception when insufficient_privilege then null;
  end;
  update public.negocios set fase_desde = '2000-01-01' where id = negocio_a;
  select count(*) into n from public.negocios where id = negocio_a and fase_desde < '2001-01-01';
  if n <> 0 then raise exception 'FALHOU: a data da fase foi forjada'; end if;

  -- WhatsApp: ninguém pelo navegador cadastra número nem grava mensagem "como se fosse a Meta".
  begin
    insert into public.whatsapp_numeros (loja_id, phone_number_id, waba_id, telefone) values (loja_a, '123456', '123456', '5511900000000');
    raise exception 'FALHOU: o dono cadastrou um número de WhatsApp pelo navegador';
  exception when insufficient_privilege then null;
  end;
  begin
    perform count(*) from public.whatsapp_tokens;
    raise exception 'FALHOU: o dono leu o token do WhatsApp pelo navegador';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.whatsapp_tokens (loja_id, token) values (loja_a, 'token-falso-com-mais-de-vinte-letras');
    raise exception 'FALHOU: o dono gravou um token do WhatsApp pelo navegador';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.receber_mensagem_whatsapp('123456', '5511900000000', 'X', 'wamid.intruso', 'oi', now(), false);
    raise exception 'FALHOU: o navegador gravou uma mensagem como se fosse a Meta';
  exception when insufficient_privilege then null;
  end;

  -- ===== Visitante sem login =====
  perform set_config('request.jwt.claims', '', true);
  execute 'set local role anon';
  begin
    perform count(*) from public.negocios;
    raise exception 'FALHOU: visitante sem login leu negócios';
  exception when insufficient_privilege then null;
  end;

  -- ===== WhatsApp: a função do servidor grava cada mensagem na loja certa =====
  execute 'reset role';
  insert into public.whatsapp_numeros (loja_id, phone_number_id, waba_id, telefone) values (loja_a, '999000111', '999000222', '5511900000000');
  if public.receber_mensagem_whatsapp('999000111', '5521987654321', 'Cliente Zap', 'wamid.teste.1', 'Oi, tem sofá?', now(), true) is null then
    raise exception 'FALHOU: a mensagem do WhatsApp não foi gravada';
  end if;
  if public.receber_mensagem_whatsapp('999000111', '5521987654321', 'Cliente Zap', 'wamid.teste.1', 'Oi, tem sofá?', now(), true) is not null then
    raise exception 'FALHOU: o mesmo aviso da Meta foi gravado duas vezes';
  end if;
  select count(*) into n from public.contatos c join public.negocios g on g.contato_id = c.id
  where c.loja_id = loja_a and c.telefone = '21987654321' and c.origem = 'Meta' and cardinality(g.tags) = 0
    and g.fase_id = (select f.id from public.fases f where f.loja_id = loja_a and f.tipo = 'aberta' order by f.ordem limit 1);
  if n <> 1 then raise exception 'FALHOU: o lead do WhatsApp não entrou na primeira etapa do funil, sem tag (%)', n; end if;
  perform public.receber_mensagem_whatsapp('999000111', '552187654321', 'Cliente Zap', 'wamid.teste.2', 'Sou eu de novo', now(), false);
  select count(*) into n from public.contatos where loja_id = loja_a and telefone like '%87654321';
  if n <> 1 then raise exception 'FALHOU: o mesmo celular sem o 9 virou outro contato (%)', n; end if;
  if public.receber_mensagem_whatsapp('000000000', '5521987654321', 'X', 'wamid.teste.3', 'x', now(), false) is not null then
    raise exception 'FALHOU: gravou mensagem de um número que não é de loja nenhuma';
  end if;
  insert into public.push_inscricoes (loja_id, usuario_id, endpoint, p256dh, auth)
  values (loja_a, usuario_a, 'https://push.exemplo.invalid/a', 'chave-publica-de-teste-12345', 'auth-de-teste');
  perform set_config('teste.contato_zap', (select id::text from public.contatos where loja_id = loja_a and telefone = '21987654321'), true);
  -- A loja B não enxerga o número nem as mensagens de WhatsApp da loja A.
  perform set_config('request.jwt.claims', json_build_object('sub', usuario_b, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.whatsapp_numeros where loja_id = loja_a;
  if n <> 0 then raise exception 'FALHOU: B enxerga o WhatsApp da loja A'; end if;
  select count(*) into n from public.mensagens where wamid like 'wamid.teste%';
  if n <> 0 then raise exception 'FALHOU: B enxerga mensagens de WhatsApp da loja A'; end if;
  select count(*) into n from public.buscar_nas_conversas(loja_a, 'sofá');
  if n <> 0 then raise exception 'FALHOU: B achou conversas da loja A pela busca por palavra'; end if;
  -- B não consegue marcar como lida a conversa de um cliente da loja A.
  perform public.marcar_conversa_lida(current_setting('teste.contato_zap')::uuid);
  select count(*) into n from public.push_inscricoes where loja_id = loja_a;
  if n <> 0 then raise exception 'FALHOU: B enxerga os aparelhos (avisos) da loja A'; end if;
  begin
    insert into public.push_inscricoes (loja_id, usuario_id, endpoint, p256dh, auth)
    values (loja_a, usuario_b, 'https://push.exemplo.invalid/intruso', 'chave-publica-de-teste-12345', 'auth-de-teste');
    raise exception 'FALHOU: B cadastrou aparelho na loja A';
  exception when insufficient_privilege or foreign_key_violation or check_violation then null;
  end;

  execute 'reset role';
  select count(*) into n from public.mensagens where contato_id = current_setting('teste.contato_zap')::uuid and direcao = 'entrada' and lida_em is null;
  if n = 0 then raise exception 'FALHOU: B marcou como lida a conversa da loja A'; end if;

  -- ===== Distribuição automática: cada lead novo vai para o próximo vendedor e, depois do último, volta ao primeiro =====
  execute 'reset role';
  insert into public.membros (loja_id, usuario_id, nome, papel, criado_em) values
    (loja_b, usuario_a, 'Vendedora 1', 'vendedor', now() - interval '2 days'),
    (loja_b, usuario_c, 'Vendedor 2', 'vendedor', now() - interval '1 day');
  insert into public.whatsapp_numeros (loja_id, phone_number_id, waba_id, telefone) values (loja_b, '999000333', '999000444', '5511900000001');
  update public.lojas set distribuicao = 'automatica' where id = loja_b;
  perform public.receber_mensagem_whatsapp('999000333', '5531900000001', 'Lead 1', 'wamid.fila.1', 'Oi', now(), false);
  perform public.receber_mensagem_whatsapp('999000333', '5531900000002', 'Lead 2', 'wamid.fila.2', 'Oi', now(), false);
  perform public.receber_mensagem_whatsapp('999000333', '5531900000003', 'Lead 3', 'wamid.fila.3', 'Oi', now(), false);
  select string_agg(coalesce(g.vendedor_id::text, '-'), ',' order by c.telefone) into token_fila
  from public.contatos c join public.negocios g on g.contato_id = c.id where c.loja_id = loja_b and c.telefone like '319000000%';
  if token_fila is distinct from concat_ws(',', usuario_a, usuario_c, usuario_a) then
    raise exception 'FALHOU: a distribuição automática não seguiu a fila 1, 2, 1 (%)', token_fila;
  end if;

  -- ===== Folgas: só dono/gerente da loja marca; quem está de folga é pulado na fila =====
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', usuario_b, 'role', 'authenticated')::text, true);
  begin
    insert into public.folgas (loja_id, usuario_id, dia_semana) values (loja_a, usuario_a, 0);
    raise exception 'FALHOU: B marcou folga na loja A';
  exception when insufficient_privilege then null;
  end;
  insert into public.folgas (loja_id, usuario_id, dia) values (loja_b, usuario_c, (now() at time zone 'America/Sao_Paulo')::date);
  -- Vendedor vê a folga, mas não marca nem tira.
  perform set_config('request.jwt.claims', json_build_object('sub', usuario_c, 'role', 'authenticated')::text, true);
  begin
    insert into public.folgas (loja_id, usuario_id, dia_semana) values (loja_b, usuario_c, 0);
    raise exception 'FALHOU: um vendedor marcou folga';
  exception when insufficient_privilege then null;
  end;
  delete from public.folgas where loja_id = loja_b;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHOU: um vendedor tirou uma folga'; end if;
  execute 'reset role';
  -- A vez era do Vendedor 2 (de folga hoje): o lead vai para a Vendedora 1. Com os dois de folga, chega sem responsável.
  perform public.receber_mensagem_whatsapp('999000333', '5531900000004', 'Lead 4', 'wamid.fila.4', 'Oi', now(), false);
  insert into public.folgas (loja_id, usuario_id, dia_semana) values (loja_b, usuario_a, extract(dow from now() at time zone 'America/Sao_Paulo'));
  perform public.receber_mensagem_whatsapp('999000333', '5531900000005', 'Lead 5', 'wamid.fila.5', 'Oi', now(), false);
  select string_agg(coalesce(g.vendedor_id::text, '-'), ',' order by c.telefone) into token_fila
  from public.contatos c join public.negocios g on g.contato_id = c.id where c.loja_id = loja_b and c.telefone in ('31900000004', '31900000005');
  if token_fila is distinct from concat_ws(',', usuario_a, '-') then
    raise exception 'FALHOU: a fila não pulou quem está de folga (%)', token_fila;
  end if;

  -- ===== Limpeza: apaga as lojas e os usuários de teste =====
  execute 'reset role';
  delete from public.lojas where id in (loja_a, loja_b);
  delete from auth.users where id in (usuario_a, usuario_b, usuario_c);
end
$$;
