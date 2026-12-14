"use client";

import { useState } from "react";

import { formatCentavos } from "@/lib/format";
import { marcasEixo } from "@/lib/painel";
import { cn } from "cn";

/** "R$ 12,5 mil" para os eixos, onde o valor completo não cabe */
function compacto(centavos: number) {
  const reais = centavos / 100;
  if (reais >= 1000) return `${(reais / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`;
  return reais.toLocaleString("pt-BR", { maximumFractionDigits: 0 });
}

type Mes = { chave: string; rotulo: string; previsto: number; recebido: number };

const COR_PREVISTO = "var(--gold)";
const COR_RECEBIDO = "var(--primary)";

/**
 * Colunas agrupadas: previsto (dourado) e recebido (verde) por mês.
 * Um eixo só, legenda sempre visível, dica ao passar o dedo ou o mouse em cada
 * mês e a tabela com todos os números logo abaixo.
 */
export function GraficoMensal({ meses }: { meses: Mes[] }) {
  const [ativo, setAtivo] = useState<number | null>(null);
  const maximo = Math.max(...meses.flatMap((m) => [m.previsto, m.recebido]), 0);
  const marcas = marcasEixo(maximo);
  const topo = marcas[marcas.length - 1] || 1;
  const altura = (v: number) => `${(v / topo) * 100}%`;

  return (
    <figure className="grid gap-3 rounded-2xl border bg-card p-4">
      <figcaption className="grid gap-2">
        <h2 className="text-lg font-extrabold">Recebimentos por mês</h2>
        <div className="flex gap-4 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <i className="size-3 rounded-[3px]" style={{ background: COR_PREVISTO }} aria-hidden /> Previsto
          </span>
          <span className="flex items-center gap-1.5">
            <i className="size-3 rounded-[3px]" style={{ background: COR_RECEBIDO }} aria-hidden /> Recebido
          </span>
        </div>
      </figcaption>

      <div className="relative mt-4 grid grid-cols-[auto_1fr] gap-x-2">
        {/* eixo Y */}
        <div className="num relative h-44 text-right text-[11px] text-muted-foreground" aria-hidden>
          {marcas.map((m) => (
            <span key={m} className="absolute right-0 -translate-y-1/2 whitespace-nowrap" style={{ bottom: altura(m) }}>
              {compacto(m)}
            </span>
          ))}
          <span className="invisible block">{compacto(topo)}</span>
        </div>

        <div className="relative h-44">
          {marcas.map((m) => (
            <div key={m} className="absolute inset-x-0 border-t border-border" style={{ bottom: altura(m) }} aria-hidden />
          ))}
          <div className="absolute inset-0 flex items-stretch">
            {meses.map((m, i) => (
              <div
                key={m.chave}
                tabIndex={0}
                role="img"
                aria-label={`${m.rotulo}: previsto ${formatCentavos(m.previsto)}, recebido ${formatCentavos(m.recebido)}`}
                onPointerEnter={() => setAtivo(i)}
                onPointerLeave={() => setAtivo(null)}
                onFocus={() => setAtivo(i)}
                onBlur={() => setAtivo(null)}
                className={cn(
                  "relative flex flex-1 items-end justify-center gap-[2px] rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                  ativo === i && "bg-muted/60",
                )}
              >
                <span className="w-full max-w-[18px] rounded-t-[4px]" style={{ height: altura(m.previsto), background: COR_PREVISTO, minHeight: m.previsto ? 2 : 0 }} />
                <span className="w-full max-w-[18px] rounded-t-[4px]" style={{ height: altura(m.recebido), background: COR_RECEBIDO, minHeight: m.recebido ? 2 : 0 }} />
              </div>
            ))}
          </div>

          {ativo !== null && (
            <div
              role="status"
              className="pointer-events-none absolute -top-2 z-10 min-w-36 rounded-xl border bg-popover px-3 py-2 text-sm shadow-md"
              style={{
                left: `${((ativo + 0.5) / meses.length) * 100}%`,
                transform: `translate(${ativo < meses.length / 2 ? "-20%" : "-80%"}, -100%)`,
              }}
            >
              <p className="text-xs font-bold text-muted-foreground">{meses[ativo].rotulo}</p>
              <p className="flex items-center gap-2 whitespace-nowrap">
                <i className="h-0.5 w-3 rounded" style={{ background: COR_RECEBIDO }} aria-hidden />
                <b className="num">{formatCentavos(meses[ativo].recebido)}</b>
                <span className="text-muted-foreground">recebido</span>
              </p>
              <p className="flex items-center gap-2 whitespace-nowrap">
                <i className="h-0.5 w-3 rounded" style={{ background: COR_PREVISTO }} aria-hidden />
                <b className="num">{formatCentavos(meses[ativo].previsto)}</b>
                <span className="text-muted-foreground">previsto</span>
              </p>
            </div>
          )}
        </div>

        <span aria-hidden />
        <div className="flex pt-1.5 text-[11px] text-muted-foreground" aria-hidden>
          {meses.map((m) => (
            <span key={m.chave} className="flex-1 text-center">
              {m.rotulo}
            </span>
          ))}
        </div>
      </div>

      <details className="text-sm">
        <summary className="cursor-pointer font-bold text-primary">Ver os números</summary>
        <table className="num mt-2 w-full">
          <thead>
            <tr className="border-b text-xs text-muted-foreground">
              <th className="py-1.5 text-left font-bold">Mês</th>
              <th className="py-1.5 text-right font-bold">Previsto</th>
              <th className="py-1.5 text-right font-bold">Recebido</th>
            </tr>
          </thead>
          <tbody>
            {meses.map((m) => (
              <tr key={m.chave} className="border-b last:border-b-0">
                <td className="py-1.5">{m.rotulo}</td>
                <td className="py-1.5 text-right">{formatCentavos(m.previsto)}</td>
                <td className="py-1.5 text-right font-bold">{formatCentavos(m.recebido)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

type MesPrevisto = { chave: string; rotulo: string; centavos: number; parcelas: number };

const COR_A_RECEBER = "var(--gold)";

const qtdParcelas = (n: number) => `${n} ${n === 1 ? "parcela" : "parcelas"}`;

/**
 * Colunas de uma série só: quanto há para receber em cada um dos próximos
 * meses, pelo vencimento, sem juros de atraso. O primeiro é o mês atual
 * (destacado), só com o que ainda vai vencer. Embaixo, o resumo que fecha com
 * a carteira: meses + depois da janela + em atraso.
 */
export function GraficoPrevisao({
  meses,
  depoisCentavos,
  depoisParcelas,
  atrasoCentavos,
  atrasoParcelas,
  totalCentavos,
}: {
  meses: MesPrevisto[];
  depoisCentavos: number;
  depoisParcelas: number;
  atrasoCentavos: number;
  atrasoParcelas: number;
  totalCentavos: number;
}) {
  const [ativo, setAtivo] = useState<number | null>(null);
  const maximo = Math.max(...meses.map((m) => m.centavos), 0);
  const marcas = marcasEixo(maximo);
  const topo = marcas[marcas.length - 1] || 1;
  const altura = (v: number) => `${(v / topo) * 100}%`;
  const janela = meses.reduce((s, m) => s + m.centavos, 0);
  const janelaParcelas = meses.reduce((s, m) => s + m.parcelas, 0);
  const ultimo = meses[meses.length - 1]?.rotulo ?? "";
  const m = ativo !== null ? meses[ativo] : null;

  return (
    <figure className="grid gap-3 rounded-2xl border bg-card p-4">
      <figcaption className="grid gap-2">
        <h2 className="text-lg font-extrabold">Previsão dos próximos {meses.length} meses</h2>
        <p className="text-sm text-muted-foreground">
          O que falta receber das parcelas em aberto, pelo mês de vencimento, sem juros de atraso. O mês atual conta só o que ainda vai vencer.
        </p>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <i className="size-3 rounded-[3px]" style={{ background: COR_A_RECEBER }} aria-hidden /> A receber
          </span>
          <span className="flex items-center gap-1.5">
            <i className="size-3 rounded-[3px] border border-border bg-muted" aria-hidden /> Mês atual
          </span>
        </div>
      </figcaption>

      <div className="relative mt-4 grid grid-cols-[auto_1fr] gap-x-2">
        <div className="num relative h-44 text-right text-[11px] text-muted-foreground" aria-hidden>
          {marcas.map((v) => (
            <span key={v} className="absolute right-0 -translate-y-1/2 whitespace-nowrap" style={{ bottom: altura(v) }}>
              {compacto(v)}
            </span>
          ))}
          <span className="invisible block">{compacto(topo)}</span>
        </div>

        <div className="relative h-44">
          {marcas.map((v) => (
            <div key={v} className="absolute inset-x-0 border-t border-border" style={{ bottom: altura(v) }} aria-hidden />
          ))}
          <div className="absolute inset-0 flex items-stretch">
            {meses.map((mes, i) => (
              <div
                key={mes.chave}
                tabIndex={0}
                role="img"
                aria-label={`${mes.rotulo}${i === 0 ? " (mês atual, o que ainda vai vencer)" : ""}: ${formatCentavos(mes.centavos)} a receber em ${qtdParcelas(mes.parcelas)}`}
                onPointerEnter={() => setAtivo(i)}
                onPointerLeave={() => setAtivo(null)}
                onFocus={() => setAtivo(i)}
                onBlur={() => setAtivo(null)}
                className={cn(
                  "relative flex flex-1 items-end justify-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                  i === 0 && "bg-muted/60",
                  ativo === i && "bg-muted",
                )}
              >
                <span
                  className="w-full max-w-[26px] rounded-t-[4px]"
                  style={{ height: altura(mes.centavos), background: COR_A_RECEBER, minHeight: mes.centavos ? 2 : 0 }}
                />
              </div>
            ))}
          </div>

          {m && ativo !== null && (
            <div
              role="status"
              className="pointer-events-none absolute -top-2 z-10 min-w-36 rounded-xl border bg-popover px-3 py-2 text-sm shadow-md"
              style={{
                left: `${((ativo + 0.5) / meses.length) * 100}%`,
                transform: `translate(${ativo < meses.length / 2 ? "-20%" : "-80%"}, -100%)`,
              }}
            >
              <p className="text-xs font-bold text-muted-foreground">
                {m.rotulo}
                {ativo === 0 ? " · mês atual" : ""}
              </p>
              <p className="flex items-center gap-2 whitespace-nowrap">
                <i className="size-2.5 rounded-[2px]" style={{ background: COR_A_RECEBER }} aria-hidden />
                <b className="num">{formatCentavos(m.centavos)}</b>
                <span className="text-muted-foreground">a receber</span>
              </p>
              <p className="num text-xs whitespace-nowrap text-muted-foreground">
                {m.parcelas === 0 ? "nenhuma parcela vence" : `${qtdParcelas(m.parcelas)} ${m.parcelas === 1 ? "vence" : "vencem"}`}
                {ativo === 0 && m.parcelas > 0 ? " até o fim do mês" : ""}
              </p>
            </div>
          )}
        </div>

        <span aria-hidden />
        <div className="flex pt-1.5 text-[11px] leading-tight text-muted-foreground" aria-hidden>
          {meses.map((mes, i) => (
            <span key={mes.chave} className={cn("flex flex-1 flex-col items-center", i === 0 && "font-bold text-foreground")}>
              <span>{mes.rotulo}</span>
              <span className="num text-[10px] font-normal text-muted-foreground">{mes.parcelas} parc.</span>
            </span>
          ))}
        </div>
      </div>

      <dl className="num grid gap-2 border-t pt-3 text-sm">
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-muted-foreground">
            Nos próximos {meses.length} meses
            <span className="block text-xs">{qtdParcelas(janelaParcelas)}</span>
          </dt>
          <dd className="font-bold whitespace-nowrap">{formatCentavos(janela)}</dd>
        </div>
        {depoisCentavos > 0 && (
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-muted-foreground">
              Depois de {ultimo}
              <span className="block text-xs">{qtdParcelas(depoisParcelas)}</span>
            </dt>
            <dd className="font-bold whitespace-nowrap">{formatCentavos(depoisCentavos)}</dd>
          </div>
        )}
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-muted-foreground">
            Em atraso (fora da previsão)
            <span className="block text-xs">{qtdParcelas(atrasoParcelas)}, sem juros de atraso</span>
          </dt>
          <dd className={cn("font-bold whitespace-nowrap", atrasoCentavos > 0 && "text-late")}>{formatCentavos(atrasoCentavos)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-3 border-t pt-1.5">
          <dt className="font-bold">Falta receber da carteira ativa</dt>
          <dd className="font-black whitespace-nowrap">{formatCentavos(totalCentavos)}</dd>
        </div>
      </dl>

      <details className="text-sm">
        <summary className="cursor-pointer font-bold text-primary">Ver os números</summary>
        <table className="num mt-2 w-full">
          <thead>
            <tr className="border-b text-xs text-muted-foreground">
              <th className="py-1.5 text-left font-bold">Mês</th>
              <th className="py-1.5 text-right font-bold">Parcelas</th>
              <th className="py-1.5 text-right font-bold">A receber</th>
            </tr>
          </thead>
          <tbody>
            {meses.map((mes, i) => (
              <tr key={mes.chave} className="border-b last:border-b-0">
                <td className={cn("py-1.5", i === 0 && "font-bold")}>
                  {mes.rotulo}
                  {i === 0 && <span className="font-normal text-muted-foreground"> (atual)</span>}
                </td>
                <td className="py-1.5 text-right">{mes.parcelas}</td>
                <td className="py-1.5 text-right font-bold">{formatCentavos(mes.centavos)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2">
              <td className="py-1.5 font-bold">Total</td>
              <td className="py-1.5 text-right font-bold">{janelaParcelas}</td>
              <td className="py-1.5 text-right font-black">{formatCentavos(janela)}</td>
            </tr>
          </tfoot>
        </table>
      </details>
    </figure>
  );
}

type Faixa = { rotulo: string; centavos: number; parcelas: number };

/** Barras horizontais, uma série só: quanto está atrasado em cada faixa de dias. */
export function GraficoAtraso({ faixas }: { faixas: Faixa[] }) {
  const maximo = Math.max(...faixas.map((f) => f.centavos), 1);
  const total = faixas.reduce((s, f) => s + f.centavos, 0);
  return (
    <figure className="grid gap-3 rounded-2xl border bg-card p-4">
      <figcaption>
        <h2 className="text-lg font-extrabold">Atrasos por faixa de dias</h2>
        <p className="num text-sm text-muted-foreground">
          {total > 0 ? `${formatCentavos(total)} em atraso, já com os juros de atraso` : "Nenhuma parcela atrasada."}
        </p>
      </figcaption>
      {total > 0 && (
        <ul className="grid gap-2.5">
          {faixas.map((f) => (
            <li
              key={f.rotulo}
              className="grid grid-cols-[6.5rem_1fr] items-center gap-3 text-sm"
              title={`${f.rotulo}: ${formatCentavos(f.centavos)} em ${f.parcelas} ${f.parcelas === 1 ? "parcela" : "parcelas"}`}
            >
              <span className="text-muted-foreground">{f.rotulo}</span>
              <span className="flex min-w-0 items-center gap-2">
                <span
                  className="h-4 rounded-r-[4px] bg-late"
                  style={{ width: `${(f.centavos / maximo) * 72}%`, minWidth: f.centavos ? 2 : 0 }}
                  aria-hidden
                />
                <span className="num shrink-0 font-bold">
                  {formatCentavos(f.centavos)}
                  {f.parcelas > 0 && <span className="font-normal text-muted-foreground"> · {f.parcelas}</span>}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}

type MesVenda = { chave: string; rotulo: string; emprestado: number; juros: number; contratos: number };

const COR_EMPRESTADO = "var(--primary)";
const COR_JUROS = "var(--gold)";

/**
 * Colunas empilhadas por mês: valor emprestado (verde, embaixo) + juros do
 * contrato (dourado, em cima) = total a receber daquelas vendas. Um eixo só,
 * legenda sempre visível, dica ao passar o dedo ou o mouse, e cada mês é um
 * link que abre os contratos daquele mês.
 */
export function GraficoVendas({ meses, selecionado, hrefMes }: { meses: MesVenda[]; selecionado: string | null; hrefMes: string }) {
  const [ativo, setAtivo] = useState<number | null>(null);
  const maximo = Math.max(...meses.map((m) => m.emprestado + m.juros), 0);
  const marcas = marcasEixo(maximo);
  const topo = marcas[marcas.length - 1] || 1;
  const altura = (v: number) => `${(v / topo) * 100}%`;
  // Com muitos meses, o rótulo de baixo mostra só alguns, para não encavalar
  const passoRotulo = meses.length > 12 ? 3 : meses.length > 8 ? 2 : 1;
  const m = ativo !== null ? meses[ativo] : null;

  return (
    <figure className="grid gap-3 rounded-2xl border bg-card p-4">
      <figcaption className="grid gap-2">
        <h2 className="text-lg font-extrabold">Vendas por mês</h2>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <i className="size-3 rounded-[3px]" style={{ background: COR_EMPRESTADO }} aria-hidden /> Emprestado
          </span>
          <span className="flex items-center gap-1.5">
            <i className="size-3 rounded-[3px]" style={{ background: COR_JUROS }} aria-hidden /> Juros do contrato
          </span>
        </div>
      </figcaption>

      <div className="relative mt-4 grid grid-cols-[auto_1fr] gap-x-2">
        <div className="num relative h-52 text-right text-[11px] text-muted-foreground" aria-hidden>
          {marcas.map((v) => (
            <span key={v} className="absolute right-0 -translate-y-1/2 whitespace-nowrap" style={{ bottom: altura(v) }}>
              {compacto(v)}
            </span>
          ))}
          <span className="invisible block">{compacto(topo)}</span>
        </div>

        <div className="relative h-52">
          {marcas.map((v) => (
            <div key={v} className="absolute inset-x-0 border-t border-border" style={{ bottom: altura(v) }} aria-hidden />
          ))}
          <div className="absolute inset-0 flex items-stretch">
            {meses.map((mes, i) => {
              const total = mes.emprestado + mes.juros;
              return (
                <a
                  key={mes.chave}
                  href={`${hrefMes}${mes.chave}#mes`}
                  aria-label={`${mes.rotulo}: emprestado ${formatCentavos(mes.emprestado)}, juros ${formatCentavos(mes.juros)}, ${mes.contratos} contratos. Ver os contratos do mês.`}
                  aria-current={selecionado === mes.chave ? "true" : undefined}
                  onPointerEnter={() => setAtivo(i)}
                  onPointerLeave={() => setAtivo(null)}
                  onFocus={() => setAtivo(i)}
                  onBlur={() => setAtivo(null)}
                  className={cn(
                    "relative flex flex-1 flex-col items-center justify-end rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                    (ativo === i || selecionado === mes.chave) && "bg-muted/70",
                  )}
                >
                  {total > 0 && (
                    <span className="flex w-full max-w-[22px] flex-col gap-[2px]" style={{ height: altura(total) }}>
                      {mes.juros > 0 && (
                        <span className="w-full rounded-t-[4px]" style={{ flexGrow: mes.juros, flexBasis: 0, minHeight: 2, background: COR_JUROS }} />
                      )}
                      <span
                        className={cn("w-full", mes.juros > 0 ? "" : "rounded-t-[4px]")}
                        style={{ flexGrow: mes.emprestado, flexBasis: 0, minHeight: 2, background: COR_EMPRESTADO }}
                      />
                    </span>
                  )}
                </a>
              );
            })}
          </div>

          {m && ativo !== null && (
            <div
              role="status"
              className="pointer-events-none absolute -top-2 z-10 min-w-40 rounded-xl border bg-popover px-3 py-2 text-sm shadow-md"
              style={{
                left: `${((ativo + 0.5) / meses.length) * 100}%`,
                transform: `translate(${ativo < meses.length / 2 ? "-15%" : "-85%"}, -100%)`,
              }}
            >
              <p className="text-xs font-bold text-muted-foreground">
                {m.rotulo} · {m.contratos} {m.contratos === 1 ? "contrato" : "contratos"}
              </p>
              <p className="flex items-center gap-2 whitespace-nowrap">
                <i className="size-2.5 rounded-[2px]" style={{ background: COR_EMPRESTADO }} aria-hidden />
                <b className="num">{formatCentavos(m.emprestado)}</b>
                <span className="text-muted-foreground">emprestado</span>
              </p>
              <p className="flex items-center gap-2 whitespace-nowrap">
                <i className="size-2.5 rounded-[2px]" style={{ background: COR_JUROS }} aria-hidden />
                <b className="num">{formatCentavos(m.juros)}</b>
                <span className="text-muted-foreground">de juros</span>
              </p>
              <p className="num mt-0.5 border-t pt-0.5 whitespace-nowrap text-muted-foreground">
                total <b className="text-foreground">{formatCentavos(m.emprestado + m.juros)}</b>
              </p>
            </div>
          )}
        </div>

        <span aria-hidden />
        <div className="flex pt-1.5 text-[11px] text-muted-foreground" aria-hidden>
          {meses.map((mes, i) => (
            <span key={mes.chave} className={cn("flex-1 text-center", selecionado === mes.chave && "font-bold text-foreground")}>
              {i % passoRotulo === (meses.length - 1) % passoRotulo ? (passoRotulo > 1 ? mes.rotulo.slice(0, 3) : mes.rotulo) : ""}
            </span>
          ))}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">Toque num mês para ver os contratos.</p>
    </figure>
  );
}
