import { StyleSheet, View } from "react-native";

import { FalhaDeConsulta } from "@/api/cliente";
import type { ContextoRegional, Declarado, Fato, HistoricoPreco, ItemContextoRegional, MediaRegional, PrecoSemanal } from "@/api/tipos";
import { CartaoPrecosDeclarados } from "@/ficha/Declarado";
import { GraficoPrecos } from "@/ficha/GraficoPrecos";
import {
  dataBr,
  nomeProprio,
  precoBr,
  rotuloFonte,
  rotuloProduto,
  semanaBr,
  unidadeCurta,
} from "@/lib/formato";
import { montarSeries, semanasAte } from "@/lib/serie";
import { MENSAGENS, mensagemDeFalha } from "@/lib/mensagens";
import { cores, fontes } from "@/tema/tokens";
import { Carregando } from "@/ui/Estados";
import { Etiqueta } from "@/ui/Etiqueta";
import { Aviso, CabecalhoSecao, Cartao, Divisor } from "@/ui/Superficies";
import { Texto } from "@/ui/Texto";

/**
 * Piso de cobertura usado SÓ quando a API não traz `cobertura_suficiente`
 * (APP-06; a API de produção ainda não o serve). Mesmo valor do portal. Quando
 * o campo vier, o juízo é o da API e este número não é consultado.
 */
const AMOSTRA_PEQUENA = 5;

/** Juízo sobre a MÉDIA, nunca sobre o posto. */
export function coberturaSuficiente(media: MediaRegional): boolean {
  return media.cobertura_suficiente ?? media.amostras >= AMOSTRA_PEQUENA;
}

function LinhaMedia({ media }: { media: MediaRegional }) {
  const onde = media.escopo === "municipio" ? `Média em ${nomeProprio(media.nome)}` : `Média no estado (${media.uf})`;
  const cobertura = `${media.amostras} ${media.amostras === 1 ? "posto" : "postos"} na semana`;
  return (
    <View style={estilos.media} accessible accessibilityLabel={`${onde}: ${precoBr(media.media)}, com base em ${cobertura}`}>
      <View style={{ flex: 1 }}>
        <Texto variante="corpo" style={{ fontSize: 14 }}>
          {onde}
        </Texto>
        <Texto variante="pequeno" cor={cores.tintaSuave} style={{ fontSize: 12 }}>
          {cobertura}
        </Texto>
      </View>
      <Texto variante="mono" style={{ fontFamily: fontes.monoForte }}>
        {precoBr(media.media)}
      </Texto>
    </View>
  );
}

function CartaoPreco({ item }: { item: ItemContextoRegional }) {
  const insuficientes = item.medias.filter((media) => !coberturaSuficiente(media));
  const menorAmostra = insuficientes.reduce((menor, media) => Math.min(menor, media.amostras), Infinity);
  return (
    <Cartao>
      <View style={estilos.topoPreco}>
        <View style={{ flex: 1 }}>
          <Texto variante="destaque" accessibilityRole="header">
            {rotuloProduto(item)}
          </Texto>
          <Texto variante="fonte">
            {rotuloFonte(item)} · {semanaBr(item.semana_inicio, item.semana_fim)}
          </Texto>
        </View>
        <Texto variante="numero" accessibilityLabel={`${precoBr(item.preco_posto)} ${item.unidade ?? ""}`}>
          {precoBr(item.preco_posto)}
          <Texto variante="pequeno" cor={cores.tintaSuave}>
            {" "}
            {unidadeCurta(item.unidade)}
          </Texto>
        </Texto>
      </View>
      {item.medias.length > 0 ? (
        <>
          <Divisor />
          <View style={{ gap: 8 }}>
            {item.medias.map((media) => (
              <LinhaMedia key={media.escopo} media={media} />
            ))}
          </View>
          {insuficientes.length > 0 ? (
            <Texto variante="pequeno" cor={cores.tintaSuave}>
              {MENSAGENS.precos.amostraPequena(menorAmostra)}
            </Texto>
          ) : null}
        </>
      ) : null}
    </Cartao>
  );
}

export interface SerieCarregada {
  itens: PrecoSemanal[];
  periodo: { semana_de: string; semana_ate: string };
}

/** Bloco do gráfico de oito semanas (APP-03), com os seus quatro estados. */
function BlocoSerie({ serie, carregando }: { serie: SerieCarregada | undefined; carregando: boolean }) {
  if (serie === undefined && carregando) return <Carregando mensagem={MENSAGENS.carregando} />;
  // Sem a rota, sem o filtro por posto ou com falha: recurso indisponível.
  if (serie === undefined) {
    return (
      <Cartao tipo="vazio">
        <Etiqueta tipo="vazia">Indisponível</Etiqueta>
        <Texto variante="corpo" style={{ fontSize: 14 }}>
          {MENSAGENS.serie.indisponivel}
        </Texto>
      </Cartao>
    );
  }
  const series = montarSeries(serie.itens, semanasAte(serie.periodo.semana_ate));
  if (series.length === 0) {
    return (
      <Cartao tipo="vazio">
        <Etiqueta tipo="vazia">{MENSAGENS.precos.semPreco.etiqueta}</Etiqueta>
        <Texto variante="corpo" style={{ fontSize: 14 }}>
          {MENSAGENS.serie.vazia}
        </Texto>
      </Cartao>
    );
  }
  return (
    <>
      {series.map((item) => (
        <GraficoPrecos key={item.produto} serie={item} />
      ))}
    </>
  );
}

/** Observação do histórico tipado (APP-04): valores estruturados, sem ler frase. */
function LinhaPrecoHistorico({ item, primeira }: { item: HistoricoPreco; primeira: boolean }) {
  const valor =
    item.valor_venda === null
      ? MENSAGENS.historico.precoSemValor
      : `${precoBr(item.valor_venda)}${item.unidade ? ` ${unidadeCurta(item.unidade)}` : ""}`;
  return (
    <View style={[estilos.fato, primeira ? null : { borderTopWidth: 1, borderTopColor: cores.linha }]}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Texto variante="corpoMedio" style={{ flex: 1, fontSize: 14 }}>
          {rotuloProduto(item)}
        </Texto>
        <Texto variante="mono">{valor}</Texto>
      </View>
      <Texto variante="fonte">
        {rotuloFonte(item)} · {semanaBr(item.semana_inicio, item.semana_fim)}
      </Texto>
    </View>
  );
}

export function SecaoPrecos({
  contexto,
  carregando,
  erro,
  fatos,
  serie,
  serieCarregando = false,
  historico,
  declarado,
}: {
  contexto: ContextoRegional | undefined;
  carregando: boolean;
  erro: unknown;
  /** Fatos `preco` da ficha: texto da API, usado só sem o histórico tipado. */
  fatos: Fato[];
  /** APP-03. `undefined` com `serieCarregando` falso = recurso indisponível. */
  serie?: SerieCarregada;
  serieCarregando?: boolean;
  /** APP-04. `undefined` = histórico tipado indisponível; volta ao texto. */
  historico?: HistoricoPreco[];
  /**
   * APP-20. Preço informado pelo posto: cartão próprio, tracejado e rotulado,
   * depois dos cartões da ANP. Nunca entra no cartão oficial, nas médias nem
   * no gráfico.
   */
  declarado?: Declarado | null;
}) {
  const precosAnteriores = fatos.filter((fato) => fato.tipo === "preco");
  const temHistorico = historico !== undefined ? historico.length > 0 : precosAnteriores.length > 0;

  return (
    <View style={{ gap: 12 }}>
      <CabecalhoSecao titulo="Preços observados na pesquisa" etiqueta="ANP · preços" />
      <Texto variante="pequeno" cor={cores.tintaSuave}>
        {MENSAGENS.precos.explicacao}
      </Texto>

      {contexto === undefined && carregando ? <Carregando mensagem={MENSAGENS.carregando} /> : null}

      {contexto === undefined && !carregando && erro ? (
        <Aviso>
          {mensagemDeFalha(erro instanceof FalhaDeConsulta ? erro.motivo : "indisponivel").corpo}
        </Aviso>
      ) : null}

      {contexto?.itens.map((item) => <CartaoPreco key={item.produto} item={item} />)}

      {contexto && contexto.itens.length === 0 ? (
        <Cartao tipo="vazio">
          <Etiqueta tipo="vazia">{MENSAGENS.precos.semPreco.etiqueta}</Etiqueta>
          <Texto variante="corpo" style={{ fontSize: 14 }}>
            {MENSAGENS.precos.semPreco.corpo}
          </Texto>
        </Cartao>
      ) : null}

      {contexto && contexto.itens.length > 0 ? <Aviso>{MENSAGENS.precos.avisoRegional}</Aviso> : null}

      {declarado ? <CartaoPrecosDeclarados declarado={declarado} /> : null}

      <View style={{ gap: 8 }}>
        <Texto variante="rotulo" accessibilityRole="header">
          {MENSAGENS.serie.titulo}
        </Texto>
        <Texto variante="pequeno" cor={cores.tintaSuave}>
          {MENSAGENS.serie.explicacao}
        </Texto>
        <BlocoSerie serie={serie} carregando={serieCarregando} />
      </View>

      {temHistorico ? (
        <View style={{ gap: 8 }}>
          <Texto variante="rotulo" accessibilityRole="header">
            Observações registradas no histórico
          </Texto>
          <Cartao style={{ paddingVertical: 4, gap: 0 }}>
            {historico !== undefined
              ? historico.map((item, indice) => (
                  <LinhaPrecoHistorico key={`${item.produto}-${item.semana_inicio}`} item={item} primeira={indice === 0} />
                ))
              : precosAnteriores.map((fato, indice) => (
                  <View
                    key={`${fato.data_validade}-${indice}`}
                    style={[estilos.fato, indice > 0 ? { borderTopWidth: 1, borderTopColor: cores.linha } : null]}
                  >
                    <Texto variante="corpo" style={{ fontSize: 14 }}>
                      {fato.descricao}
                    </Texto>
                    <Texto variante="fonte">
                      {rotuloFonte(fato)} · {dataBr(fato.data_validade)}
                    </Texto>
                  </View>
                ))}
          </Cartao>
        </View>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  topoPreco: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  media: { flexDirection: "row", alignItems: "center", gap: 8 },
  fato: { paddingVertical: 10, gap: 2 },
});
