import { supabaseNavegador } from "@/lib/supabase/navegador";

// Fotos e áudios das conversas ficam guardados neste navegador depois da primeira vez.
// Sem isso, cada vez que alguém abria a conversa o arquivo era baixado de novo do Supabase
// (o link temporário muda a cada vez, então o navegador não aproveitava o que já tinha) e o plano estourava.
const CAIXA = "lumi-arquivos";
const abertos = new Map<string, Promise<string | null>>();

export function arquivoLocal(pasta: string, caminho: string): Promise<string | null> {
  const chave = `${pasta}/${caminho}`;
  const pronto = abertos.get(chave);
  if (pronto) return pronto;
  const promessa = (async () => {
    const endereco = `/__arquivos/${encodeURI(chave)}`; // só um nome para a caixa do navegador; não é baixado de lugar nenhum
    const caixa = "caches" in window ? await caches.open(CAIXA).catch(() => null) : null;
    const guardado = await caixa?.match(endereco);
    if (guardado) return URL.createObjectURL(await guardado.blob());
    const { data } = await supabaseNavegador().storage.from(pasta).createSignedUrl(caminho, 600);
    if (!data) return null;
    const resposta = await fetch(data.signedUrl).catch(() => null);
    if (!resposta?.ok) return null;
    const blob = await resposta.blob();
    await caixa?.put(endereco, new Response(blob, { headers: { "Content-Type": blob.type } })).catch(() => {});
    return URL.createObjectURL(blob);
  })();
  abertos.set(chave, promessa);
  promessa.then((url) => { if (!url) abertos.delete(chave); });
  return promessa;
}

// Ao sair da conta, apaga os arquivos guardados neste navegador (computador compartilhado).
export const apagarArquivosLocais = () => ("caches" in window ? caches.delete(CAIXA).catch(() => false) : Promise.resolve(false));
