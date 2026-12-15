import { supabase } from './supabase';

/**
 * Filtro de importações para contas_a_pagar.
 *
 * Regra (igual à anterior): entram as linhas sem import_id (carga do ETL) e as linhas
 * cuja importação não foi apagada (is_deleted = false).
 *
 * Antes o front baixava a tabela importacoes inteira (o PostgREST devolve no máximo 1000
 * das ~10 mil linhas) e mandava até 1000 ids ativos dentro de cada requisição. Agora busca
 * só as importações apagadas (hoje 1) e exclui essas. Como import_id tem FK para
 * importacoes, "não apagada" = "não está na lista de apagadas".
 */
export interface ImportFilter {
  deletedImportIds: number[];
}

export async function loadImportFilter(): Promise<ImportFilter> {
  const { data, error } = await supabase
    .from('importacoes')
    .select('id')
    .eq('is_deleted', true);
  if (error) throw error;
  return { deletedImportIds: (data || []).map((r: { id: number }) => r.id) };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function applyContasAPagarImportFilter<Q extends { or: (filters: string) => any }>(
  query: Q,
  filter: ImportFilter
): Q {
  if (filter.deletedImportIds.length === 0) return query;
  return query.or(`import_id.is.null,import_id.not.in.(${filter.deletedImportIds.join(',')})`);
}
