"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { dentroDoHorario, type ItemCobranca } from "@/lib/cobranca";

import { BaixaDialogo, type PedidoBaixa } from "./baixa-dialogo";
import { CartaoCobranca } from "./cartao-cobranca";

type Props = {
  grupos: Array<{ titulo: string; itens: Array<{ item: ItemCobranca; mensagem: string }> }>;
  chavePix: string;
  inicio: string;
  fim: string;
  noHorarioInicial: boolean;
  hoje: string;
  /** Juros de atraso por dia, em decimal (1% = 0.01) */
  jurosDiario: number;
};

/** A checagem do horário roda no celular e se atualiza a cada minuto. */
export function Fila({ grupos, chavePix, inicio, fim, noHorarioInicial, hoje, jurosDiario }: Props) {
  const [noHorario, setNoHorario] = useState(noHorarioInicial);
  // A confirmação da baixa fica aqui, fora dos cartões: depois de gravar, o
  // cartão some da fila, mas o diálogo e o aviso de sucesso continuam
  const [pedido, setPedido] = useState<PedidoBaixa | null>(null);
  const [aberto, setAberto] = useState(false);
  const focoReserva = useRef<HTMLDivElement>(null);
  const abrir = useCallback((p: Omit<PedidoBaixa, "vez">) => {
    setPedido((anterior) => ({ ...p, vez: (anterior?.vez ?? 0) + 1 }));
    setAberto(true);
  }, []);
  const fechar = useCallback(() => setAberto(false), []);
  useEffect(() => {
    const checar = () => setNoHorario(dentroDoHorario(new Date(), inicio, fim));
    checar();
    const t = setInterval(checar, 60_000);
    return () => clearInterval(t);
  }, [inicio, fim]);

  const horario = `${inicio.slice(0, 5)} às ${fim.slice(0, 5)}`;

  return (
    <div ref={focoReserva} tabIndex={-1} className="grid gap-6 outline-none">
      {!noHorario && (
        <p role="status" className="rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-accent-foreground">
          Fora do horário de cobrança ({horario}). Os botões de WhatsApp voltam a funcionar no horário. Você pode mudar
          isso nas Configurações.
        </p>
      )}
      {grupos.map((g) =>
        g.itens.length === 0 ? null : (
          <section key={g.titulo} className="grid gap-3">
            <h2 className="text-lg font-extrabold">
              {g.titulo} <span className="text-muted-foreground">({g.itens.length})</span>
            </h2>
            {g.itens.map(({ item, mensagem }) => (
              <CartaoCobranca
                key={item.parcela.id}
                item={item}
                mensagem={mensagem}
                chavePix={chavePix}
                noHorario={noHorario}
                horario={horario}
                hoje={hoje}
                abrirBaixa={abrir}
              />
            ))}
          </section>
        ),
      )}
      <BaixaDialogo pedido={pedido} aberto={aberto} fechar={fechar} hoje={hoje} jurosDiario={jurosDiario} focoReserva={focoReserva} />
    </div>
  );
}
