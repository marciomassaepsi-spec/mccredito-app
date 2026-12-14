import { describe, expect, it } from "vitest";

import { aplicarPerdao, contaPerdao, jaPagoDasParcelas, jurosContabilizados, jurosPorPagamentoPerdoado, sugeridoPerdao, type ParcelaParaPerdao } from "./perdao";

const pagamento = (valor: number, extra: Partial<{ mora: number; desconto: number; estornado: boolean }> = {}) => ({
  valor_centavos: valor,
  multa_centavos: 0,
  mora_centavos: extra.mora ?? 0,
  desconto_centavos: extra.desconto ?? 0,
  estornado: extra.estornado ?? false,
});

/** R$ 1.000 em 6x de R$ 250, com as primeiras `pagas` parcelas pagas */
function contrato(pagas: number): ParcelaParaPerdao[] {
  return Array.from({ length: 6 }, (_, i) => ({
    valor_centavos: 25000,
    pago_centavos: i < pagas ? 25000 : 0,
    status: i < pagas ? "paga" : "a_vencer",
    pagamentos: i < pagas ? [pagamento(25000)] : [],
  }));
}

describe("quitar com perdão: valor sugerido", () => {
  it("emprestado − já pago: pegou R$ 1.000 e pagou R$ 600, recebe R$ 400", () => {
    expect(sugeridoPerdao(100000, 60000, 90000)).toBe(40000);
  });

  it("R$ 1.000 em 6x de R$ 250 com 2 pagas: sugerido R$ 500, em aberto R$ 1.000", () => {
    const conta = contaPerdao(100000, contrato(2));
    expect(conta).toEqual({
      valorEmprestadoCentavos: 100000,
      jaPagoCentavos: 50000,
      jurosAtrasoPagosCentavos: 0,
      emAbertoCentavos: 100000,
      sugeridoCentavos: 50000,
    });
  });

  it("já pagou mais que o emprestado: sugere R$ 0", () => {
    const conta = contaPerdao(100000, contrato(5));
    expect(conta.jaPagoCentavos).toBe(125000);
    expect(conta.sugeridoCentavos).toBe(0);
    expect(aplicarPerdao(conta, 0)).toEqual({ ok: true, recebidoCentavos: 0, perdoadoCentavos: 25000 });
    expect(aplicarPerdao(conta, 1).ok).toBe(false);
  });

  it("juros de atraso pagos, pagamentos estornados e descontos não contam como pago", () => {
    const parcelas = contrato(1);
    // 2ª paga pela metade com R$ 30 de juros de atraso; um pagamento estornado não conta
    parcelas[1] = {
      valor_centavos: 25000,
      pago_centavos: 12500,
      status: "paga_parcial",
      pagamentos: [pagamento(12500, { mora: 3000 }), pagamento(5000, { estornado: true })],
    };
    const conta = contaPerdao(100000, parcelas);
    expect(conta.jaPagoCentavos).toBe(37500);
    expect(conta.jurosAtrasoPagosCentavos).toBe(3000);
    expect(conta.emAbertoCentavos).toBe(112500);
    expect(conta.sugeridoCentavos).toBe(62500);
    expect(jaPagoDasParcelas([pagamento(25000, { desconto: 4000 })])).toBe(21000);
  });

  it("o sugerido nunca passa do que está em aberto nas parcelas", () => {
    // Contrato sem juros com desconto num pagamento: emprestado − pago seria mais do que falta
    expect(sugeridoPerdao(100000, 40000, 50000)).toBe(50000);
  });

  it("aceita de 0 até o sugerido, nunca acima nem negativo", () => {
    const conta = contaPerdao(100000, contrato(2));
    expect(aplicarPerdao(conta, 50000)).toEqual({ ok: true, recebidoCentavos: 50000, perdoadoCentavos: 50000 });
    expect(aplicarPerdao(conta, 0)).toEqual({ ok: true, recebidoCentavos: 0, perdoadoCentavos: 100000 });
    expect(aplicarPerdao(conta, 30000)).toEqual({ ok: true, recebidoCentavos: 30000, perdoadoCentavos: 70000 });
    expect(aplicarPerdao(conta, 50001).ok).toBe(false);
    expect(aplicarPerdao(conta, -1).ok).toBe(false);
    expect(aplicarPerdao(conta, null).ok).toBe(false);
  });
});

describe("quitar com perdão: juros contabilizados", () => {
  it("recebido total − emprestado, no mínimo 0", () => {
    // R$ 500 das parcelas + R$ 500 do perdão sobre R$ 1.000: nenhum juro
    expect(jurosContabilizados(100000, 100000)).toBe(0);
    // Perdão total depois de pagar R$ 500: perdeu dinheiro, mas juros não ficam negativos
    expect(jurosContabilizados(100000, 50000)).toBe(0);
    // Pagou 5 de 6 parcelas (R$ 1.250): R$ 250 de juros entraram de fato
    expect(jurosContabilizados(100000, 125000)).toBe(25000);
  });

  it("por pagamento: o recebido primeiro devolve o emprestado, o que passa é juros", () => {
    const pagamentos = [
      { id: "p3", pago_em: "2026-09-10", criado_em: "2026-09-10T12:00:00Z", recebidoCentavos: 25000 },
      { id: "p1", pago_em: "2026-07-10", criado_em: "2026-07-10T12:00:00Z", recebidoCentavos: 25000 },
      { id: "p2", pago_em: "2026-08-10", criado_em: "2026-08-10T12:00:00Z", recebidoCentavos: 28000 },
      { id: "perdao", pago_em: "2026-12-14", criado_em: "2026-12-14T12:00:00Z", recebidoCentavos: 30000 },
    ];
    const juros = jurosPorPagamentoPerdoado(100000, pagamentos);
    // 250 + 280 + 250 = 780 ainda não devolveu os 1.000; o perdão (300) passa 80
    expect(Object.fromEntries(juros)).toEqual({ p1: 0, p2: 0, p3: 0, perdao: 8000 });
    expect([...juros.values()].reduce((s, j) => s + j, 0)).toBe(jurosContabilizados(100000, 108000));
  });

  it("cenário do dono: 2 pagas + perdão de R$ 500 sobre R$ 1.000 dá juros 0 em todos os meses", () => {
    const juros = jurosPorPagamentoPerdoado(100000, [
      { id: "a", pago_em: "2026-07-10", criado_em: "2026-07-10T00:00:00Z", recebidoCentavos: 25000 },
      { id: "b", pago_em: "2026-08-10", criado_em: "2026-08-10T00:00:00Z", recebidoCentavos: 25000 },
      { id: "c", pago_em: "2026-12-14", criado_em: "2026-12-14T00:00:00Z", recebidoCentavos: 25000 },
      { id: "d", pago_em: "2026-12-14", criado_em: "2026-12-14T00:00:01Z", recebidoCentavos: 25000 },
    ]);
    expect([...juros.values()]).toEqual([0, 0, 0, 0]);
  });
});
