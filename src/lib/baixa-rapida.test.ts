import { describe, expect, it } from "vitest";

import { botoesBaixa, dispensaJuros, ordinalParcela, valoresBaixa } from "./baixa-rapida";
import { montarFila, type EmprestimoCobranca } from "./cobranca";
import type { ParcelaGravada } from "./emprestimos";
import { encargosNaData } from "./pagamentos";

const HOJE = "2026-12-14";
const UM_POR_CENTO = 0.01;

function parcela(numero: number, vencimento: string, valor: number, pago = 0): ParcelaGravada & { id: string } {
  return {
    id: `p${numero}`,
    numero,
    vencimento,
    valor_centavos: valor,
    pago_centavos: pago,
    status: pago >= valor ? "paga" : pago > 0 ? "paga_parcial" : "a_vencer",
    quitada_em: null,
  };
}

describe("valores da baixa rápida", () => {
  // R$ 250,00 vencida há 10 dias, 1% ao dia → juros R$ 25,00
  const atrasada = encargosNaData(parcela(3, "2026-12-04", 25_000), HOJE, UM_POR_CENTO);

  it("com juros: falta da parcela + juros de atraso até hoje", () => {
    expect(valoresBaixa(atrasada, "com_juros")).toEqual({
      valorCentavos: 25_000,
      moraCentavos: 2_500,
      dispensadoCentavos: 0,
      totalCentavos: 27_500,
    });
  });

  it("sem juros: só o que falta da parcela, juros dispensados", () => {
    expect(valoresBaixa(atrasada, "sem_juros")).toEqual({
      valorCentavos: 25_000,
      moraCentavos: 0,
      dispensadoCentavos: 2_500,
      totalCentavos: 25_000,
    });
  });

  it("parcela paga em parte: a base é o que falta, e a baixa quita o resto", () => {
    const parte = encargosNaData(parcela(2, "2026-12-04", 25_000, 10_000), HOJE, UM_POR_CENTO);
    expect(valoresBaixa(parte, "com_juros")).toMatchObject({ valorCentavos: 15_000, moraCentavos: 1_500, totalCentavos: 16_500 });
    expect(valoresBaixa(parte, "sem_juros")).toMatchObject({ valorCentavos: 15_000, moraCentavos: 0, dispensadoCentavos: 1_500 });
  });

  it("a data do pagamento muda os juros: pago 4 dias depois do vencimento, 4% de juros", () => {
    const antes = encargosNaData(parcela(3, "2026-12-04", 25_000), "2026-12-08", UM_POR_CENTO);
    expect(valoresBaixa(antes, "com_juros").moraCentavos).toBe(1_000);
  });

  it("parcela que não está atrasada: sem juros nenhum", () => {
    const emDia = encargosNaData(parcela(1, HOJE, 34_431), HOJE, UM_POR_CENTO);
    expect(valoresBaixa(emDia, "simples")).toEqual({
      valorCentavos: 34_431,
      moraCentavos: 0,
      dispensadoCentavos: 0,
      totalCentavos: 34_431,
    });
  });

  it("só o 'sem juros' dispensa", () => {
    expect(dispensaJuros("sem_juros")).toBe(true);
    expect(dispensaJuros("com_juros")).toBe(false);
    expect(dispensaJuros("simples")).toBe(false);
  });
});

describe("botões do cartão da Cobrança", () => {
  const emprestimo: EmprestimoCobranca = {
    id: "e1",
    clientes: { id: "c1", nome: "Maria Souza", whatsapp: "", endereco: "" },
    parcelas: [
      parcela(1, "2026-11-14", 25_000, 25_000), // paga
      parcela(2, "2026-12-04", 25_000), // 10 dias de atraso
      parcela(3, HOJE, 25_000), // vence hoje
      parcela(4, "2026-12-18", 25_000), // daqui a 4 dias
    ],
  };
  const fila = montarFila([emprestimo], [], HOJE, UM_POR_CENTO);
  const porNumero = (n: number) => fila.find((i) => i.parcela.numero === n)!;

  it("atrasada com juros: 'Recebi com juros' (valor do cartão) e 'Recebi sem juros'", () => {
    const item = porNumero(2);
    expect(botoesBaixa(item)).toEqual([
      { modo: "com_juros", rotulo: "Recebi com juros", totalCentavos: 27_500 },
      { modo: "sem_juros", rotulo: "Recebi sem juros", totalCentavos: 25_000 },
    ]);
    // O "com juros" é o mesmo valor atualizado que o cartão mostra
    expect(botoesBaixa(item)[0].totalCentavos).toBe(item.devidoCentavos);
  });

  it("vence hoje: um só botão, 'Recebi'", () => {
    expect(botoesBaixa(porNumero(3))).toEqual([{ modo: "simples", rotulo: "Recebi", totalCentavos: 25_000 }]);
  });

  it("vence nos próximos dias: um só botão, 'Recebi'", () => {
    expect(botoesBaixa(porNumero(4)).map((b) => b.modo)).toEqual(["simples"]);
  });

  it("atrasada mas com taxa de atraso 0%: não há juros para dispensar, só 'Recebi'", () => {
    const semTaxa = montarFila([emprestimo], [], HOJE, 0).find((i) => i.parcela.numero === 2)!;
    expect(semTaxa.grupo).toBe("atrasada");
    expect(botoesBaixa(semTaxa)).toEqual([{ modo: "simples", rotulo: "Recebi", totalCentavos: 25_000 }]);
  });

  it("nada em aberto: nenhum botão", () => {
    expect(botoesBaixa({ emAbertoCentavos: 0, jurosCentavos: 0 })).toEqual([]);
  });

  it("parcela paga não entra na fila", () => {
    expect(fila.map((i) => i.parcela.numero)).toEqual([2, 3, 4]);
  });
});

describe("texto da parcela", () => {
  it("ordinal feminino", () => {
    expect(ordinalParcela(3)).toBe("3ª");
  });
});
