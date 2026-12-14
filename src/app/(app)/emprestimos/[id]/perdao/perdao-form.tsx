"use client";

import { useState } from "react";

import { AreaTexto, BotaoEnviar, Campo, Entrada, MensagemForm, Selecao, useAcaoSemReset } from "@/components/app/form";
import { Button } from "@/components/ui/button";
import { aplicarPerdao, type ContaPerdao } from "@/lib/finance";
import { centavosParaTexto, formatCentavos, formatData, parseReaisParaCentavos } from "@/lib/format";

import { quitarComPerdao } from "./actions";

type Props = {
  emprestimoId: string;
  conta: ContaPerdao;
  parcelasEmAberto: number;
  hoje: string;
  liberadoEm: string;
};

const FORMAS = { pix: "PIX", dinheiro: "Dinheiro", transferencia: "Transferência", outro: "Outro" } as const;
type Forma = keyof typeof FORMAS;

function Linha({ rotulo, valor, forte, detalhe }: { rotulo: string; valor: string; forte?: boolean; detalhe?: string }) {
  return (
    <div className="grid gap-0.5">
      <div className="flex items-baseline justify-between gap-3">
        <dt className="text-white/80">{rotulo}</dt>
        <dd className={`text-right font-bold whitespace-nowrap ${forte ? "text-lg text-white" : "text-[#f0d45a]"}`}>{valor}</dd>
      </div>
      {detalhe && <p className="text-xs text-white/65">{detalhe}</p>}
    </div>
  );
}

export function PerdaoForm({ emprestimoId, conta, parcelasEmAberto, hoje, liberadoEm }: Props) {
  const { estado, aoEnviar, enviando } = useAcaoSemReset(quitarComPerdao);
  const [recebido, setRecebido] = useState(centavosParaTexto(conta.sugeridoCentavos));
  const [data, setData] = useState(hoje);
  const [forma, setForma] = useState<Forma>("pix");
  const [motivo, setMotivo] = useState("");
  const [revisando, setRevisando] = useState(false);
  const [tentou, setTentou] = useState(false);
  const [entendi, setEntendi] = useState(false);

  const r = aplicarPerdao(conta, recebido.trim() === "" ? null : parseReaisParaCentavos(recebido));
  const erros: Record<string, string | undefined> = {
    recebido: r.ok ? undefined : r.erro,
    pago_em: /^\d{4}-\d{2}-\d{2}$/.test(data) && data >= liberadoEm && data <= hoje ? undefined : `Entre ${formatData(liberadoEm)} e hoje.`,
    motivo: motivo.trim().length >= 3 ? undefined : "Escreva o motivo, ex.: falecimento do cliente.",
  };
  const camposOk = Object.values(erros).every((e) => !e);
  const erro = (campo: string) => estado.erros[campo] ?? (tentou ? erros[campo] : undefined);

  return (
    <form onSubmit={aoEnviar} className="grid gap-5" noValidate>
      <input type="hidden" name="emprestimo_id" value={emprestimoId} />
      <input type="hidden" name="em_aberto_visto" value={conta.emAbertoCentavos} />
      <input type="hidden" name="sugerido_visto" value={conta.sugeridoCentavos} />

      {/* Os campos ficam montados mesmo na revisão, para irem junto no envio */}
      <div className={revisando ? "hidden" : "grid gap-4"}>
        <section className="grid gap-2 rounded-2xl bg-brand-deep p-5 text-white">
          <p className="text-sm font-bold text-white/75">Sugerido para receber agora</p>
          <p className="num font-heading text-[clamp(2rem,10vw,2.75rem)] leading-tight font-black">{formatCentavos(conta.sugeridoCentavos)}</p>
          <dl className="num grid gap-1.5 border-t border-white/15 pt-3 text-sm">
            <Linha rotulo="Valor emprestado" valor={formatCentavos(conta.valorEmprestadoCentavos)} />
            <Linha
              rotulo="Já pago das parcelas"
              valor={`− ${formatCentavos(conta.jaPagoCentavos)}`}
              detalhe={
                conta.jurosAtrasoPagosCentavos > 0
                  ? `Os ${formatCentavos(conta.jurosAtrasoPagosCentavos)} de juros de atraso já pagos não descontam.`
                  : "Sem juros de atraso."
              }
            />
            <Linha
              rotulo="Em aberto nas parcelas"
              valor={formatCentavos(conta.emAbertoCentavos)}
              detalhe={`${parcelasEmAberto} ${parcelasEmAberto === 1 ? "parcela" : "parcelas"}, com os juros do contrato`}
            />
          </dl>
          {conta.sugeridoCentavos === 0 && (
            <p className="rounded-xl bg-white/10 px-3 py-2 text-sm">
              O cliente já pagou o valor emprestado ou mais. Não há o que receber: o contrato fecha com o que falta perdoado.
            </p>
          )}
        </section>

        <Campo
          id="recebido"
          rotulo="Valor a receber agora (R$)"
          erro={erro("recebido")}
          dica={`Pode ser menos, até 0 (perdão total), mas não mais que ${formatCentavos(conta.sugeridoCentavos)}.`}
        >
          <Entrada
            id="recebido"
            name="recebido"
            inputMode="decimal"
            value={recebido}
            onChange={(ev) => setRecebido(ev.target.value)}
            erro={erro("recebido")}
          />
        </Campo>
        <div className="-mt-2 flex flex-wrap gap-x-4 gap-y-1">
          {recebido !== centavosParaTexto(conta.sugeridoCentavos) && (
            <button type="button" className="text-sm font-bold text-primary" onClick={() => setRecebido(centavosParaTexto(conta.sugeridoCentavos))}>
              Usar o sugerido
            </button>
          )}
          {conta.sugeridoCentavos > 0 && recebido !== "0,00" && (
            <button type="button" className="text-sm font-bold text-primary" onClick={() => setRecebido("0,00")}>
              Perdoar tudo (receber R$ 0,00)
            </button>
          )}
        </div>

        <div className="grid gap-1 rounded-2xl border bg-card p-4" aria-live="polite">
          <p className="text-sm font-bold text-muted-foreground">Fica perdoado</p>
          <p className="num font-heading text-2xl font-black">{r.ok ? formatCentavos(r.perdoadoCentavos) : "—"}</p>
          <p className="num text-sm text-muted-foreground">
            {r.ok
              ? `em aberto ${formatCentavos(conta.emAbertoCentavos)} − recebido ${formatCentavos(r.recebidoCentavos)}: juros e saldo que não vão ser recebidos`
              : "Digite o valor a receber para ver a conta."}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Campo id="pago_em" rotulo="Data" erro={erro("pago_em")}>
            <Entrada id="pago_em" name="pago_em" type="date" min={liberadoEm} max={hoje} value={data} onChange={(ev) => setData(ev.target.value)} erro={erro("pago_em")} />
          </Campo>
          <Campo id="forma" rotulo="Forma" erro={erro("forma")}>
            <Selecao id="forma" name="forma" value={forma} onChange={(ev) => setForma(ev.target.value as Forma)}>
              {(Object.keys(FORMAS) as Forma[]).map((f) => (
                <option key={f} value={f}>
                  {FORMAS[f]}
                </option>
              ))}
            </Selecao>
          </Campo>
        </div>

        <Campo id="motivo" rotulo="Motivo" erro={erro("motivo")} dica="Obrigatório. Vai nas observações do empréstimo.">
          <AreaTexto
            id="motivo"
            name="motivo"
            maxLength={500}
            value={motivo}
            onChange={(ev) => setMotivo(ev.target.value)}
            placeholder="Ex.: Falecimento do cliente"
            className="min-h-16"
            erro={erro("motivo")}
          />
        </Campo>

        <MensagemForm estado={estado} />
        <Button
          type="button"
          className="h-12 text-base font-bold"
          onClick={() => {
            setTentou(true);
            if (!camposOk) return;
            setEntendi(false);
            setRevisando(true);
            window.scrollTo({ top: 0 });
          }}
        >
          Revisar quitação com perdão
        </Button>
      </div>

      {revisando && r.ok && (
        <div className="grid gap-4">
          <section className="grid gap-3 rounded-2xl bg-brand-deep p-5 text-white">
            <p className="text-sm font-bold text-white/75">Confira antes de salvar</p>
            <div className="rounded-xl bg-gold px-4 py-3 text-[#2b2300]">
              <p className="text-sm font-bold">Você recebe agora</p>
              <p className="num font-heading text-[clamp(1.75rem,9vw,2.25rem)] leading-tight font-black">{formatCentavos(r.recebidoCentavos)}</p>
            </div>
            <dl className="num grid gap-1.5 border-t border-white/15 pt-3 text-sm">
              <Linha rotulo="Valor emprestado" valor={formatCentavos(conta.valorEmprestadoCentavos)} />
              <Linha rotulo="Já pago das parcelas" valor={formatCentavos(conta.jaPagoCentavos)} />
              <Linha rotulo="Sugerido" valor={formatCentavos(conta.sugeridoCentavos)} />
              <Linha rotulo="Fica perdoado" valor={formatCentavos(r.perdoadoCentavos)} forte />
              <Linha rotulo="Data" valor={formatData(data)} />
              {r.recebidoCentavos > 0 && <Linha rotulo="Forma" valor={FORMAS[forma]} />}
              <Linha rotulo="Motivo" valor={motivo.trim()} />
            </dl>
          </section>

          <p className="rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-accent-foreground">
            O empréstimo fica quitado com perdão.{" "}
            {parcelasEmAberto === 1 ? "A parcela em aberto deixa" : `As ${parcelasEmAberto} parcelas em aberto deixam`} de ser cobradas
            {r.recebidoCentavos > 0 ? `, e os ${formatCentavos(r.recebidoCentavos)} entram como recebidos, sem juros` : ""}. Os juros
            perdoados não contam no Painel nem em Vendas. Isso não pode ser desfeito, e os pagamentos deste empréstimo não poderão
            mais ser estornados.
          </p>

          <label className="flex items-start gap-3 rounded-xl border-2 border-gold bg-card p-3">
            <input type="checkbox" checked={entendi} onChange={(ev) => setEntendi(ev.target.checked)} className="mt-1 size-5 shrink-0 accent-primary" />
            <span className="text-sm font-semibold">
              Confirmo que vou receber {formatCentavos(r.recebidoCentavos)} e perdoar {formatCentavos(r.perdoadoCentavos)}.
            </span>
          </label>

          <MensagemForm estado={estado} />
          <div className="grid gap-2 sm:grid-cols-2">
            {entendi ? (
              <BotaoEnviar pendente={enviando} enviando="Quitando…">
                Confirmar quitação com perdão
              </BotaoEnviar>
            ) : (
              <Button type="button" disabled className="h-12 text-base font-bold">
                Confirmar quitação com perdão
              </Button>
            )}
            <Button type="button" variant="outline" className="h-12 text-base font-bold" onClick={() => setRevisando(false)}>
              Voltar e alterar
            </Button>
          </div>
        </div>
      )}
    </form>
  );
}
