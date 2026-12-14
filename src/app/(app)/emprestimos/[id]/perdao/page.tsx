import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { contaPerdao } from "@/lib/finance";
import { hojeISO } from "@/lib/format";
import { requireUser } from "@/lib/supabase/server";

import { PerdaoForm } from "./perdao-form";

export const metadata: Metadata = { title: "Quitar com perdão de juros" };

export default async function PerdaoPage({ params }: PageProps<"/emprestimos/[id]/perdao">) {
  const { id } = await params;
  const { supabase } = await requireUser();
  const { data: e } = await supabase
    .from("emprestimos")
    .select(
      "id, status, valor_centavos, liberado_em, clientes(nome), parcelas(valor_centavos, pago_centavos, status, pagamentos(valor_centavos, multa_centavos, mora_centavos, desconto_centavos, estornado))",
    )
    .eq("id", id)
    .maybeSingle();
  if (!e) notFound();

  const abertas = e.parcelas.filter((p) => p.status === "a_vencer" || p.status === "paga_parcial").length;
  const conta = contaPerdao(e.valor_centavos, e.parcelas);

  return (
    <div className="grid gap-5">
      <section className="grid gap-1">
        <Link href={`/emprestimos/${e.id}`} className="text-sm font-bold text-primary">
          ← Voltar ao empréstimo
        </Link>
        <h1 className="text-3xl font-black italic text-brand-deep">Quitar com perdão de juros</h1>
        <p className="text-muted-foreground">
          {e.clientes?.nome}. Para casos como o falecimento do cliente: você recebe só o que falta do valor emprestado (ou
          menos) e o contrato fecha. Os juros que não vierem ficam perdoados e não entram nos seus números.
        </p>
      </section>
      {e.status !== "ativo" || abertas === 0 ? (
        <p className="rounded-2xl border border-dashed bg-card px-4 py-8 text-center text-muted-foreground">
          Só dá para quitar com perdão um empréstimo ativo com parcelas em aberto.
        </p>
      ) : (
        <PerdaoForm emprestimoId={e.id} conta={conta} parcelasEmAberto={abertas} hoje={hojeISO()} liberadoEm={e.liberado_em} />
      )}
    </div>
  );
}
