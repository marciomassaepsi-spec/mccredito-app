import { describe, expect, it } from "vitest";

import { jurosPorPagamentoPerdoado } from "./finance";
import {
  calcularIndicadores,
  jurosDoPagamento,
  marcasEixo,
  preverRecebimentos,
  proximosMeses,
  ultimosMeses,
  type PagamentoPainel,
} from "./painel";

describe("meses", () => {
  it("últimos 6 meses até o atual, atravessando o ano", () => {
    const m = ultimosMeses("2026-02-15", 6);
    expect(m.map((x) => x.chave)).toEqual(["2025-09", "2025-10", "2025-11", "2025-12", "2026-01", "2026-02"]);
    expect(m.at(-1)).toMatchObject({ rotulo: "fev/26", inicio: "2026-02-01", fim: "2026-02-28" });
  });
});

describe("juros recebidos", () => {
  it("parte de juros proporcional + multa + mora − desconto", () => {
    // parcela de 229,61 com 100,00 de juros, paga inteira com 4,59 de multa e 0,77 de mora
    expect(
      jurosDoPagamento({
        pago_em: "2026-10-05",
        valor_centavos: 22961,
        multa_centavos: 459,
        mora_centavos: 77,
        desconto_centavos: 0,
        parcelas: { valor_centavos: 22961, juros_centavos: 10000 },
      }),
    ).toBe(10000 + 459 + 77);
    // pagamento parcial de metade: metade dos juros
    expect(
      jurosDoPagamento({
        pago_em: "2026-10-05",
        valor_centavos: 11480,
        multa_centavos: 0,
        mora_centavos: 0,
        desconto_centavos: 0,
        parcelas: { valor_centavos: 22961, juros_centavos: 10000 },
      }),
    ).toBe(5000);
  });
});

describe("indicadores do painel", () => {
  const hoje = "2026-10-05";
  const ind = calcularIndicadores({
    hoje,
    abertas: [
      { vencimento: "2026-10-01", valor_centavos: 10000, pago_centavos: 0 }, // 4 dias de atraso
      { vencimento: "2026-08-20", valor_centavos: 10000, pago_centavos: 4000 }, // 46 dias, faltam 60,00
      { vencimento: "2026-06-01", valor_centavos: 5000, pago_centavos: 0 }, // 126 dias
      { vencimento: "2026-10-05", valor_centavos: 20000, pago_centavos: 0 }, // hoje: não é atraso
      { vencimento: "2026-11-05", valor_centavos: 20000, pago_centavos: 0 },
    ],
    previstas: [
      { vencimento: "2026-10-01", valor_centavos: 10000 },
      { vencimento: "2026-10-05", valor_centavos: 20000 },
      { vencimento: "2026-09-10", valor_centavos: 15000 },
      { vencimento: "2026-01-10", valor_centavos: 99999 }, // fora da janela
    ],
    pagamentos: [
      { pago_em: "2026-10-02", valor_centavos: 15000, multa_centavos: 300, mora_centavos: 50, desconto_centavos: 0, parcelas: { valor_centavos: 15000, juros_centavos: 3000 } },
      { pago_em: "2026-09-10", valor_centavos: 15000, multa_centavos: 0, mora_centavos: 0, desconto_centavos: 0, parcelas: { valor_centavos: 15000, juros_centavos: 3000 } },
    ],
    valoresAtivos: [100000, 200000, 150000],
    jurosDiario: 0.01,
  });

  it("carteira, atraso com juros de 1% ao dia e inadimplência", () => {
    expect(ind.carteiraCentavos).toBe(10000 + 6000 + 5000 + 20000 + 20000);
    // 100,00 × 4 dias = 4,00; 60,00 (o que falta) × 46 dias = 27,60; 50,00 × 126 dias = 63,00 (sem teto)
    expect(ind.jurosAtrasoCentavos).toBe(400 + 2760 + 6300);
    expect(ind.atrasadoCentavos).toBe(10400 + 8760 + 11300);
    // atrasado com juros ÷ (carteira + juros de atraso)
    expect(ind.inadimplencia).toBeCloseTo(30460 / 70460, 10);
  });

  it("faixas de atraso já com os juros", () => {
    expect(ind.faixas.map((f) => f.centavos)).toEqual([10400, 0, 8760, 0, 11300]);
    expect(ind.faixas.map((f) => f.parcelas)).toEqual([1, 0, 1, 0, 1]);
  });

  it("mês atual: recebido, previsto e juros", () => {
    expect(ind.recebidoMesCentavos).toBe(15350);
    expect(ind.previstoMesCentavos).toBe(30000);
    expect(ind.jurosMesCentavos).toBe(3000 + 300 + 50);
  });

  it("série de 6 meses", () => {
    expect(ind.serie.map((s) => s.chave)).toEqual(["2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10"]);
    expect(ind.serie.at(-2)).toMatchObject({ previsto: 15000, recebido: 15000 });
  });

  it("ticket médio e contratos", () => {
    expect(ind.ticketMedioCentavos).toBe(150000);
    expect(ind.contratosAtivos).toBe(3);
  });

  it("sem dados não divide por zero", () => {
    const vazio = calcularIndicadores({ hoje, abertas: [], previstas: [], pagamentos: [], valoresAtivos: [], jurosDiario: 0.01 });
    expect(vazio.inadimplencia).toBe(0);
    expect(vazio.ticketMedioCentavos).toBe(0);
  });
});

describe("eixo", () => {
  it("marcas redondas", () => {
    expect(marcasEixo(1_150_000)).toEqual([0, 500_000, 1_000_000, 1_500_000]);
    expect(marcasEixo(800_000)).toEqual([0, 200_000, 400_000, 600_000, 800_000]);
    expect(marcasEixo(0)).toEqual([0]);
  });
});

describe("carteira: só o que falta receber", () => {
  const base = { hoje: "2026-10-05", previstas: [], pagamentos: [], valoresAtivos: [100000], jurosDiario: 0.01 };
  const abertas = [
    { vencimento: "2026-11-05", valor_centavos: 25000, pago_centavos: 0 },
    { vencimento: "2026-12-05", valor_centavos: 25000, pago_centavos: 0 },
  ];

  it("um pagamento parcial diminui a carteira exatamente no valor abatido", () => {
    const antes = calcularIndicadores({ ...base, abertas }).carteiraCentavos;
    const depois = calcularIndicadores({ ...base, abertas: [{ ...abertas[0], pago_centavos: 10000 }, abertas[1]] }).carteiraCentavos;
    expect(antes).toBe(50000);
    expect(depois).toBe(40000);
  });

  it("parcela paga inteira sai da carteira; o que já foi pago nunca soma", () => {
    // paga: o banco a tira das "em aberto"; paga a mais por engano não fica negativa
    expect(calcularIndicadores({ ...base, abertas: [abertas[1]] }).carteiraCentavos).toBe(25000);
    expect(calcularIndicadores({ ...base, abertas: [{ ...abertas[0], pago_centavos: 30000 }] }).carteiraCentavos).toBe(0);
  });
});

describe("previsão dos próximos meses", () => {
  it("do mês atual até 5 meses à frente, atravessando o ano", () => {
    const m = proximosMeses("2026-10-31", 6);
    expect(m.map((x) => x.chave)).toEqual(["2026-10", "2026-11", "2026-12", "2027-01", "2027-02", "2027-03"]);
    expect(m.map((x) => x.rotulo)).toEqual(["out/26", "nov/26", "dez/26", "jan/27", "fev/27", "mar/27"]);
    expect(m[4]).toMatchObject({ inicio: "2027-02-01", fim: "2027-02-28" });
  });

  const hoje = "2026-10-05";
  const abertas = [
    { vencimento: "2026-10-01", valor_centavos: 10000, pago_centavos: 0 }, // atrasada
    { vencimento: "2026-08-20", valor_centavos: 10000, pago_centavos: 4000 }, // atrasada, faltam 60,00
    { vencimento: "2026-10-05", valor_centavos: 20000, pago_centavos: 0 }, // vence hoje: mês atual
    { vencimento: "2026-10-20", valor_centavos: 15000, pago_centavos: 5000 }, // paga em parte: faltam 100,00
    { vencimento: "2026-11-05", valor_centavos: 20000, pago_centavos: 0 },
    { vencimento: "2026-12-31", valor_centavos: 30000, pago_centavos: 0 },
    { vencimento: "2027-01-02", valor_centavos: 25000, pago_centavos: 0 }, // virada do ano
    { vencimento: "2027-03-31", valor_centavos: 12345, pago_centavos: 0 }, // último mês da janela
    { vencimento: "2027-04-01", valor_centavos: 40000, pago_centavos: 0 }, // depois da janela
    { vencimento: "2026-11-20", valor_centavos: 8000, pago_centavos: 8000 }, // já paga inteira: não conta
  ];
  const prev = preverRecebimentos({ hoje, abertas });

  it("parcela paga em parte entra pelo que falta, e a que vence hoje fica no mês atual", () => {
    expect(prev.meses[0]).toEqual({ chave: "2026-10", rotulo: "out/26", centavos: 20000 + 10000, parcelas: 2 });
  });

  it("parcela atrasada fica fora dos meses e entra em atraso, sem juros", () => {
    expect(prev.atrasoCentavos).toBe(10000 + 6000);
    expect(prev.atrasoParcelas).toBe(2);
    // nenhuma das atrasadas aparece em outubro
    expect(prev.meses[0].parcelas).toBe(2);
  });

  it("virada de ano e mês sem parcelas zerado", () => {
    expect(prev.meses.map((m) => [m.chave, m.centavos, m.parcelas])).toEqual([
      ["2026-10", 30000, 2],
      ["2026-11", 20000, 1],
      ["2026-12", 30000, 1],
      ["2027-01", 25000, 1],
      ["2027-02", 0, 0],
      ["2027-03", 12345, 1],
    ]);
  });

  it("o que vence depois da janela fica à parte", () => {
    expect(prev.depoisCentavos).toBe(40000);
    expect(prev.depoisParcelas).toBe(1);
    expect(prev.janelaCentavos).toBe(30000 + 20000 + 30000 + 25000 + 12345);
    expect(prev.janelaParcelas).toBe(6);
  });

  it("previsão + depois + atraso = carteira do Painel", () => {
    const carteira = calcularIndicadores({ hoje, abertas, previstas: [], pagamentos: [], valoresAtivos: [], jurosDiario: 0.01 }).carteiraCentavos;
    expect(prev.totalCentavos).toBe(carteira);
    expect(prev.janelaCentavos + prev.depoisCentavos + prev.atrasoCentavos).toBe(carteira);
    expect(prev.meses.reduce((s, m) => s + m.centavos, 0)).toBe(prev.janelaCentavos);
  });

  it("sem parcelas, tudo zerado", () => {
    const vazio = preverRecebimentos({ hoje, abertas: [] });
    expect(vazio.meses).toHaveLength(6);
    expect(vazio.meses.every((m) => m.centavos === 0 && m.parcelas === 0)).toBe(true);
    expect(vazio.totalCentavos).toBe(0);
  });
});

describe("empréstimo quitado com perdão de juros", () => {
  // R$ 1.000 em 6x de R$ 250 (R$ 83,33 de juros em cada): 2 pagas em out e nov, perdão de R$ 500 em dez
  const parcela = { valor_centavos: 25000, juros_centavos: 8333 };
  const pagamentos: Array<PagamentoPainel & { id: string; criado_em: string }> = [
    { id: "a", criado_em: "2026-10-10T12:00:00Z", pago_em: "2026-10-10", valor_centavos: 25000, multa_centavos: 0, mora_centavos: 0, desconto_centavos: 0, parcelas: parcela },
    { id: "b", criado_em: "2026-11-10T12:00:00Z", pago_em: "2026-11-10", valor_centavos: 25000, multa_centavos: 0, mora_centavos: 0, desconto_centavos: 0, parcelas: parcela },
    { id: "c", criado_em: "2026-12-14T12:00:00Z", pago_em: "2026-12-14", valor_centavos: 25000, multa_centavos: 0, mora_centavos: 0, desconto_centavos: 0, parcelas: parcela },
    { id: "d", criado_em: "2026-12-14T12:00:01Z", pago_em: "2026-12-14", valor_centavos: 25000, multa_centavos: 0, mora_centavos: 0, desconto_centavos: 0, parcelas: parcela },
  ];
  const juros = jurosPorPagamentoPerdoado(
    100000,
    pagamentos.map((p) => ({ id: p.id, pago_em: p.pago_em, criado_em: p.criado_em, recebidoCentavos: p.valor_centavos })),
  );
  const comPerdao = pagamentos.map((p) => ({ ...p, juros_perdao_centavos: juros.get(p.id) }));
  const base = { abertas: [], previstas: [], valoresAtivos: [], jurosDiario: 0.01 };

  it("sem o perdão, cada pagamento contava a proporção de juros da parcela", () => {
    expect(calcularIndicadores({ ...base, hoje: "2026-12-14", pagamentos }).jurosMesCentavos).toBe(2 * 8333);
  });

  it("juros recebidos no mês: nenhum, em nenhum mês (recebeu R$ 1.000 sobre R$ 1.000)", () => {
    for (const hoje of ["2026-10-20", "2026-11-20", "2026-12-14"]) {
      expect(calcularIndicadores({ ...base, hoje, pagamentos: comPerdao }).jurosMesCentavos).toBe(0);
    }
  });

  it("o gráfico de recebidos continua com o dinheiro que entrou de fato", () => {
    const ind = calcularIndicadores({ ...base, hoje: "2026-12-14", pagamentos: comPerdao });
    expect(ind.serie.slice(-3).map((s) => s.recebido)).toEqual([25000, 25000, 50000]);
    expect(ind.recebidoMesCentavos).toBe(50000);
  });

  it("carteira e inadimplência não incluem o perdoado (parcelas canceladas não estão em aberto)", () => {
    const ind = calcularIndicadores({ ...base, hoje: "2026-12-14", pagamentos: comPerdao });
    expect(ind.carteiraCentavos).toBe(0);
    expect(ind.inadimplencia).toBe(0);
  });

  it("juros do perdão substituem a proporção, inclusive quando são positivos", () => {
    expect(jurosDoPagamento({ ...pagamentos[0], juros_perdao_centavos: 1234 })).toBe(1234);
    expect(jurosDoPagamento({ ...pagamentos[0], juros_perdao_centavos: 0 })).toBe(0);
    expect(jurosDoPagamento(pagamentos[0])).toBe(8333);
  });
});
