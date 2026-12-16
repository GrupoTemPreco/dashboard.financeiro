-- Fecha o acesso às tabelas do financeiro: só usuário logado no Hub com a permissão
-- analytics/contas_a_pagar (ou admin aprovado) lê e grava. anon perde o acesso.
-- O ETL usa service_role, que ignora RLS: não é afetado.
-- A função shell.tem_permissao foi criada pelo projeto do Hub (security definer, execute só para authenticated).
-- Para desfazer: recriar as policies antigas "using (true)" (estão no fim deste arquivo, comentadas).

begin;

do $$
declare
  t text;
  p record;
begin
  foreach t in array array[
    'contas_a_pagar', 'vendas_por_usuario', 'importacoes', 'empresas',
    'saldos_iniciais', 'receitas_manuais', 'orcamento_despesas_operacionais'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    for p in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
      execute format('drop policy %I on public.%I', p.policyname, t);
    end loop;
    execute format(
      'create policy financeiro_acesso_hub on public.%I for all to authenticated '
      || 'using (shell.tem_permissao(''analytics'', ''contas_a_pagar'')) '
      || 'with check (shell.tem_permissao(''analytics'', ''contas_a_pagar''))',
      t
    );
  end loop;
end $$;

-- Funções de leitura do financeiro: só para usuário logado (elas já seguem o RLS de quem chama).
revoke execute on function public.financeiro_vendas_dia_loja() from anon, public;
revoke execute on function public.financeiro_cap_emprestimos_candidatos() from anon, public;

commit;

-- Policies antigas (para desfazer):
-- contas_a_pagar, empresas, orcamento_despesas_operacionais, receitas_manuais, saldos_iniciais:
--   create policy "Allow all access to ..." on public.<tabela> for all to anon, authenticated using (true) with check (true);
-- importacoes: create policy "Allow all access to imports" on public.importacoes for all to public using (true) with check (true);
-- vendas_por_usuario: select/insert para anon,authenticated using/with check (true); select/insert/update/delete para authenticated (true).
