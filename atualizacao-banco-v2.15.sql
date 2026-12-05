-- Gastos da Casa · versão 2.15 — contas fixas que lançam sozinhas
-- Rode uma vez no SQL Editor do Supabase (depois do atualizacao-banco-v2.14.sql).
--
-- automatico        : a conta cria o lançamento sozinha no dia do vencimento
--                     (débito automático, boleto agendado ou cobrança no cartão).
-- automatico_desde  : data a partir da qual lança sozinha. Fica com o dia em que o
--                     automático foi ligado, para não lançar dias que já passaram, e
--                     avança um dia quando um lançamento automático é desfeito.
--
-- O lançamento é criado pelo app de quem abrir primeiro no dia (ou depois). O índice
-- único gastos_conta_fixa_mes_unico (v2.14) impede lançar a mesma conta duas vezes no mês.

alter table public.contas_fixas
  add column if not exists automatico boolean not null default false;

alter table public.contas_fixas
  add column if not exists automatico_desde date;

-- Faz a API do Supabase enxergar as colunas novas na hora.
notify pgrst, 'reload schema';

-- Conferência: deve listar as duas colunas.
select column_name, data_type, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name = 'contas_fixas'
  and column_name in ('automatico', 'automatico_desde');
