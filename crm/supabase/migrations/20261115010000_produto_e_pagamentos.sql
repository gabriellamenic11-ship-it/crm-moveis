-- Catálogo: SKU opcional (nem toda loja usa), acabamento, cor e fornecedor do produto.
-- O fornecedor é só para a equipe: não aparece no PDF nem no texto enviado ao cliente.
alter table public.produtos alter column sku drop not null;
alter table public.produtos drop constraint if exists produtos_sku_check;
alter table public.produtos add constraint produtos_sku_check check (sku is null or length(trim(sku)) between 1 and 40);
alter table public.produtos
  add column if not exists acabamento text check (acabamento is null or length(acabamento) <= 80),
  add column if not exists cor text check (cor is null or length(cor) <= 60),
  add column if not exists fornecedor text check (fornecedor is null or length(fornecedor) <= 80);

-- Orçamento: várias formas de pagamento para o cliente escolher (ex.: Pix, cartão parcelado e boleto).
alter table public.orcamentos add column if not exists formas_pagamento text[] not null default '{pix}'
  check (cardinality(formas_pagamento) between 1 and 4 and formas_pagamento <@ array['pix', 'cartao', 'boleto', 'dinheiro']);
update public.orcamentos set formas_pagamento = array[forma_pagamento] where formas_pagamento = '{pix}' and forma_pagamento <> 'pix';

-- Catálogos de fornecedores: além de PDF, aceita imagens e documentos do Office (continua até 50 MB por arquivo).
update storage.buckets
set allowed_mime_types = array[
  'application/pdf', 'image/jpeg', 'image/png', 'image/webp',
  'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
]
where id = 'catalogos';

-- Confere: deve mostrar 5 linhas (as 4 colunas novas e os 10 tipos de arquivo dos catálogos).
select table_name as onde, column_name as o_que from information_schema.columns
where table_schema = 'public' and ((table_name = 'produtos' and column_name in ('acabamento', 'cor', 'fornecedor')) or (table_name = 'orcamentos' and column_name = 'formas_pagamento'))
union all
select 'catalogos', cardinality(allowed_mime_types) || ' tipos de arquivo' from storage.buckets where id = 'catalogos'
order by 1, 2;
