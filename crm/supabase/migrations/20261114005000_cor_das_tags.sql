-- Cor de cada tag, escolhida pela loja (organiza o funil e as conversas).
alter table public.tags add column if not exists cor text not null default 'azul'
  check (cor in ('azul', 'verde', 'laranja', 'vermelho', 'roxo', 'rosa', 'amarelo', 'cinza'));

-- As tags padrão ficam com as cores que já usavam no quadro de Negócios.
update public.tags set cor = 'cinza' where grupo = 'andamento' and nome = 'Primeiro contato';
update public.tags set cor = 'verde' where grupo = 'andamento' and nome = 'Agendado';
update public.tags set cor = 'laranja' where grupo = 'andamento' and nome = 'Follow-up';

-- Trocar a cor: só quem pode editar o funil, e só a coluna cor.
grant update (cor) on public.tags to authenticated;
drop policy if exists "quem pode muda a cor das tags" on public.tags;
create policy "quem pode muda a cor das tags" on public.tags for update to authenticated
  using (public.pode_editar_funil(loja_id)) with check (public.pode_editar_funil(loja_id));

-- Confere: quantas tags de cada cor.
select cor, count(*) from public.tags group by cor order by cor;
