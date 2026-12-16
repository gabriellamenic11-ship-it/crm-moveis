-- Mensagem de boas-vindas: a loja escreve o texto e liga ou desliga. Ligada, vai sozinha pelo WhatsApp
-- para o lead novo, logo que ele manda a primeira mensagem (quem envia é a função whatsapp-webhook).
alter table public.lojas add column if not exists boas_vindas_ativa boolean not null default false;
alter table public.lojas add column if not exists boas_vindas text check (boas_vindas is null or length(boas_vindas) <= 1000);

-- Conferência: cada loja com a mensagem desligada.
select nome as loja, boas_vindas_ativa from public.lojas order by nome;
