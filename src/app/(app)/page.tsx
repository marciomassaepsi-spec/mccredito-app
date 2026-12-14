import { Calculator, ChevronRight, Download, FileText, Megaphone, UserPlus } from "lucide-react";
import Link from "next/link";

import { AvisoBanco } from "@/components/app/aviso-banco";
import { GraficoAtraso, GraficoMensal, GraficoPrevisao } from "@/components/app/graficos";
import { problemaDasConsultas } from "@/lib/acoes";
import { jurosAtrasoDiario } from "@/lib/finance";
import { formatCentavos, formatDataExtenso, formatPercentual, hojeISO } from "@/lib/format";
import { lerTodas } from "@/lib/paginar";
import { calcularIndicadores, preverRecebimentos, ultimosMeses } from "@/lib/painel";
import { carregarJurosDosPerdoados } from "@/lib/perdao-dados";
import { requireUser } from "@/lib/supabase/server";
import { ehVenda, resumir } from "@/lib/vendas";
import { carregarVendas } from "@/lib/vendas-dados";

const ATALHOS = [
  { href: "/cobranca", rotulo: "Cobrança de hoje", Icone: Megaphone },
  { href: "/calculadora", rotulo: "Simular empréstimo", Icone: Calculator },
  { href: "/clientes/novo", rotulo: "Novo cliente", Icone: UserPlus },
  { href: "/emprestimos", rotulo: "Empréstimos", Icone: FileText },
] as const;

function Indicador({ rotulo, valor, detalhe, tom }: { rotulo: string; valor: string; detalhe?: string; tom?: "atraso" }) {
  return (
    <div className="grid content-start gap-0.5 rounded-2xl border bg-card p-4">
      <p className="text-sm font-bold text-muted-foreground">{rotulo}</p>
      <p className={`font-heading text-[clamp(1.1rem,5.4vw,1.5rem)] font-black whitespace-nowrap ${tom === "atraso" ? "text-late" : ""}`}>{valor}</p>
      {detalhe && <p className="num text-xs text-muted-foreground">{detalhe}</p>}
    </div>
  );
}

export default async function InicioPage() {
  const { supabase } = await requireUser();
  const hoje = hojeISO();
  const meses = ultimosMeses(hoje, 6);
  const inicio = meses[0].inicio;
  const fim = meses[meses.length - 1].fim;

  const mesAtualJanela = meses[meses.length - 1];
  // Lidas de página em página: o Supabase corta cada consulta em 1000 linhas
  // sem avisar, e a carteira saía somando só uma parte das parcelas.
  const [ativos, abertas, previstas, pagamentos, { data: config, error: erroConfig }, vendasMes, perdoados] = await Promise.all([
    lerTodas((de, ate) => supabase.from("emprestimos").select("valor_centavos").eq("status", "ativo").order("id").range(de, ate)),
    lerTodas((de, ate) =>
      supabase
        .from("parcelas")
        .select("vencimento, valor_centavos, pago_centavos, emprestimos!inner(status)")
        .in("status", ["a_vencer", "paga_parcial"])
        .eq("emprestimos.status", "ativo")
        .order("id")
        .range(de, ate),
    ),
    lerTodas((de, ate) =>
      supabase
        .from("parcelas")
        .select("vencimento, valor_centavos")
        .neq("status", "cancelada")
        .gte("vencimento", inicio)
        .lte("vencimento", fim)
        .order("id")
        .range(de, ate),
    ),
    lerTodas((de, ate) =>
      supabase
        .from("pagamentos")
        .select("id, pago_em, valor_centavos, multa_centavos, mora_centavos, desconto_centavos, parcelas(valor_centavos, juros_centavos)")
        .eq("estornado", false)
        .gte("pago_em", inicio)
        .lte("pago_em", fim)
        .order("id")
        .range(de, ate),
    ),
    supabase.from("configuracoes").select("limite_contratos_ativos, juros_atraso_dia_percentual").maybeSingle(),
    carregarVendas(supabase, mesAtualJanela.inicio, mesAtualJanela.fim),
    // Empréstimos quitados com perdão: juros só do que passou do valor emprestado
    carregarJurosDosPerdoados(supabase),
  ]);
  const vendas = resumir(vendasMes.emprestimos.filter(ehVenda));
  const problema = problemaDasConsultas([ativos.error, abertas.error, previstas.error, pagamentos.error, erroConfig, vendasMes.erro, perdoados.erro]);

  const ind = calcularIndicadores({
    hoje,
    abertas: abertas.data,
    previstas: previstas.data,
    pagamentos: pagamentos.data.map((p) => ({ ...p, juros_perdao_centavos: perdoados.juros.get(p.id) })),
    valoresAtivos: ativos.data.map((a) => a.valor_centavos),
    jurosDiario: jurosAtrasoDiario(config?.juros_atraso_dia_percentual),
  });
  // Mesma lista de parcelas em aberto da carteira: a previsão fecha com o topo
  const previsao = preverRecebimentos({ hoje, abertas: abertas.data, meses: 6 });
  const limite = config?.limite_contratos_ativos ?? 150;
  const mesAtual = meses[meses.length - 1].rotulo;
  const uso = ind.contratosAtivos / limite;

  return (
    <div className="grid gap-5">
      <section>
        <p className="text-sm font-bold text-gold-ink">{formatDataExtenso()}</p>
        <h1 className="text-3xl font-black italic text-brand-deep">Painel</h1>
      </section>

      <AvisoBanco problema={problema} />

      <section className="rounded-2xl bg-brand-deep p-5 text-white">
        <p className="text-sm font-bold text-white/75">Falta receber da carteira ativa</p>
        <p className="font-heading text-[clamp(2rem,10.5vw,3rem)] leading-tight font-black whitespace-nowrap">{formatCentavos(ind.carteiraCentavos)}</p>
        <p className="text-xs text-white/70">Só o que falta pagar das parcelas em aberto, sem juros de atraso. O que já foi recebido não entra.</p>
        <p className="mt-1 text-sm text-white/85">
          {ind.atrasadoCentavos > 0
            ? `${formatCentavos(ind.atrasadoCentavos)} atrasado, com juros de atraso · ${formatPercentual(ind.inadimplencia, 1)} da carteira`
            : "Nada atrasado"}
        </p>
      </section>

      <section className="grid grid-cols-2 gap-3">
        <Indicador
          rotulo={`Recebido em ${mesAtual}`}
          valor={formatCentavos(ind.recebidoMesCentavos)}
          detalhe={`previsto ${formatCentavos(ind.previstoMesCentavos)}`}
        />
        <Indicador rotulo="Juros recebidos no mês" valor={formatCentavos(ind.jurosMesCentavos)} detalhe="com juros de atraso, sem descontos" />
        <Indicador
          rotulo="Inadimplência"
          valor={formatPercentual(ind.inadimplencia, 1)}
          detalhe={`${formatCentavos(ind.atrasadoCentavos)} em atraso, com ${formatCentavos(ind.jurosAtrasoCentavos)} de juros`}
          tom={ind.inadimplencia >= 0.1 ? "atraso" : undefined}
        />
        <Indicador rotulo="Ticket médio" valor={formatCentavos(ind.ticketMedioCentavos)} detalhe="valor emprestado por contrato ativo" />
      </section>

      <Link
        href="/vendas"
        className="grid grid-cols-[1fr_auto] items-center gap-3 rounded-2xl border bg-card p-4 outline-none hover:border-primary focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <span className="grid gap-0.5">
          <span className="text-sm font-bold text-muted-foreground">Vendido em {mesAtual}</span>
          <span className="font-heading text-[clamp(1.1rem,5.4vw,1.5rem)] font-black whitespace-nowrap">{formatCentavos(vendas.emprestadoCentavos)}</span>
          <span className="num text-xs text-muted-foreground">
            {vendas.contratos} {vendas.contratos === 1 ? "contrato" : "contratos"} · {formatCentavos(vendas.jurosCentavos)} de juros
          </span>
          <span className="text-sm font-bold text-primary">Ver vendas mês a mês</span>
        </span>
        <ChevronRight className="size-6 text-primary" aria-hidden />
      </Link>

      <section className="rounded-2xl border bg-card p-4">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-sm font-bold text-muted-foreground">Contratos ativos</p>
          <p className="font-heading text-xl font-black">
            {ind.contratosAtivos} <span className="text-sm text-muted-foreground">de {limite}</span>
          </p>
        </div>
        <div
          className="mt-2 h-2.5 overflow-hidden rounded-full bg-secondary"
          role="meter"
          aria-valuemin={0}
          aria-valuemax={limite}
          aria-valuenow={ind.contratosAtivos}
          aria-label="Contratos ativos"
        >
          <div
            className={`h-full rounded-full ${uso >= 0.95 ? "bg-late" : uso >= 0.8 ? "bg-gold" : "bg-primary"}`}
            style={{ width: `${Math.min(100, uso * 100)}%` }}
          />
        </div>
        {uso >= 0.8 && (
          <p className="mt-2 text-xs font-semibold text-gold-ink">
            Perto do limite. Ele pode ser alterado nas Configurações.
          </p>
        )}
      </section>

      <GraficoMensal meses={ind.serie} />
      <GraficoPrevisao
        meses={previsao.meses}
        depoisCentavos={previsao.depoisCentavos}
        depoisParcelas={previsao.depoisParcelas}
        atrasoCentavos={previsao.atrasoCentavos}
        atrasoParcelas={previsao.atrasoParcelas}
        totalCentavos={previsao.totalCentavos}
      />
      <GraficoAtraso faixas={ind.faixas} />

      <section className="grid grid-cols-2 gap-3">
        {ATALHOS.map(({ href, rotulo, Icone }) => (
          <Link
            key={rotulo}
            href={href}
            className="flex min-h-24 flex-col justify-between rounded-2xl border bg-card p-4 font-bold outline-none hover:border-primary focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Icone className="size-6 text-primary" aria-hidden />
            {rotulo}
          </Link>
        ))}
      </section>

      <Link href="/configuracoes/exportar" className="flex items-center justify-center gap-2 py-2 text-sm font-bold text-primary">
        <Download className="size-4" aria-hidden /> Exportar planilhas e fazer backup
      </Link>
    </div>
  );
}
