-- Comparação Mês a Mês: o front baixava vendas_por_usuario e contas_a_pagar inteiras
-- (~176 mil linhas em ~180 requisições, duas vezes por abertura). Estas funções devolvem
-- só o que o componente usa, numa resposta JSON cada uma (sem o limite de 1000 linhas).
-- security invoker: respeitam o RLS de quem chama.

-- Vendas somadas por dia e loja. O componente só lê data, business_unit, amount e custo,
-- e só soma; não há valores negativos nem nulos em amount/custo, então somar antes dá
-- o mesmo resultado (inclusive o Math.abs por linha do custo).
create or replace function public.financeiro_vendas_dia_loja()
returns json
language sql
stable
security invoker
set search_path = public
as $$
  select coalesce(json_agg(t order by t.data desc, t.business_unit), '[]'::json)
  from (
    select v.data, v.business_unit, sum(v.amount) as amount, sum(v.custo) as custo
    from public.vendas_por_usuario v
    group by v.data, v.business_unit
  ) t;
$$;

-- Contas a pagar candidatas a "Empréstimos": o componente só usa linhas realizadas com
-- payment_date e com credor/conta contendo empréstimo/emprestimo/emprest/financiamento.
-- Aqui vai um superconjunto com ilike ('_' cobre o "é"); o filtro exato continua no front.
-- Conferido em 15/12/2026: 4.236 linhas, igual à contagem com o filtro exato do front.
-- Mesma regra de importação de antes: sem import_id ou de importação não apagada.
create or replace function public.financeiro_cap_emprestimos_candidatos()
returns json
language sql
stable
security invoker
set search_path = public
as $$
  select coalesce(json_agg(t order by t.payment_date desc, t.id desc), '[]'::json)
  from (
    select c.id, c.business_unit, c.payment_date, c.amount,
           c.status, c.chart_of_accounts, c.creditor
    from public.contas_a_pagar c
    left join public.importacoes i on i.id = c.import_id
    where lower(c.status) = 'realizado'
      and c.payment_date is not null
      and (c.import_id is null or i.is_deleted = false)
      and (c.creditor ilike '%emprest%'
           or c.creditor ilike '%empr_stimo%'
           or c.chart_of_accounts ilike '%emprest%'
           or c.chart_of_accounts ilike '%empr_stimo%'
           or c.chart_of_accounts ilike '%financiamento%')
  ) t;
$$;

grant execute on function public.financeiro_vendas_dia_loja() to anon, authenticated;
grant execute on function public.financeiro_cap_emprestimos_candidatos() to anon, authenticated;
