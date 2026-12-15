/**
 * Busca todas as páginas de uma consulta do PostgREST (limite de 1000 linhas por resposta).
 * Quem chama deve ordenar por uma coluna única no final (ex.: id), senão o OFFSET pode
 * repetir ou pular linhas que empatam na ordenação.
 */
export async function fetchAllPages<T>(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  buildPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: any }>,
  pageSize = 1000
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await buildPage(from, from + pageSize - 1);
    if (error) throw error;
    const batch = data || [];
    for (const row of batch) rows.push(row);
    if (batch.length < pageSize) break;
  }
  return rows;
}
