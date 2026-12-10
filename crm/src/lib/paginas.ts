// O Supabase entrega no máximo 1000 linhas por pedido. Busca em páginas até vir tudo
// (lojas com milhares de contatos importados do WhatsApp). A consulta precisa de uma ordem estável.
const PAGINA = 1000;

export async function todasAsPaginas<T>(
  buscar: (de: number, ate: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<{ data: T[] | null; error: { message: string } | null }> {
  const data: T[] = [];
  for (let de = 0; ; de += PAGINA) {
    const r = await buscar(de, de + PAGINA - 1);
    if (r.error || !r.data) return { data: null, error: r.error };
    data.push(...r.data);
    if (r.data.length < PAGINA) return { data, error: null };
  }
}
