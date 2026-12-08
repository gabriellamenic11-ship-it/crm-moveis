-- Lead que veio de anúncio "clique para o WhatsApp" (Facebook/Instagram): a Meta manda, junto com a primeira mensagem,
-- os dados do anúncio. O servidor guarda aqui: { titulo, texto, link, tipo ("ad"/"post"), midia ("image"/"video"), imagem }.
-- "imagem" é o caminho da foto (ou capa do vídeo) na pasta privada "anexos", porque o link da Meta expira.
-- Quem vê a mensagem (RLS de mensagens) vê o anúncio; só o servidor (webhook) preenche.
alter table public.mensagens add column if not exists anuncio jsonb
  check (anuncio is null or (jsonb_typeof(anuncio) = 'object' and octet_length(anuncio::text) <= 8000));

-- Confere: deve mostrar a coluna anuncio.
select column_name as coluna_nova from information_schema.columns
where table_schema = 'public' and table_name = 'mensagens' and column_name = 'anuncio';
