"use client";

import { Dialog } from "@base-ui/react/dialog";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Campo, Entrada, MensagemForm, Selecao, useAcaoSemReset } from "@/components/app/form";
import { Button } from "@/components/ui/button";
import { botoesBaixa, ordinalParcela, valoresBaixa, type ModoBaixa } from "@/lib/baixa-rapida";
import type { ItemCobranca } from "@/lib/cobranca";
import { formatCentavos } from "@/lib/format";
import { encargosNaData } from "@/lib/pagamentos";

import { baixaRapida } from "../emprestimos/pagamentos-actions";

export type PedidoBaixa = {
  item: ItemCobranca;
  modo: ModoBaixa;
  /** Botão que abriu: o foco volta para ele ao cancelar */
  gatilho: HTMLElement | null;
  /** Conta as aberturas: cada uma começa com os campos padrão e sem erro antigo */
  vez: number;
};

const TITULO: Record<ModoBaixa, string> = {
  com_juros: "Recebi com juros",
  sem_juros: "Recebi sem juros",
  simples: "Recebi",
};

type Props = {
  /** O último pedido fica guardado depois de fechar, para o diálogo sair com o conteúdo */
  pedido: PedidoBaixa | null;
  aberto: boolean;
  fechar: () => void;
  hoje: string;
  /** Juros de atraso por dia, em decimal (1% = 0.01) */
  jurosDiario: number;
  /** Para onde vai o foco quando o cartão some depois da baixa */
  focoReserva: React.RefObject<HTMLElement | null>;
};

/** Confirmação da baixa rápida: um só diálogo para a fila toda. */
export function BaixaDialogo({ pedido, aberto, fechar, hoje, jurosDiario, focoReserva }: Props) {
  return (
    <Dialog.Root open={aberto && pedido !== null} onOpenChange={(abrir) => !abrir && fechar()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/45 transition-opacity data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
        <Dialog.Popup
          finalFocus={() => (pedido?.gatilho?.isConnected ? pedido.gatilho : focoReserva.current)}
          className="fixed inset-x-0 bottom-0 z-50 mx-auto grid max-h-[92dvh] w-full max-w-md gap-4 overflow-y-auto rounded-t-3xl bg-background p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl outline-none transition-transform data-[ending-style]:translate-y-full data-[starting-style]:translate-y-full sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 sm:rounded-3xl"
        >
          {pedido && <Conteudo key={pedido.vez} pedido={pedido} fechar={fechar} hoje={hoje} jurosDiario={jurosDiario} />}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Conteudo({ pedido, fechar, hoje, jurosDiario }: { pedido: PedidoBaixa; fechar: () => void; hoje: string; jurosDiario: number }) {
  const { item, modo } = pedido;
  const { estado, aoEnviar, enviando } = useAcaoSemReset(baixaRapida);
  const [data, setData] = useState(hoje);
  const avisado = useRef(false);

  // Só para mostrar; o servidor recalcula tudo a partir da parcela no banco
  const encargos = encargosNaData(item.parcela, data && data <= hoje ? data : hoje, jurosDiario);
  const v = valoresBaixa(encargos, modo);
  const e = estado.erros;

  useEffect(() => {
    if (estado.ok && !avisado.current) {
      avisado.current = true;
      toast.success(estado.mensagem ?? "Pagamento registrado");
      fechar();
    }
  }, [estado, fechar]);

  return (
    <form onSubmit={aoEnviar} className="grid gap-4" noValidate>
      <input type="hidden" name="emprestimo_id" value={item.emprestimoId} />
      <input type="hidden" name="parcela_id" value={item.parcela.id} />
      <input type="hidden" name="modo" value={modo} />
      <input type="hidden" name="esperado" value={v.totalCentavos} />

      <div className="grid gap-1">
        <Dialog.Title className="text-xl font-black italic text-brand-deep">{TITULO[modo]}</Dialog.Title>
        <Dialog.Description className="text-sm text-muted-foreground">
          <span className="font-bold break-words text-foreground">{item.cliente.nome}</span>
          <span className="num">
            {" "}
            · parcela {ordinalParcela(item.parcela.numero)} de {item.totalParcelas}
          </span>
        </Dialog.Description>
      </div>

      <section className="grid gap-1 rounded-2xl bg-brand-deep p-4 text-white" aria-live="polite">
        <p className="text-sm font-bold text-white/75">Valor recebido</p>
        <p className="num font-heading text-3xl font-black">{formatCentavos(v.totalCentavos)}</p>
        {v.moraCentavos > 0 && (
          <p className="num text-sm text-white/80">
            parcela {formatCentavos(v.valorCentavos)} + juros de atraso {formatCentavos(v.moraCentavos)} · {encargos.diasAtraso}{" "}
            {encargos.diasAtraso === 1 ? "dia" : "dias"}
          </p>
        )}
        {modo === "sem_juros" && v.dispensadoCentavos > 0 && (
          <p className="num text-sm font-bold text-[#f0d45a]">juros de {formatCentavos(v.dispensadoCentavos)} dispensados</p>
        )}
        <p className="text-xs text-white/70">A parcela fica paga.</p>
      </section>

      <div className="grid grid-cols-2 gap-3">
        <Campo id="baixa-forma" rotulo="Forma" erro={e.forma}>
          <Selecao id="baixa-forma" name="forma" defaultValue={estado.valores.forma ?? "pix"} erro={e.forma}>
            <option value="pix">PIX</option>
            <option value="dinheiro">Dinheiro</option>
            <option value="transferencia">Transferência</option>
            <option value="outro">Outro</option>
          </Selecao>
        </Campo>
        <Campo id="baixa-data" rotulo="Data" erro={e.pago_em}>
          <Entrada id="baixa-data" name="pago_em" type="date" max={hoje} value={data} onChange={(ev) => setData(ev.target.value)} erro={e.pago_em} />
        </Campo>
      </div>

      <MensagemForm estado={estado.ok ? { ...estado, mensagem: null } : estado} />

      <div className="grid gap-2">
        <Button type="submit" disabled={enviando || estado.ok} className="h-12 text-base font-bold">
          {enviando ? "Registrando…" : "Confirmar pagamento"}
        </Button>
        <Dialog.Close render={<Button type="button" variant="outline" className="h-12 text-base font-bold" />}>Cancelar</Dialog.Close>
      </div>
    </form>
  );
}

/** Botões de baixa rápida do cartão, conforme a situação da parcela. */
export function BotoesBaixa({ item, abrir }: { item: ItemCobranca; abrir: (pedido: Omit<PedidoBaixa, "vez">) => void }) {
  const botoes = botoesBaixa(item);
  if (botoes.length === 0) return null;
  return (
    <div className={botoes.length === 2 ? "grid grid-cols-2 gap-2" : "grid"}>
      {botoes.map((b, i) => (
        <Button
          key={b.modo}
          type="button"
          variant={i === 0 ? "default" : "outline"}
          onClick={(ev) => abrir({ item, modo: b.modo, gatilho: ev.currentTarget })}
          className="h-auto min-h-12 flex-col gap-0 py-1.5 text-sm leading-tight font-bold whitespace-normal"
        >
          <span>{b.rotulo}</span>
          <span className="num text-xs font-semibold opacity-85">{formatCentavos(b.totalCentavos)}</span>
        </Button>
      ))}
    </div>
  );
}
