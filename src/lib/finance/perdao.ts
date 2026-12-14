/**
 * Quitar com perdão de juros (ex.: cliente faleceu): o dono recebe só o que
 * falta do valor emprestado, ou menos, e o contrato fecha. A mesma conta é
 * conferida no banco, na função quitar_com_perdao
 * (supabase/migrations/20261215120000_quitacao_perdao.sql).
 *
 *   já pago   = o que abateu as parcelas (valor − desconto) nos pagamentos não
 *               estornados; juros de atraso pagos não entram
 *   sugerido  = valor emprestado − já pago, no mínimo 0 (e nunca mais do que
 *               ainda está em aberto nas parcelas)
 *   perdoado  = em aberto nas parcelas − recebido agora
 *
 * Os juros de um empréstimo perdoado são só os que entraram de fato:
 * recebido total − valor emprestado, no mínimo 0.
 */

export type PagamentoGravado = {
  valor_centavos: number;
  multa_centavos: number;
  mora_centavos: number;
  desconto_centavos: number;
  estornado: boolean;
};

export type ParcelaParaPerdao = {
  valor_centavos: number;
  pago_centavos: number;
  status: string;
  pagamentos: PagamentoGravado[];
};

export type ContaPerdao = {
  valorEmprestadoCentavos: number;
  /** Já pago das parcelas, sem juros de atraso */
  jaPagoCentavos: number;
  /** Juros de atraso já pagos (não descontam do sugerido) */
  jurosAtrasoPagosCentavos: number;
  /** O que ainda está em aberto nas parcelas (valor − pago), sem juros de atraso */
  emAbertoCentavos: number;
  /** Quanto o dono pode receber agora, no máximo */
  sugeridoCentavos: number;
};

const ABERTA = new Set(["a_vencer", "paga_parcial"]);

/** O que abateu as parcelas, sem juros de atraso: soma de (valor − desconto) dos pagamentos válidos. */
export function jaPagoDasParcelas(pagamentos: PagamentoGravado[]): number {
  return pagamentos.reduce((s, p) => (p.estornado ? s : s + Math.max(0, p.valor_centavos - p.desconto_centavos)), 0);
}

/** Sugerido = emprestado − já pago, entre 0 e o que está em aberto. */
export function sugeridoPerdao(valorEmprestadoCentavos: number, jaPagoCentavos: number, emAbertoCentavos: number): number {
  return Math.min(Math.max(0, valorEmprestadoCentavos - jaPagoCentavos), Math.max(0, emAbertoCentavos));
}

export function contaPerdao(valorEmprestadoCentavos: number, parcelas: ParcelaParaPerdao[]): ContaPerdao {
  const pagamentos = parcelas.flatMap((p) => p.pagamentos);
  const jaPago = jaPagoDasParcelas(pagamentos);
  const emAberto = parcelas.reduce((s, p) => (ABERTA.has(p.status) ? s + Math.max(0, p.valor_centavos - p.pago_centavos) : s), 0);
  return {
    valorEmprestadoCentavos,
    jaPagoCentavos: jaPago,
    jurosAtrasoPagosCentavos: pagamentos.reduce((s, p) => (p.estornado ? s : s + p.multa_centavos + p.mora_centavos), 0),
    emAbertoCentavos: emAberto,
    sugeridoCentavos: sugeridoPerdao(valorEmprestadoCentavos, jaPago, emAberto),
  };
}

export type ResultadoPerdao = { ok: true; recebidoCentavos: number; perdoadoCentavos: number } | { ok: false; erro: string };

/** Confere o valor que o dono vai receber: de 0 até o sugerido. */
export function aplicarPerdao(conta: ContaPerdao, recebidoCentavos: number | null): ResultadoPerdao {
  if (recebidoCentavos === null || !Number.isSafeInteger(recebidoCentavos) || recebidoCentavos < 0) {
    return { ok: false, erro: "Digite quanto vai receber, ex.: 400,00 (ou 0 para perdoar tudo)." };
  }
  if (recebidoCentavos > conta.sugeridoCentavos) {
    return { ok: false, erro: "O valor não pode passar do sugerido (valor emprestado menos o que já foi pago)." };
  }
  return { ok: true, recebidoCentavos, perdoadoCentavos: conta.emAbertoCentavos - recebidoCentavos };
}

/** Juros que entraram de fato num empréstimo perdoado: recebido total − emprestado, no mínimo 0. */
export function jurosContabilizados(valorEmprestadoCentavos: number, recebidoTotalCentavos: number): number {
  return Math.max(0, recebidoTotalCentavos - valorEmprestadoCentavos);
}

export type PagamentoNoTempo = { id: string; pago_em: string; criado_em: string; recebidoCentavos: number };

/**
 * Juros de cada pagamento de um empréstimo perdoado, para somar por mês: o
 * dinheiro recebido primeiro devolve o valor emprestado, e só o que passa dele
 * é juros. Nenhum mês fica com juros negativos e a soma dá exatamente
 * jurosContabilizados(emprestado, recebido total).
 */
export function jurosPorPagamentoPerdoado(valorEmprestadoCentavos: number, pagamentos: PagamentoNoTempo[]): Map<string, number> {
  const ordem = [...pagamentos].sort(
    (a, b) => a.pago_em.localeCompare(b.pago_em) || a.criado_em.localeCompare(b.criado_em) || a.id.localeCompare(b.id),
  );
  const juros = new Map<string, number>();
  let acumulado = 0;
  for (const p of ordem) {
    const antes = jurosContabilizados(valorEmprestadoCentavos, acumulado);
    acumulado += p.recebidoCentavos;
    juros.set(p.id, jurosContabilizados(valorEmprestadoCentavos, acumulado) - antes);
  }
  return juros;
}
