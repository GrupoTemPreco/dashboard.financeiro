-- Aplicada em 15/12/2026.
-- Índices duplicados (mesma coluna de outro índice)
drop index if exists public.idx_accounts_payable_payment_date;      -- = idx_contas_a_pagar_payment_date
drop index if exists public.idx_initial_balances_date;              -- = idx_saldos_iniciais_balance_date
drop index if exists public.idx_companies_code;                     -- = companies_company_code_key (unique)
drop index if exists public.idx_orcamento_desp_op_account_period;   -- = orcamento_despesas_operacionais_account_key_period_key (unique)
drop index if exists public.idx_vendas_por_usuario_business_unit;   -- coberto por idx_vendas_por_usuario_business_unit_data

-- Índices sem uso (status tem 2 valores e pesa em cada carga do ETL)
drop index if exists public.idx_accounts_payable_status;
drop index if exists public.idx_companies_group;
drop index if exists public.idx_companies_user_id;
drop index if exists public.idx_receitas_manuais_business_unit;
drop index if exists public.idx_receitas_manuais_import_business_unit_data;

-- empresas.user_id: apagar um usuário do Auth apagava as empresas em cascata. Hoje todas têm user_id nulo.
alter table public.empresas drop constraint if exists companies_user_id_fkey;
alter table public.empresas add constraint companies_user_id_fkey
  foreign key (user_id) references auth.users(id) on delete set null;
