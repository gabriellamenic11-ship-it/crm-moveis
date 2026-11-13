-- Foto do produto no Catálogo.

-- Caminho da foto no Storage: <loja_id>/<arquivo>. Sempre na pasta da própria loja.
-- (Pode ser rodado de novo sem erro: usa "if not exists" / "drop ... if exists".)
alter table public.produtos add column if not exists foto text check (foto is null or foto like loja_id::text || '/%');

-- Pasta de fotos (até 5 MB, só imagem). É pública para LEITURA: as fotos aparecem no CRM e,
-- no futuro, em mensagens ao cliente. Os nomes dos arquivos são aleatórios, então não dá para adivinhar.
-- Enviar, trocar e apagar continua restrito a quem é da loja.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos-produtos', 'fotos-produtos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "loja envia fotos na propria pasta" on storage.objects;
drop policy if exists "loja apaga as proprias fotos" on storage.objects;
create policy "loja envia fotos na propria pasta" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'fotos-produtos' and public.eh_membro(((storage.foldername(name))[1])::uuid));
create policy "loja apaga as proprias fotos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'fotos-produtos' and public.eh_membro(((storage.foldername(name))[1])::uuid));

-- Confere: deve mostrar a pasta fotos-produtos como pública.
select id as pasta, public as publica, file_size_limit as limite_bytes from storage.buckets where id in ('catalogos', 'fotos-produtos');
