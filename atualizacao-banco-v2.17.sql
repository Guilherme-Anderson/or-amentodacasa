-- Gastos da Casa · versão 2.17 — divisões do orçamento ajustáveis
-- Rode uma vez no SQL Editor do Supabase.
--
-- percentuais: porcentagem da renda de cada categoria, por exemplo
--   {"Dizimo": 10, "Custo Fixo": 40, "Conforto": 10, "Prazer": 5,
--    "Metas": 10, "Conhecimento": 5, "Liberdade Financeira": 20}
-- Vazio (null) = o app usa essa divisão padrão. O app só salva quando a soma dá 100%.
-- Fica na mesma linha única da renda mensal, compartilhada pelo casal; as políticas de
-- leitura e atualização da v2.6 já cobrem a coluna nova.

alter table public.configuracoes_orcamento
  add column if not exists percentuais jsonb;

alter table public.configuracoes_orcamento
  drop constraint if exists configuracoes_orcamento_percentuais_objeto;

alter table public.configuracoes_orcamento
  add constraint configuracoes_orcamento_percentuais_objeto
  check (percentuais is null or jsonb_typeof(percentuais) = 'object');

-- Faz a API do Supabase enxergar a coluna nova na hora.
notify pgrst, 'reload schema';

-- Conferência: deve mostrar a renda e percentuais (null até salvar na aba Divisões).
select renda_mensal, percentuais from public.configuracoes_orcamento;
