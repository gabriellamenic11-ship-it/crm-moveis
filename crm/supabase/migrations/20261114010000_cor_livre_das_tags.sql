-- Cor da tag: além das cores prontas, qualquer cor pelo código (ex.: #8e44ad).
alter table public.tags drop constraint if exists tags_cor_check;
alter table public.tags add constraint tags_cor_check
  check (cor in ('azul', 'verde', 'laranja', 'vermelho', 'roxo', 'rosa', 'amarelo', 'cinza') or cor ~ '^#[0-9a-f]{6}$');

-- Confere: deve mostrar a regra nova.
select conname as regra from pg_constraint where conrelid = 'public.tags'::regclass and conname = 'tags_cor_check';
