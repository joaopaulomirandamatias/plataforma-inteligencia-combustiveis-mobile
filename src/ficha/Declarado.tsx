/**
 * O que o PRÓPRIO POSTO informou (APP-20) e as manifestações dele sobre fatos
 * da ficha (APP-21).
 *
 * Regras de exibição (gate G4: declaração não pode parecer fato oficial):
 *
 * - Todo bloco declarado usa o cartão tracejado e a etiqueta `declarado`
 *   (lápis), com o rótulo de origem que a API manda e a data da declaração.
 * - Promoção usa a etiqueta `promocao` (megafone) com o rótulo "Publicidade".
 * - Preço informado pelo posto fica num cartão próprio; o preço da ANP, quando
 *   aparece ao lado, fica noutro cartão com a etiqueta `oficial`. Nenhum
 *   número é calculado entre os dois.
 * - Texto do posto é texto puro: vai para `<Texto>` como veio, sem
 *   interpretação de marcação.
 */
import { router } from "expo-router";
import { View } from "react-native";

import type { ContextoRegional, Declarado, Fato, Manifestacao, Posto, PrecoDeclarado } from "@/api/tipos";
import { dataBr, precoBr, rotuloFonte, rotuloProduto, semanaBr, unidadeCurta } from "@/lib/formato";
import { MENSAGENS } from "@/lib/mensagens";
import { cores } from "@/tema/tokens";
import { Etiqueta } from "@/ui/Etiqueta";
import { Aviso, CabecalhoSecao, Cartao, Divisor, LinhaNavegacao } from "@/ui/Superficies";
import { Texto } from "@/ui/Texto";

/* -------------------------------------------------------------------------- */
/* Contraditório                                                               */
/* -------------------------------------------------------------------------- */

const ROTULOS_DE_TIPO: Record<string, string> = {
  cadastro: "atualização de cadastro",
  pmqc: "coleta de qualidade",
  preco: "preço observado",
  autuacao: "registro de fiscalização",
  "aferição": "registro de aferição",
};

const ROTULOS_DE_SECAO: Record<string, string> = {
  qualidade_combustivel: "qualidade do combustível (ANP · PMQC)",
  situacao_cadastral: "situação no cadastro da ANP",
  localizacao: "localização do posto",
  cadastro: "cadastro da ANP",
};

/** Descreve `fato_ref` para leitura. Nada é inferido além do que a referência diz. */
export function descreverFatoRef(ref: string): string {
  const [secao = "", tipo, data] = ref.split(":");
  if (secao === "fatos_recentes") {
    const oQue = (tipo && ROTULOS_DE_TIPO[tipo]) || "registro oficial";
    return data ? `${oQue} de ${dataBr(data)}` : oQue;
  }
  return ROTULOS_DE_SECAO[secao] ?? "item desta ficha";
}

/** Referência de um fato da ficha, na forma do contrato. */
export function refDoFato(fato: Pick<Fato, "tipo" | "data_validade">): string {
  return `fatos_recentes:${fato.tipo}:${fato.data_validade.slice(0, 10)}`;
}

export function manifestacoesDoFato(posto: Pick<Posto, "contraditorio">, fato: Fato): Manifestacao[] {
  const ref = refDoFato(fato);
  return (posto.contraditorio ?? []).filter((m) => m.fato_ref === ref);
}

export function manifestacoesDaSecao(posto: Pick<Posto, "contraditorio">, secao: string): Manifestacao[] {
  return (posto.contraditorio ?? []).filter((m) => m.fato_ref === secao || m.fato_ref.startsWith(`${secao}:`));
}

export function CartaoManifestacao({ item, mostrarAlvo = false }: { item: Manifestacao; mostrarAlvo?: boolean }) {
  const emRevisao = item.estado === "em_revisao";
  return (
    <Cartao tipo="declarado" accessibilityLabel={`${item.rotulo}. ${mostrarAlvo ? MENSAGENS.manifestacao.sobre(descreverFatoRef(item.fato_ref)) : ""}`}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        <Etiqueta tipo="declarado">{item.rotulo}</Etiqueta>
        {emRevisao ? <Etiqueta tipo="neutra">{MENSAGENS.manifestacao.emRevisao}</Etiqueta> : null}
      </View>
      {mostrarAlvo ? (
        <Texto variante="pequenoForte">{MENSAGENS.manifestacao.sobre(descreverFatoRef(item.fato_ref))}</Texto>
      ) : null}
      {item.manifestacao ? (
        <Texto variante="corpo" style={{ fontSize: 14 }}>
          {item.manifestacao}
        </Texto>
      ) : null}
      <Texto variante="pequeno" cor={cores.tintaSuave}>
        {item.aviso ?? (emRevisao ? MENSAGENS.manifestacao.emRevisaoPadrao : MENSAGENS.manifestacao.respondidoPadrao)}
      </Texto>
      <Texto variante="fonte">{MENSAGENS.manifestacao.desde(dataBr(item.data))}</Texto>
    </Cartao>
  );
}

/** Manifestações junto do fato referido: logo abaixo dele, nunca no lugar dele. */
export function ManifestacoesJunto({ itens }: { itens: Manifestacao[] }) {
  if (itens.length === 0) return null;
  return (
    <View style={{ gap: 8, marginTop: 6 }}>
      {itens.map((item, indice) => (
        <CartaoManifestacao key={`${item.fato_ref}-${item.data}-${indice}`} item={item} />
      ))}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Preço informado pelo posto                                                  */
/* -------------------------------------------------------------------------- */

function LinhaPrecoDeclarado({ preco, primeira }: { preco: PrecoDeclarado; primeira: boolean }) {
  return (
    <View style={[{ paddingVertical: 8, gap: 2 }, primeira ? null : { borderTopWidth: 1, borderTopColor: cores.linha }]}>
      <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-end" }}>
        <Texto variante="corpoMedio" style={{ flex: 1, fontSize: 14 }}>
          {preco.produto}
        </Texto>
        <Texto variante="mono">
          {precoBr(preco.valor)} {preco.unidade}
        </Texto>
      </View>
      {preco.forma_pagamento ? (
        <Texto variante="pequeno" cor={cores.tintaSuave}>
          {MENSAGENS.doPosto.formaDoPreco(preco.forma_pagamento)}
        </Texto>
      ) : null}
      <Texto variante="pequeno" cor={cores.tintaSuave}>
        {MENSAGENS.doPosto.vigencia(dataBr(preco.inicio), preco.fim ? dataBr(preco.fim) : null)}
      </Texto>
      <Texto variante="fonte">{MENSAGENS.doPosto.declaradoEm(dataBr(preco.declarado_em))}</Texto>
    </View>
  );
}

/** Cartão do preço declarado. Sempre separado do cartão oficial. */
export function CartaoPrecosDeclarados({ declarado }: { declarado: Declarado }) {
  if (declarado.precos.length === 0) return null;
  return (
    <Cartao tipo="declarado" testID="precos-declarados">
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Texto variante="rotulo" accessibilityRole="header" style={{ flex: 1 }}>
          {MENSAGENS.doPosto.precos}
        </Texto>
        <Etiqueta tipo="declarado">{declarado.rotulo}</Etiqueta>
      </View>
      <Texto variante="pequeno" cor={cores.tintaSuave}>
        {MENSAGENS.doPosto.precosAviso}
      </Texto>
      <View>
        {declarado.precos.map((preco, indice) => (
          <LinhaPrecoDeclarado key={`${preco.produto}-${preco.inicio}-${indice}`} preco={preco} primeira={indice === 0} />
        ))}
      </View>
    </Cartao>
  );
}

/** O preço da ANP ao lado, num cartão oficial próprio. Nada é comparado por conta. */
function CartaoPrecoAnpAoLado({ contexto }: { contexto: ContextoRegional | undefined }) {
  if (contexto === undefined) return null;
  return (
    <Cartao testID="precos-anp-ao-lado">
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Texto variante="rotulo" accessibilityRole="header" style={{ flex: 1 }}>
          {MENSAGENS.doPosto.precoAnp}
        </Texto>
        <Etiqueta tipo="oficial">ANP · preços</Etiqueta>
      </View>
      {contexto.itens.length === 0 ? (
        <Texto variante="pequeno" cor={cores.tintaSuave}>
          {MENSAGENS.doPosto.semPrecoAnp}
        </Texto>
      ) : (
        contexto.itens.map((item, indice) => (
          <View key={item.produto} style={[{ gap: 2, paddingVertical: 6 }, indice > 0 ? { borderTopWidth: 1, borderTopColor: cores.linha } : null]}>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Texto variante="corpoMedio" style={{ flex: 1, fontSize: 14 }}>
                {rotuloProduto(item)}
              </Texto>
              <Texto variante="mono">
                {precoBr(item.preco_posto)} {unidadeCurta(item.unidade)}
              </Texto>
            </View>
            <Texto variante="fonte">
              {rotuloFonte(item)} · {semanaBr(item.semana_inicio, item.semana_fim)}
            </Texto>
          </View>
        ))
      )}
      <Texto variante="pequeno" cor={cores.tintaSuave}>
        {MENSAGENS.doPosto.precoAnpAviso}
      </Texto>
    </Cartao>
  );
}

/* -------------------------------------------------------------------------- */
/* Aba "Do posto"                                                              */
/* -------------------------------------------------------------------------- */

function TituloDeclarado({ titulo, rotulo }: { titulo: string; rotulo: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <Texto variante="rotulo" accessibilityRole="header" style={{ flex: 1 }}>
        {titulo}
      </Texto>
      <Etiqueta tipo="declarado">{rotulo}</Etiqueta>
    </View>
  );
}

function ConteudoDeclarado({ declarado, contexto }: { declarado: Declarado; contexto: ContextoRegional | undefined }) {
  const { rotulo } = declarado;
  return (
    <>
      <Aviso icone="lapis">{declarado.aviso}</Aviso>
      <Texto variante="fonte">{MENSAGENS.doPosto.publicadoEm(dataBr(declarado.publicado_em))}</Texto>

      {declarado.horario.length > 0 ? (
        <Cartao tipo="declarado">
          <TituloDeclarado titulo={MENSAGENS.doPosto.horario} rotulo={rotulo} />
          {declarado.horario.map((h, indice) => (
            <View key={`${h.dias.join("-")}-${indice}`} style={{ gap: 2 }}>
              {indice > 0 ? <Divisor /> : null}
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Texto variante="corpoMedio" style={{ flex: 1, fontSize: 14 }}>
                  {h.dias.join(", ")}
                </Texto>
                <Texto variante="mono">
                  {h.abre} às {h.fecha}
                </Texto>
              </View>
              {h.excecoes.length > 0 ? (
                <Texto variante="pequeno" cor={cores.tintaSuave}>
                  {MENSAGENS.doPosto.excecoes}: {h.excecoes.join("; ")}
                </Texto>
              ) : null}
              <Texto variante="fonte">{MENSAGENS.doPosto.declaradoEm(dataBr(h.declarado_em))}</Texto>
            </View>
          ))}
        </Cartao>
      ) : null}

      {declarado.servicos.length > 0 ? (
        <Cartao tipo="declarado">
          <TituloDeclarado titulo={MENSAGENS.doPosto.servicos} rotulo={rotulo} />
          {declarado.servicos.map((servico, indice) => (
            <View key={`${servico.nome}-${indice}`} style={{ gap: 2 }}>
              {indice > 0 ? <Divisor /> : null}
              <Texto variante="corpoMedio" style={{ fontSize: 14 }}>
                {servico.nome}
              </Texto>
              {servico.descricao ? (
                <Texto variante="pequeno" cor={cores.tintaSuave}>
                  {servico.descricao}
                </Texto>
              ) : null}
              <Texto variante="fonte">{MENSAGENS.doPosto.declaradoEm(dataBr(servico.declarado_em))}</Texto>
            </View>
          ))}
        </Cartao>
      ) : null}

      {declarado.pagamento.length > 0 ? (
        <Cartao tipo="declarado">
          <TituloDeclarado titulo={MENSAGENS.doPosto.pagamento} rotulo={rotulo} />
          {declarado.pagamento.map((forma, indice) => (
            <View key={`${forma.forma}-${indice}`} style={{ gap: 2 }}>
              {indice > 0 ? <Divisor /> : null}
              <Texto variante="corpoMedio" style={{ fontSize: 14 }}>
                {forma.rotulo}
              </Texto>
              <Texto variante="fonte">{MENSAGENS.doPosto.declaradoEm(dataBr(forma.declarado_em))}</Texto>
            </View>
          ))}
        </Cartao>
      ) : null}

      {declarado.precos.length > 0 ? (
        <View style={{ gap: 8 }}>
          <CartaoPrecosDeclarados declarado={declarado} />
          <CartaoPrecoAnpAoLado contexto={contexto} />
        </View>
      ) : null}

      {declarado.promocoes.length > 0 ? (
        <View style={{ gap: 8 }}>
          <Texto variante="rotulo" accessibilityRole="header">
            {MENSAGENS.doPosto.promocoes}
          </Texto>
          {declarado.promocoes.map((promocao, indice) => (
            <Cartao key={`${promocao.titulo}-${indice}`} tipo="promocao">
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                <Etiqueta tipo="promocao">{promocao.rotulo}</Etiqueta>
                <Etiqueta tipo="declarado">{rotulo}</Etiqueta>
              </View>
              <Texto variante="corpoForte">{promocao.titulo}</Texto>
              <Texto variante="corpo" style={{ fontSize: 14 }}>
                {promocao.texto}
              </Texto>
              {promocao.condicoes ? (
                <Texto variante="pequeno" cor={cores.tintaSuave}>
                  {promocao.condicoes}
                </Texto>
              ) : null}
              {promocao.valido_ate ? (
                <Texto variante="pequeno" cor={cores.tintaSuave}>
                  {MENSAGENS.doPosto.validoAte(dataBr(promocao.valido_ate))}
                </Texto>
              ) : null}
              <Texto variante="fonte">{MENSAGENS.doPosto.declaradoEm(dataBr(promocao.declarado_em))}</Texto>
            </Cartao>
          ))}
        </View>
      ) : null}
    </>
  );
}

export function SecaoDoPosto({
  posto,
  contexto,
  asOf = null,
  copiaGuardada = false,
}: {
  posto: Posto;
  contexto?: ContextoRegional;
  /** `as_of` pedido na rota; o declarado não tem versão histórica. */
  asOf?: string | null;
  copiaGuardada?: boolean;
}) {
  const declarado = posto.declarado;
  const manifestacoes = posto.contraditorio ?? [];
  return (
    <View style={{ gap: 12 }}>
      <CabecalhoSecao
        titulo="Informado pelo posto"
        etiqueta={declarado?.rotulo ?? "Declarado"}
        tipoEtiqueta="declarado"
      />

      {declarado === undefined ? (
        // A API consultada não serve o campo: comportamento anterior.
        <>
          <Aviso icone="lapis">{MENSAGENS.doPosto.aviso}</Aviso>
          <Cartao tipo="declarado">
            <Etiqueta tipo="vazia">Nada publicado pelo posto ainda</Etiqueta>
            <Texto variante="corpo" style={{ fontSize: 14 }}>
              {MENSAGENS.doPosto.emBreve}
            </Texto>
          </Cartao>
        </>
      ) : declarado === null ? (
        <>
          <Aviso icone="lapis">{MENSAGENS.doPosto.aviso}</Aviso>
          <Cartao tipo="vazio">
            <Etiqueta tipo="vazia">{MENSAGENS.doPosto.nadaPublicado}</Etiqueta>
            <Texto variante="corpo" style={{ fontSize: 14 }}>
              {asOf ? MENSAGENS.doPosto.nadaNaVisaoHistorica : MENSAGENS.doPosto.nadaPublicadoCorpo}
            </Texto>
          </Cartao>
        </>
      ) : (
        <>
          <ConteudoDeclarado declarado={declarado} contexto={contexto} />
          {copiaGuardada ? (
            <Texto variante="pequeno" cor={cores.tintaSuave}>
              {MENSAGENS.doPosto.copiaGuardada}
            </Texto>
          ) : null}
        </>
      )}

      {manifestacoes.length > 0 ? (
        <View style={{ gap: 8 }}>
          <Texto variante="rotulo" accessibilityRole="header">
            {MENSAGENS.manifestacao.secao}
          </Texto>
          <Texto variante="pequeno" cor={cores.tintaSuave}>
            {MENSAGENS.manifestacao.secaoCorpo}
          </Texto>
          {manifestacoes.map((item, indice) => (
            <CartaoManifestacao key={`${item.fato_ref}-${item.data}-${indice}`} item={item} mostrarAlvo />
          ))}
        </View>
      ) : null}

      <LinhaNavegacao
        titulo="Sou responsável por este posto"
        subtitulo="Saiba como pedir correção ou publicar informações"
        onPress={() => router.push("/sobre")}
        ultima
      />
    </View>
  );
}
