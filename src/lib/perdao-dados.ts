import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { bancoDesatualizado } from "./acoes";
import { jurosPorPagamentoPerdoado } from "./finance";
import { recebidoDoPagamento } from "./pagamentos";
import { lerTodas } from "./paginar";
import type { Database } from "./supabase/database.types";

/** Dados do perdão de um empréstimo quitado com perdão de juros. */
export type Perdao = {
  id: string;
  valor_centavos: number;
  perdoado_em: string;
  perdao_centavos: number;
  perdao_motivo: string;
};

/**
 * Empréstimos quitados com perdão de juros, por id. Se o banco ainda não tem a
 * migration do perdão, não existe nenhum: devolve vazio, sem erro.
 */
export async function carregarPerdoes(supabase: SupabaseClient<Database>): Promise<{ perdoes: Map<string, Perdao>; erro: "falha" | null }> {
  const { data, error } = await lerTodas((de, ate) =>
    supabase
      .from("emprestimos")
      .select("id, valor_centavos, perdoado_em, perdao_centavos, perdao_motivo")
      .not("perdoado_em", "is", null)
      .order("id")
      .range(de, ate),
  );
  if (error) return { perdoes: new Map(), erro: bancoDesatualizado(error) ? null : "falha" };
  const perdoes = new Map<string, Perdao>();
  for (const e of data) {
    if (e.perdoado_em === null) continue;
    perdoes.set(e.id, {
      id: e.id,
      valor_centavos: e.valor_centavos,
      perdoado_em: e.perdoado_em,
      perdao_centavos: e.perdao_centavos ?? 0,
      perdao_motivo: e.perdao_motivo ?? "",
    });
  }
  return { perdoes, erro: null };
}

/**
 * Juros de cada pagamento (por id do pagamento) dos empréstimos quitados com
 * perdão: o recebido primeiro devolve o valor emprestado, só o que passa é
 * juros (lib/finance/perdao.ts). O Painel usa no lugar da proporção da parcela.
 */
export async function carregarJurosDosPerdoados(
  supabase: SupabaseClient<Database>,
): Promise<{ juros: Map<string, number>; erro: "falha" | null }> {
  const { data, error } = await lerTodas((de, ate) =>
    supabase
      .from("emprestimos")
      .select("id, valor_centavos, parcelas(pagamentos(id, pago_em, criado_em, valor_centavos, multa_centavos, mora_centavos, desconto_centavos, estornado))")
      .not("perdoado_em", "is", null)
      .order("id")
      .range(de, ate),
  );
  const juros = new Map<string, number>();
  if (error) return { juros, erro: bancoDesatualizado(error) ? null : "falha" };
  for (const e of data) {
    const pagamentos = e.parcelas
      .flatMap((p) => p.pagamentos)
      .filter((p) => !p.estornado)
      .map((p) => ({ id: p.id, pago_em: p.pago_em, criado_em: p.criado_em, recebidoCentavos: recebidoDoPagamento(p) }));
    for (const [id, j] of jurosPorPagamentoPerdoado(e.valor_centavos, pagamentos)) juros.set(id, j);
  }
  return { juros, erro: null };
}
