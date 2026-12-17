/**
 * Série de preços de UM posto em oito semanas ANP (APP-03).
 *
 * O app não calcula preço nem preenche semana: cada casa da série é a
 * observação que a API devolveu para aquela semana, ou uma LACUNA. Há dois
 * tipos de lacuna, e eles não se confundem na tela:
 *
 * - `sem_pesquisa`: a API não tem linha para a semana (o posto não foi
 *   pesquisado — a cobertura do SLP é parcial por desenho);
 * - `sem_preco`: a fonte publicou a observação sem preço de venda.
 *
 * Nenhuma das duas é zero, e o gráfico nunca liga pontos através delas.
 */
import type { PrecoSemanal } from "@/api/tipos";
import { rotuloFonte, rotuloProduto, somarDias } from "@/lib/formato";

export const SEMANAS_DA_SERIE = 8;

export type EstadoSemana = "preco" | "sem_preco" | "sem_pesquisa";

export interface SemanaDaSerie {
  semana_inicio: string;
  /** Fim EXCLUSIVO (domingo seguinte), como no contrato. */
  semana_fim: string;
  estado: EstadoSemana;
  valor: number | null;
}

export interface SerieDeProduto {
  produto: string;
  rotulo: string;
  unidade: string | null;
  fonte: string;
  semanas: SemanaDaSerie[];
}

/** Domingo de início da semana ANP que contém a data (`AAAA-MM-DD`). */
export function domingoDaSemana(iso: string): string {
  const data = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  data.setUTCDate(data.getUTCDate() - data.getUTCDay());
  return data.toISOString().slice(0, 10);
}

/** Os domingos das `quantidade` semanas que terminam na semana de `referencia`. */
export function semanasAte(referencia: string, quantidade = SEMANAS_DA_SERIE): string[] {
  const ultimo = domingoDaSemana(referencia);
  const semanas: string[] = [];
  for (let i = quantidade - 1; i >= 0; i -= 1) semanas.push(somarDias(ultimo, -7 * i) as string);
  return semanas;
}

/** Período pedido à API: do primeiro ao último domingo, inclusive. */
export function periodoDaSerie(referencia: string): { semana_de: string; semana_ate: string } {
  const semanas = semanasAte(referencia);
  return { semana_de: semanas[0] as string, semana_ate: semanas[semanas.length - 1] as string };
}

export function montarSeries(observacoes: PrecoSemanal[], domingos: string[]): SerieDeProduto[] {
  const porProduto = new Map<string, PrecoSemanal[]>();
  for (const obs of observacoes) {
    const lista = porProduto.get(obs.produto) ?? [];
    lista.push(obs);
    porProduto.set(obs.produto, lista);
  }

  const series: SerieDeProduto[] = [];
  for (const [produto, lista] of porProduto) {
    const primeira = lista[0] as PrecoSemanal;
    const semanas = domingos.map((domingo): SemanaDaSerie => {
      const obs = lista.find((item) => item.semana_inicio.slice(0, 10) === domingo);
      const fim = obs?.semana_fim ?? (somarDias(domingo, 7) as string);
      if (!obs) return { semana_inicio: domingo, semana_fim: fim, estado: "sem_pesquisa", valor: null };
      if (obs.valor_venda === null) return { semana_inicio: domingo, semana_fim: fim, estado: "sem_preco", valor: null };
      return { semana_inicio: domingo, semana_fim: fim, estado: "preco", valor: obs.valor_venda };
    });
    // Produto cujas observações caem todas fora das oito semanas não vira série vazia.
    if (semanas.every((semana) => semana.estado === "sem_pesquisa")) continue;
    series.push({
      produto,
      rotulo: rotuloProduto(primeira),
      unidade: lista.find((item) => item.unidade)?.unidade ?? null,
      fonte: rotuloFonte(primeira),
      semanas,
    });
  }
  // Ordem estável pelo nome exibido: a lista não é ordenada por preço.
  return series.sort((a, b) => a.rotulo.localeCompare(b.rotulo, "pt-BR"));
}
