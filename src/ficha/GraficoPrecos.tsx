import { useState } from "react";
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from "react-native";
import Svg, { Circle, Line, Path } from "react-native-svg";

import { diaMesBr, precoBr, semanaBr, unidadeCurta } from "@/lib/formato";
import { MENSAGENS } from "@/lib/mensagens";
import type { SemanaDaSerie, SerieDeProduto } from "@/lib/serie";
import { cores, fontes } from "@/tema/tokens";
import { Cartao } from "@/ui/Superficies";
import { Texto } from "@/ui/Texto";

const ALTURA = 112;
const MARGEM_VERTICAL = 14;

function descreverSemana(semana: SemanaDaSerie, unidade: string | null): string {
  const quando = semanaBr(semana.semana_inicio, semana.semana_fim);
  if (semana.estado === "preco") return `${quando}: ${precoBr(semana.valor)}${unidade ? ` ${unidade}` : ""}`;
  if (semana.estado === "sem_preco") return `${quando}: ${MENSAGENS.serie.semPreco}`;
  return `${quando}: ${MENSAGENS.serie.semPesquisa}`;
}

/**
 * Gráfico de UM produto em oito semanas. Uma série só, uma cor só, sem
 * legenda. Pontos só onde a API devolveu preço; linha só entre semanas
 * VIZINHAS com preço — a lacuna nunca é interpolada. Semana sem preço tem um
 * traço tracejado no pé do gráfico, e o toque em qualquer coluna mostra o que
 * houve nela. O eixo vertical vai do menor ao maior preço da própria série,
 * com os dois valores escritos: não é comparação com outro posto.
 */
export function GraficoPrecos({ serie }: { serie: SerieDeProduto }) {
  const [largura, setLargura] = useState(0);
  const [marcada, setMarcada] = useState<number | null>(null);

  const valores = serie.semanas.flatMap((semana) => (semana.valor === null ? [] : [semana.valor]));
  const minimo = Math.min(...valores);
  const maximo = Math.max(...valores);
  const coluna = largura / serie.semanas.length;
  const util = ALTURA - 2 * MARGEM_VERTICAL;
  const y = (valor: number) =>
    maximo === minimo ? ALTURA / 2 : MARGEM_VERTICAL + ((maximo - valor) / (maximo - minimo)) * util;
  const x = (indice: number) => coluna * indice + coluna / 2;

  const segmentos: string[] = [];
  serie.semanas.forEach((semana, indice) => {
    const anterior = serie.semanas[indice - 1];
    if (anterior && anterior.valor !== null && semana.valor !== null) {
      segmentos.push(`M${x(indice - 1)} ${y(anterior.valor)}L${x(indice)} ${y(semana.valor)}`);
    }
  });

  const unidade = unidadeCurta(serie.unidade);
  const detalhe = marcada === null ? null : serie.semanas[marcada];

  return (
    <Cartao>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Texto variante="destaque" accessibilityRole="header">
            {serie.rotulo}
          </Texto>
          <Texto variante="fonte">{serie.fonte}</Texto>
        </View>
        {valores.length > 0 ? (
          <View style={{ alignItems: "flex-end" }}>
            <Texto variante="pequeno" cor={cores.tintaSuave} style={{ fontSize: 12 }}>
              maior {precoBr(maximo)}
              {unidade ? ` ${unidade}` : ""}
            </Texto>
            <Texto variante="pequeno" cor={cores.tintaSuave} style={{ fontSize: 12 }}>
              menor {precoBr(minimo)}
              {unidade ? ` ${unidade}` : ""}
            </Texto>
          </View>
        ) : null}
      </View>

      <View onLayout={(evento: LayoutChangeEvent) => setLargura(evento.nativeEvent.layout.width)}>
        <View style={{ height: ALTURA }}>
          {largura > 0 ? (
            <Svg width={largura} height={ALTURA} style={StyleSheet.absoluteFill}>
              <Line x1={0} x2={largura} y1={ALTURA - 1} y2={ALTURA - 1} stroke={cores.linha} strokeWidth={1} />
              {marcada !== null ? (
                <Line
                  x1={x(marcada)}
                  x2={x(marcada)}
                  y1={0}
                  y2={ALTURA}
                  stroke={cores.borda}
                  strokeWidth={1}
                  strokeDasharray="3 3"
                />
              ) : null}
              {segmentos.length > 0 ? (
                <Path d={segmentos.join("")} stroke={cores.petroleo3} strokeWidth={2} fill="none" strokeLinecap="round" />
              ) : null}
              {serie.semanas.map((semana, indice) =>
                semana.valor === null ? (
                  <Line
                    key={semana.semana_inicio}
                    x1={x(indice) - 6}
                    x2={x(indice) + 6}
                    y1={ALTURA - 6}
                    y2={ALTURA - 6}
                    stroke={cores.borda}
                    strokeWidth={2}
                    strokeDasharray="3 2"
                  />
                ) : (
                  <Circle
                    key={semana.semana_inicio}
                    cx={x(indice)}
                    cy={y(semana.valor)}
                    r={marcada === indice ? 6 : 4.5}
                    fill={cores.petroleo}
                    stroke={cores.branco}
                    strokeWidth={2}
                  />
                ),
              )}
            </Svg>
          ) : null}
          {/* Colunas tocáveis: alvo maior que o ponto, e leitura por leitor de tela. */}
          <View style={[StyleSheet.absoluteFill, { flexDirection: "row" }]}>
            {serie.semanas.map((semana, indice) => (
              <Pressable
                key={semana.semana_inicio}
                accessibilityRole="button"
                accessibilityLabel={descreverSemana(semana, serie.unidade)}
                accessibilityState={{ selected: marcada === indice }}
                onPress={() => setMarcada((atual) => (atual === indice ? null : indice))}
                style={{ flex: 1 }}
              />
            ))}
          </View>
        </View>
        <View style={{ flexDirection: "row" }}>
          {serie.semanas.map((semana) => (
            <Texto
              key={semana.semana_inicio}
              variante="pequeno"
              cor={cores.tintaSuave}
              centro
              style={{ flex: 1, fontSize: 10, fontFamily: fontes.mono }}
              importantForAccessibility="no"
              accessibilityElementsHidden
            >
              {diaMesBr(semana.semana_inicio)}
            </Texto>
          ))}
        </View>
      </View>

      <Texto variante="pequeno" cor={detalhe ? cores.tinta : cores.tintaSuave} accessibilityLiveRegion="polite">
        {detalhe ? descreverSemana(detalhe, serie.unidade) : "Toque numa semana para ver o que houve nela."}
      </Texto>
    </Cartao>
  );
}
