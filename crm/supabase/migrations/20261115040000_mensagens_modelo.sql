-- Etapa 5 (parte 4): mensagens modelo (aprovadas pela Meta), usadas quando a janela de 24 h está fechada.
-- Os modelos ficam na própria Meta (conta do WhatsApp da loja); aqui só guardamos qual modelo cada mensagem usou.

alter table public.mensagens drop constraint if exists mensagens_tipo_check;
alter table public.mensagens add constraint mensagens_tipo_check
  check (tipo in ('texto', 'orcamento', 'orcamento_pdf', 'catalogo', 'arquivo', 'modelo'));

-- Ex.: {"nome": "retomar_orcamento", "idioma": "pt_BR", "parametros": {"nome": "Marcos", "orcamento": "#1004"}}
alter table public.mensagens add column if not exists modelo jsonb
  check (modelo is null or (jsonb_typeof(modelo) = 'object' and length(modelo::text) <= 2000));
alter table public.mensagens drop constraint if exists mensagens_modelo_check;
alter table public.mensagens add constraint mensagens_modelo_check check ((tipo = 'modelo') = (modelo is not null));

-- Confere: deve mostrar a coluna modelo.
select column_name as coluna_nova from information_schema.columns
where table_schema = 'public' and table_name = 'mensagens' and column_name = 'modelo';
