-- Orçamento enviado em PDF: novo tipo de mensagem "orcamento_pdf", ao lado do orçamento em texto.
-- (O arquivo PDF vai como anexo para o cliente quando o WhatsApp estiver conectado, na etapa 5.)

-- Tira as regras antigas de tipo e de orçamento ligado (os nomes foram dados pelo banco).
do $$
declare r record;
begin
  for r in
    select conname from pg_constraint
    where conrelid = 'public.mensagens'::regclass and contype = 'c'
      and (pg_get_constraintdef(oid) like '%tipo%')
  loop
    execute format('alter table public.mensagens drop constraint %I', r.conname);
  end loop;
end $$;

alter table public.mensagens add constraint mensagens_tipo_check
  check (tipo in ('texto', 'orcamento', 'orcamento_pdf', 'catalogo'));
-- Só mensagem de orçamento aponta para um orçamento.
alter table public.mensagens add constraint mensagens_orcamento_check
  check (orcamento_id is null or tipo in ('orcamento', 'orcamento_pdf'));

-- Confere: deve mostrar as duas regras novas.
select conname as regra from pg_constraint
where conrelid = 'public.mensagens'::regclass and conname in ('mensagens_tipo_check', 'mensagens_orcamento_check');
