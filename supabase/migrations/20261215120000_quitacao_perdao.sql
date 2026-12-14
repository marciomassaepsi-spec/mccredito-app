-- Quitar com perdão de juros
--
-- Pedido do dono: "Uma opção para quitar completamente um empréstimo abrindo mão
-- dos juros, uma espécie de perdão de dívida, recebendo apenas o valor inicial.
-- Ocorre especialmente quando clientes falecem." O empréstimo perdoado não pode
-- inflar os números: só conta o que entrou de fato.
--
-- Regra (a mesma de src/lib/finance/perdao.ts, que mostra a conta na tela):
--   já pago     = soma do que abateu as parcelas (valor − desconto) nos
--                 pagamentos não estornados; juros de atraso pagos não entram
--   sugerido    = valor emprestado − já pago, no mínimo 0 (e nunca mais do que
--                 ainda está em aberto nas parcelas)
--   recebido    = o que o dono recebe agora: de 0 (perdão total) até o sugerido
--   perdoado    = em aberto nas parcelas (valor − pago) − recebido
--   Ex.: R$ 1.000 em 6x de R$ 250 com 2 pagas: já pago R$ 500, sugerido R$ 500,
--   em aberto R$ 1.000; recebendo R$ 500, R$ 500 de juros ficam perdoados.
--
-- Modelo:
--   - O empréstimo fica com status "quitado" (nenhum status novo: todas as telas
--     que separam ativo de encerrado continuam certas) e com perdoado_em,
--     perdao_centavos e perdao_motivo preenchidos.
--   - O recebido entra como pagamentos normais (sem juros de atraso e sem
--     desconto), distribuídos pelas parcelas em aberto em ordem, cada um até o
--     que falta na parcela. Assim pago_centavos das parcelas e o recebido de cada
--     pagamento mostram só o dinheiro que entrou de fato.
--   - As parcelas que continuam com algo em aberto viram "cancelada", como na
--     renegociação: deixam de ser cobradas e não voltam a abrir.
--   - Os juros contados desse empréstimo são recebido total − valor emprestado,
--     no mínimo 0. O app faz essa conta ao somar juros (Painel e Vendas): para um
--     empréstimo perdoado, o dinheiro recebido primeiro devolve o valor
--     emprestado e só o que passar dele é juros.
--   - Pagamentos de empréstimo perdoado não podem ser estornados (o contrato
--     está fechado e o valor perdoado foi calculado com eles).

-- ---------------------------------------------------------------------------
-- Colunas do perdão
-- ---------------------------------------------------------------------------
alter table emprestimos
  add column perdoado_em date,
  add column perdao_centavos bigint,
  add column perdao_motivo text;

comment on column emprestimos.perdoado_em is
  'Quitado com perdão de juros: data da quitação. null se não houve perdão.';
comment on column emprestimos.perdao_centavos is
  'Quitado com perdão de juros: quanto ficou perdoado (juros e saldo que não foram recebidos), em centavos.';
comment on column emprestimos.perdao_motivo is
  'Quitado com perdão de juros: motivo informado (ex.: falecimento do cliente).';

alter table emprestimos add constraint emprestimos_perdao_check check (
  (perdoado_em is null and perdao_centavos is null and perdao_motivo is null)
  or (perdoado_em is not null and perdao_centavos is not null and perdao_centavos >= 0
      and length(btrim(coalesce(perdao_motivo, ''))) > 0 and status = 'quitado')
);

-- ---------------------------------------------------------------------------
-- quitar_com_perdao
--   p_recebido = quanto o dono recebe agora, em centavos (0 = perdão total)
--   p_pago_em  = data da quitação (entre a liberação e hoje)
--   p_forma    = forma do recebimento (pode ser null quando p_recebido = 0)
--   p_motivo   = motivo, obrigatório
-- Devolve quanto ficou perdoado, em centavos.
-- Numa transação só: trava o empréstimo e as parcelas, recalcula o sugerido,
-- confere o valor, registra o recebido, fecha as parcelas, marca o empréstimo
-- como quitado com perdão e anota nas observações.
-- ---------------------------------------------------------------------------
create function quitar_com_perdao(
  p_emprestimo uuid,
  p_recebido bigint,
  p_pago_em date,
  p_forma forma_pagamento,
  p_motivo text
)
returns bigint
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_emp emprestimos%rowtype;
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_motivo text := btrim(coalesce(p_motivo, ''));
  v_pago bigint;
  v_abertas int;
  v_em_aberto bigint;
  v_sugerido bigint;
  v_resta bigint;
  v_parte bigint;
  v_parcela record;
  v_perdoado bigint;
  v_linha text;
begin
  if papel_atual() is distinct from 'admin' and papel_atual() is distinct from 'operador' then
    raise exception 'SEM_ACESSO: só o dono ou um operador pode quitar com perdão' using errcode = '42501';
  end if;

  select * into v_emp from emprestimos where id = p_emprestimo for update;
  if not found then
    raise exception 'NAO_ENCONTRADO: empréstimo não existe';
  end if;
  if v_emp.status <> 'ativo' then
    raise exception 'EMPRESTIMO_INATIVO: só dá para quitar com perdão um empréstimo ativo (este está %)', v_emp.status;
  end if;
  if v_motivo = '' then
    raise exception 'MOTIVO_OBRIGATORIO: informe o motivo do perdão';
  end if;
  if p_recebido is null or p_recebido < 0 then
    raise exception 'VALOR_INVALIDO: o valor recebido não pode ser negativo';
  end if;
  if p_recebido > 0 and p_forma is null then
    raise exception 'VALOR_INVALIDO: informe a forma do recebimento';
  end if;
  if p_pago_em is null or p_pago_em < v_emp.liberado_em or p_pago_em > v_hoje then
    raise exception 'DATA_FORA: a data precisa ser entre % (liberação) e hoje', to_char(v_emp.liberado_em, 'DD/MM/YYYY');
  end if;

  -- Trava as parcelas: um pagamento não entra no meio da conta
  perform 1 from parcelas where emprestimo_id = p_emprestimo for update;

  -- Já pago das parcelas: o que abateu as parcelas, menos descontos; sem juros de atraso
  select coalesce(sum(greatest(0, pg.valor_centavos - pg.desconto_centavos)), 0)
    into v_pago
    from pagamentos pg
    join parcelas p on p.id = pg.parcela_id
   where p.emprestimo_id = p_emprestimo and not pg.estornado;

  select count(*), coalesce(sum(greatest(0, valor_centavos - pago_centavos)), 0)
    into v_abertas, v_em_aberto
    from parcelas
   where emprestimo_id = p_emprestimo and status in ('a_vencer', 'paga_parcial');

  if v_abertas = 0 then
    raise exception 'PARCELA_FECHADA: não há parcelas em aberto';
  end if;

  v_sugerido := least(greatest(0, v_emp.valor_centavos - v_pago), v_em_aberto);
  if p_recebido > v_sugerido then
    raise exception 'PERDAO_ACIMA: o valor recebido (% centavos) passa do sugerido (% centavos = emprestado − já pago)',
      p_recebido, v_sugerido;
  end if;

  -- O recebido abate as parcelas em aberto, em ordem, cada uma até o que falta nela
  v_resta := p_recebido;
  for v_parcela in
    select id, valor_centavos, pago_centavos
      from parcelas
     where emprestimo_id = p_emprestimo and status in ('a_vencer', 'paga_parcial')
     order by numero
  loop
    exit when v_resta = 0;
    v_parte := least(v_resta, v_parcela.valor_centavos - v_parcela.pago_centavos);
    if v_parte > 0 then
      insert into pagamentos (
        parcela_id, valor_centavos, multa_centavos, mora_centavos, desconto_centavos,
        pago_em, forma, observacoes
      ) values (
        v_parcela.id, v_parte, 0, 0, 0,
        p_pago_em, p_forma, 'Quitação com perdão de juros'
      );
      v_resta := v_resta - v_parte;
      -- Mesma regra de sempre para pago, status e quitada_em
      perform recalcular_parcela(v_parcela.id);
    end if;
  end loop;

  if v_resta <> 0 then
    raise exception 'SALDO_MUDOU: sobrou % centavos sem parcela para abater', v_resta;
  end if;

  -- O que continua em aberto deixa de ser cobrado
  update parcelas
     set status = 'cancelada'
   where emprestimo_id = p_emprestimo and status in ('a_vencer', 'paga_parcial');

  v_perdoado := v_em_aberto - p_recebido;

  -- "Quitado com perdão de juros em 15/12/2026: recebido R$ 500,00, perdoado R$ 500,00. Motivo: …"
  v_linha := 'Quitado com perdão de juros em ' || to_char(p_pago_em, 'DD/MM/YYYY')
    || ': recebido R$ ' || translate(to_char(p_recebido / 100.0, 'FM999,999,999,990.00'), ',.', '.,')
    || ', perdoado R$ ' || translate(to_char(v_perdoado / 100.0, 'FM999,999,999,990.00'), ',.', '.,')
    || '. Motivo: ' || v_motivo;

  update emprestimos
     set status = 'quitado',
         perdoado_em = p_pago_em,
         perdao_centavos = v_perdoado,
         perdao_motivo = v_motivo,
         observacoes = btrim(observacoes || E'\n' || v_linha, E' \n')
   where id = p_emprestimo;

  return v_perdoado;
end;
$$;

revoke all on function quitar_com_perdao(uuid, bigint, date, forma_pagamento, text) from public, anon;
grant execute on function quitar_com_perdao(uuid, bigint, date, forma_pagamento, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Estorno: igual à versão de 20261006120000_pagamentos.sql, mas recusa
-- pagamento de empréstimo quitado com perdão (reabrir a parcela deixaria o
-- valor perdoado errado e o contrato aberto de novo).
-- ---------------------------------------------------------------------------
create or replace function estornar_pagamento(p_pagamento uuid, p_motivo text)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_parcela uuid;
begin
  if length(trim(coalesce(p_motivo, ''))) = 0 then
    raise exception 'MOTIVO_OBRIGATORIO: informe o motivo do estorno';
  end if;

  if exists (
    select 1
      from pagamentos pg
      join parcelas p on p.id = pg.parcela_id
      join emprestimos e on e.id = p.emprestimo_id
     where pg.id = p_pagamento and e.perdoado_em is not null
  ) then
    raise exception 'EMPRESTIMO_PERDOADO: o empréstimo foi quitado com perdão; os pagamentos dele não podem ser estornados';
  end if;

  update pagamentos
     set estornado = true, estorno_motivo = trim(p_motivo)
   where id = p_pagamento and not estornado
   returning parcela_id into v_parcela;

  if v_parcela is null then
    raise exception 'NAO_ENCONTRADO: pagamento não existe ou já foi estornado';
  end if;

  perform recalcular_parcela(v_parcela);
end;
$$;

revoke all on function estornar_pagamento(uuid, text) from public, anon;
grant execute on function estornar_pagamento(uuid, text) to authenticated;
