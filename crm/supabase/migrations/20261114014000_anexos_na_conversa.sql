-- Arquivos na conversa (imagem, vídeo, PDF, documentos).
-- Vão para o cliente pelo WhatsApp quando a conexão for ligada (etapa 5); até lá ficam "aguardando WhatsApp".

-- Pasta PRIVADA "anexos": <loja_id>/<contato_id>/<arquivo>. Até 16 MB por arquivo (limite de vídeo do WhatsApp).
insert into storage.buckets (id, name, public, file_size_limit)
values ('anexos', 'anexos', false, 16777216)
on conflict (id) do nothing;

-- Só quem pode ver a conversa do cliente envia e abre os arquivos dela.
drop policy if exists "equipe envia anexos das conversas que ve" on storage.objects;
drop policy if exists "equipe abre anexos das conversas que ve" on storage.objects;
create policy "equipe envia anexos das conversas que ve" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'anexos' and public.ve_contato(((storage.foldername(name))[1])::uuid, ((storage.foldername(name))[2])::uuid));
create policy "equipe abre anexos das conversas que ve" on storage.objects
  for select to authenticated
  using (bucket_id = 'anexos' and public.ve_contato(((storage.foldername(name))[1])::uuid, ((storage.foldername(name))[2])::uuid));

-- Mensagem do tipo "arquivo": caminho, nome original e tipo do arquivo.
alter table public.mensagens
  add column if not exists anexo text,
  add column if not exists anexo_nome text check (anexo_nome is null or length(anexo_nome) <= 200),
  add column if not exists anexo_tipo text check (anexo_tipo is null or length(anexo_tipo) <= 100);
alter table public.mensagens drop constraint if exists mensagens_anexo_pasta;
alter table public.mensagens add constraint mensagens_anexo_pasta
  check (anexo is null or anexo like loja_id::text || '/' || contato_id::text || '/%');

alter table public.mensagens drop constraint if exists mensagens_tipo_check;
alter table public.mensagens add constraint mensagens_tipo_check
  check (tipo in ('texto', 'orcamento', 'orcamento_pdf', 'catalogo', 'arquivo'));
alter table public.mensagens drop constraint if exists mensagens_arquivo_check;
alter table public.mensagens add constraint mensagens_arquivo_check check ((tipo = 'arquivo') = (anexo is not null));

-- Confere: deve mostrar a pasta anexos como privada.
select id as pasta, public as publica, file_size_limit as limite_bytes from storage.buckets where id = 'anexos';
