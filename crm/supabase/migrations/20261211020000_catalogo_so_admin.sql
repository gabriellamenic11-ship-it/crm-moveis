-- Catálogo: só o dono e o gerente cadastram, alteram e apagam produtos, categorias, tipos e catálogos de fornecedor.
-- Os vendedores continuam vendo tudo (lista, fotos e PDFs) para montar orçamentos.

drop policy if exists "membros usam os produtos" on public.produtos;
create policy "membros veem os produtos" on public.produtos for select to authenticated using (public.eh_membro(loja_id));
create policy "admin cadastra produtos" on public.produtos for insert to authenticated with check (public.eh_dono(loja_id));
create policy "admin altera produtos" on public.produtos for update to authenticated using (public.eh_dono(loja_id)) with check (public.eh_dono(loja_id));
create policy "admin apaga produtos" on public.produtos for delete to authenticated using (public.eh_dono(loja_id));

drop policy if exists "membros usam as categorias" on public.categorias;
create policy "membros veem as categorias" on public.categorias for select to authenticated using (public.eh_membro(loja_id));
create policy "admin cadastra categorias" on public.categorias for insert to authenticated with check (public.eh_dono(loja_id));
create policy "admin altera categorias" on public.categorias for update to authenticated using (public.eh_dono(loja_id)) with check (public.eh_dono(loja_id));
create policy "admin apaga categorias" on public.categorias for delete to authenticated using (public.eh_dono(loja_id));

drop policy if exists "membros usam os tipos" on public.tipos;
create policy "membros veem os tipos" on public.tipos for select to authenticated using (public.eh_membro(loja_id));
create policy "admin cadastra tipos" on public.tipos for insert to authenticated with check (public.eh_dono(loja_id));
create policy "admin altera tipos" on public.tipos for update to authenticated using (public.eh_dono(loja_id)) with check (public.eh_dono(loja_id));
create policy "admin apaga tipos" on public.tipos for delete to authenticated using (public.eh_dono(loja_id));

drop policy if exists "membros usam os catalogos de fornecedor" on public.catalogos_fornecedor;
create policy "membros veem os catalogos de fornecedor" on public.catalogos_fornecedor for select to authenticated using (public.eh_membro(loja_id));
create policy "admin envia catalogos de fornecedor" on public.catalogos_fornecedor for insert to authenticated with check (public.eh_dono(loja_id));
create policy "admin altera catalogos de fornecedor" on public.catalogos_fornecedor for update to authenticated using (public.eh_dono(loja_id)) with check (public.eh_dono(loja_id));
create policy "admin apaga catalogos de fornecedor" on public.catalogos_fornecedor for delete to authenticated using (public.eh_dono(loja_id));

-- Arquivos: fotos dos produtos (e a logo, que fica na mesma pasta) e PDFs dos catálogos.
drop policy if exists "loja envia fotos na propria pasta" on storage.objects;
drop policy if exists "loja apaga as proprias fotos" on storage.objects;
create policy "loja envia fotos na propria pasta" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos-produtos' and public.eh_dono(((storage.foldername(name))[1])::uuid));
create policy "loja apaga as proprias fotos" on storage.objects for delete to authenticated
  using (bucket_id = 'fotos-produtos' and public.eh_dono(((storage.foldername(name))[1])::uuid));

drop policy if exists "loja envia catalogos na propria pasta" on storage.objects;
drop policy if exists "loja apaga os proprios catalogos" on storage.objects;
create policy "loja envia catalogos na propria pasta" on storage.objects for insert to authenticated
  with check (bucket_id = 'catalogos' and public.eh_dono(((storage.foldername(name))[1])::uuid));
create policy "loja apaga os proprios catalogos" on storage.objects for delete to authenticated
  using (bucket_id = 'catalogos' and public.eh_dono(((storage.foldername(name))[1])::uuid));

-- Conferência: políticas do catálogo (esperado: 4 em cada tabela).
select tablename as tabela, count(*) as politicas from pg_policies
where schemaname = 'public' and tablename in ('produtos', 'categorias', 'tipos', 'catalogos_fornecedor')
group by tablename order by tablename;
