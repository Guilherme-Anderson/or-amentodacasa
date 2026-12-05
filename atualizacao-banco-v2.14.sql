-- GASTOS DA CASA — ATUALIZAÇÃO DO BANCO PARA A VERSÃO 2.14
-- Execute uma única vez no SQL Editor do Supabase.
-- Esta atualização adiciona as CONTAS FIXAS (seguro do carro, luz, Netflix...):
--   1) tabela public.contas_fixas com o cadastro de cada conta: nome, valor
--      fixo (de referência), forma de pagamento (PIX, NUBANK = crédito...),
--      categoria do orçamento e dia de vencimento;
--   2) colunas conta_fixa_id e conta_fixa_mes em public.gastos: dar o check de
--      pago numa conta cria um lançamento normal ligado à conta e ao mês, e é
--      essa ligação que mostra a conta como paga;
--   3) índice único para que a mesma conta não seja paga duas vezes no mesmo mês.
-- Excluir o lançamento (na tela Lançamentos ou desmarcando a conta) volta a
-- conta para "a pagar". Excluir uma conta mantém os lançamentos já feitos.

begin;

-- 1) Cadastro das contas fixas -------------------------------------------------
create table if not exists public.contas_fixas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  valor numeric(12, 2) not null default 0,
  forma text not null default 'PIX',
  orcamento text not null default 'Custo Fixo',
  dia_vencimento smallint,
  ativa boolean not null default true,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint contas_fixas_nome_check check (char_length(btrim(nome)) between 1 and 80),
  constraint contas_fixas_valor_check check (valor >= 0),
  constraint contas_fixas_forma_check check (forma in ('PIX', 'BYBIT', 'NUBANK', 'ALELO')),
  constraint contas_fixas_dia_check check (dia_vencimento is null or dia_vencimento between 1 and 31)
);

comment on table public.contas_fixas is
  'Contas que se repetem todo mês. O valor é só a referência: na baixa ele pode ser alterado.';
comment on column public.contas_fixas.forma is
  'Forma usada no lançamento gerado pela baixa. NUBANK = crédito (entra na fatura).';

alter table public.contas_fixas enable row level security;

drop policy if exists "Membros visualizam contas fixas" on public.contas_fixas;
drop policy if exists "Membros inserem contas fixas" on public.contas_fixas;
drop policy if exists "Membros atualizam contas fixas" on public.contas_fixas;
drop policy if exists "Membros excluem contas fixas" on public.contas_fixas;

create policy "Membros visualizam contas fixas"
  on public.contas_fixas
  for select
  to authenticated
  using (public.usuario_e_membro_casal());

create policy "Membros inserem contas fixas"
  on public.contas_fixas
  for insert
  to authenticated
  with check (public.usuario_e_membro_casal());

create policy "Membros atualizam contas fixas"
  on public.contas_fixas
  for update
  to authenticated
  using (public.usuario_e_membro_casal())
  with check (public.usuario_e_membro_casal());

create policy "Membros excluem contas fixas"
  on public.contas_fixas
  for delete
  to authenticated
  using (public.usuario_e_membro_casal());

grant select, insert, update, delete on table public.contas_fixas to authenticated;

-- 2) Ligação do lançamento com a conta e o mês pago ---------------------------
alter table public.gastos
  add column if not exists conta_fixa_id uuid references public.contas_fixas (id) on delete set null,
  add column if not exists conta_fixa_mes date;

comment on column public.gastos.conta_fixa_id is
  'Conta fixa que este lançamento pagou (baixa feita na tela Contas fixas).';
comment on column public.gastos.conta_fixa_mes is
  'Primeiro dia do mês da conta fixa paga por este lançamento.';

-- 3) Uma baixa por conta e por mês --------------------------------------------
create unique index if not exists gastos_conta_fixa_mes_unico
  on public.gastos (conta_fixa_id, conta_fixa_mes)
  where conta_fixa_id is not null;

commit;

-- Conferência opcional: deve listar a tabela nova e as duas colunas em gastos.
select 'contas_fixas' as objeto, count(*) as linhas from public.contas_fixas
union all
select 'gastos com conta fixa', count(*) from public.gastos where conta_fixa_id is not null;
