import type { Encargos } from "./pagamentos";

/**
 * Baixa rápida na tela de Cobrança: receber a parcela inteira com um toque.
 *
 * - "com_juros": o que falta da parcela + juros de atraso até a data;
 * - "sem_juros": só o que falta da parcela, os juros de atraso são dispensados;
 * - "simples": parcela que não está atrasada (vence hoje ou nos próximos dias).
 *
 * Em todos os casos a parcela fica paga: o valor que abate é o que falta dela.
 * Pagamento parcial continua pela tela "Receber".
 */
export type ModoBaixa = "com_juros" | "sem_juros" | "simples";

export type BotaoBaixa = {
  modo: ModoBaixa;
  rotulo: string;
  /** O que o cliente paga com esse botão (já com os juros, se for o caso) */
  totalCentavos: number;
};

export type ValoresBaixa = {
  /** Abate a parcela: o que falta dela inteira */
  valorCentavos: number;
  /** Juros de atraso cobrados (vão em pagamentos.mora_centavos) */
  moraCentavos: number;
  /** Juros de atraso que o dono deixou de cobrar */
  dispensadoCentavos: number;
  /** O que entra no caixa: valor + mora */
  totalCentavos: number;
};

/** "com_juros" e "simples" cobram os juros que houver na data; "sem_juros" dispensa. */
export function dispensaJuros(modo: ModoBaixa): boolean {
  return modo === "sem_juros";
}

/**
 * Quanto a baixa grava, a partir dos encargos da parcela na data do pagamento.
 * Usada no navegador só para mostrar; a Server Action chama de novo com a
 * parcela lida do banco.
 */
export function valoresBaixa(encargos: Encargos, modo: ModoBaixa): ValoresBaixa {
  const valor = encargos.emAbertoCentavos;
  const dispensar = dispensaJuros(modo);
  const mora = dispensar ? 0 : encargos.jurosCentavos;
  return {
    valorCentavos: valor,
    moraCentavos: mora,
    dispensadoCentavos: dispensar ? encargos.jurosCentavos : 0,
    totalCentavos: valor + mora,
  };
}

/**
 * Botões do cartão da Cobrança. Parcela com juros de atraso: "Recebi com juros"
 * e "Recebi sem juros". Sem juros de atraso (vence hoje, nos próximos dias, ou
 * atrasada com taxa 0%): só "Recebi". Nada em aberto: nenhum botão.
 */
export function botoesBaixa(item: { emAbertoCentavos: number; jurosCentavos: number }): BotaoBaixa[] {
  if (item.emAbertoCentavos <= 0) return [];
  if (item.jurosCentavos > 0) {
    return [
      { modo: "com_juros", rotulo: "Recebi com juros", totalCentavos: item.emAbertoCentavos + item.jurosCentavos },
      { modo: "sem_juros", rotulo: "Recebi sem juros", totalCentavos: item.emAbertoCentavos },
    ];
  }
  return [{ modo: "simples", rotulo: "Recebi", totalCentavos: item.emAbertoCentavos }];
}

/** "3ª" */
export function ordinalParcela(numero: number): string {
  return `${numero}ª`;
}
