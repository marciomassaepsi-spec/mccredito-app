"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import type { EstadoForm } from "@/components/app/form";
import { errosDoZod, falha, lerFormulario, mensagemDoBanco } from "@/lib/acoes";
import { aplicarPerdao, contaPerdao } from "@/lib/finance";
import { hojeISO, parseReaisParaCentavos } from "@/lib/format";
import { requireUser } from "@/lib/supabase/server";
import { atualizarTelas } from "@/lib/telas";

const perdaoSchema = z.object({
  emprestimo_id: z.string().uuid(),
  recebido: z.string().default(""),
  pago_em: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Escolha a data.")
    .refine((d) => d <= hojeISO(), "Não pode ser uma data futura."),
  forma: z.enum(["pix", "dinheiro", "transferencia", "outro"], { error: "Escolha a forma de pagamento." }),
  motivo: z.string().trim().min(3, "Escreva o motivo, ex.: falecimento do cliente.").max(500, "Até 500 letras."),
  /** O que a tela mostrou: se mudou (um pagamento entrou agora), o dono confere de novo */
  em_aberto_visto: z.coerce.number().int(),
  sugerido_visto: z.coerce.number().int(),
});

/**
 * Quitar com perdão de juros. Tudo é recalculado aqui com as parcelas e os
 * pagamentos de agora; a função quitar_com_perdao confere de novo no banco.
 */
export async function quitarComPerdao(_anterior: EstadoForm, formData: FormData): Promise<EstadoForm> {
  const valores = lerFormulario(formData);
  const dados = perdaoSchema.safeParse(valores);
  if (!dados.success) return falha(valores, "Confira os campos destacados.", errosDoZod(dados.error));
  const d = dados.data;

  const { supabase } = await requireUser();
  const { data: e } = await supabase
    .from("emprestimos")
    .select(
      "id, status, valor_centavos, liberado_em, parcelas(valor_centavos, pago_centavos, status, pagamentos(valor_centavos, multa_centavos, mora_centavos, desconto_centavos, estornado))",
    )
    .eq("id", d.emprestimo_id)
    .maybeSingle();
  if (!e) return falha(valores, "Empréstimo não encontrado.");
  if (e.status !== "ativo") return falha(valores, "Só dá para quitar com perdão um empréstimo ativo.");
  if (d.pago_em < e.liberado_em) {
    return falha(valores, "Confira os campos destacados.", { pago_em: "Não pode ser antes da data do empréstimo." });
  }

  const conta = contaPerdao(e.valor_centavos, e.parcelas);
  if (conta.emAbertoCentavos !== d.em_aberto_visto || conta.sugeridoCentavos !== d.sugerido_visto) {
    return falha(valores, "Os valores do empréstimo mudaram enquanto você conferia (talvez um pagamento entrou agora). Atualize a tela e confira.");
  }
  const r = aplicarPerdao(conta, d.recebido.trim() === "" ? null : parseReaisParaCentavos(d.recebido));
  if (!r.ok) return falha(valores, r.erro, { recebido: r.erro });

  const { error } = await supabase.rpc("quitar_com_perdao", {
    p_emprestimo: e.id,
    p_recebido: r.recebidoCentavos,
    p_pago_em: d.pago_em,
    p_forma: d.forma,
    p_motivo: d.motivo,
  });
  if (error) return falha(valores, mensagemDoBanco(error));
  atualizarTelas();
  redirect(`/emprestimos/${e.id}?ok=perdao`);
}
