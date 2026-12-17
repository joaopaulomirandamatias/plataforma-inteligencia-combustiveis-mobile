import * as Clipboard from "expo-clipboard";
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import type { CargaFonte, ContextoRegional, Fato, HistoricoCadastro, Posto } from "@/api/tipos";
import {
  cnpjBr,
  dataBr,
  instanteBr,
  nomeProprio,
  periodoDoDado,
  rotuloFonte,
  SECAO_DA_FONTE,
  semanaBr,
} from "@/lib/formato";
import { abrirFora, linkDaFicha, linkDeRota } from "@/lib/links";
import { MENSAGENS } from "@/lib/mensagens";
import { AVISO_INTERPRETACAO } from "@/lib/politica";
import { cores } from "@/tema/tokens";
import { Botao, BotaoIcone } from "@/ui/Botao";
import { Etiqueta } from "@/ui/Etiqueta";
import { MAPA_DO_POSTO_DISPONIVEL, MapaDoPosto } from "@/ui/MapaDoPosto";
import { Aviso, CabecalhoSecao, Cartao, LinhaNavegacao, ParChaveValor } from "@/ui/Superficies";
import { Texto } from "@/ui/Texto";

export type AbaFicha = "resumo" | "qualidade" | "precos" | "cadastro" | "posto" | "fontes";

/* -------------------------------------------------------------------------- */
/* Resumo                                                                      */
/* -------------------------------------------------------------------------- */

export function SecaoResumo({
  posto,
  contexto,
  irPara,
}: {
  posto: Posto;
  contexto: ContextoRegional | undefined;
  irPara: (aba: AbaFicha) => void;
}) {
  const agrupamentos = posto.qualidade_combustivel.agrupamentos;
  // A API devolve os agrupamentos do mais recente para o mais antigo.
  const ultimaColeta = agrupamentos[0]?.data_coleta;
  const precoRecente = contexto?.itens[0];
  const atos = posto.fatos_recentes.filter((fato) => fato.tipo === "autuacao" || fato.tipo === "aferição");

  return (
    <View style={{ gap: 12 }}>
      <CabecalhoSecao titulo="Resumo factual" etiqueta="Fontes oficiais" />

      <Cartao style={{ paddingVertical: 2, gap: 0 }}>
        <LinhaNavegacao
          titulo="Qualidade do combustível"
          subtitulo={
            ultimaColeta ? `Última coleta publicada em ${dataBr(ultimaColeta)}` : MENSAGENS.semQualidade.etiqueta
          }
          fonte={
            ultimaColeta
              ? `ANP · PMQC · ${agrupamentos.length} ${agrupamentos.length === 1 ? "grupo exibido" : "grupos exibidos"}`
              : "Não significa aprovação"
          }
          onPress={() => irPara("qualidade")}
        />
        <LinhaNavegacao
          titulo="Preços observados"
          subtitulo={
            precoRecente
              ? `Última pesquisa neste posto: ${semanaBr(precoRecente.semana_inicio, precoRecente.semana_fim)}`
              : contexto
                ? MENSAGENS.precos.semPreco.etiqueta
                : "Abra a aba para consultar"
          }
          fonte={precoRecente ? "ANP · Levantamento de Preços" : contexto ? "A pesquisa cobre só parte dos postos" : undefined}
          onPress={() => irPara("precos")}
        />
        <LinhaNavegacao
          titulo="Fiscalizações e atos oficiais"
          subtitulo={
            atos.length > 0
              ? `${atos.length} ${atos.length === 1 ? "registro público" : "registros públicos"} nesta ficha`
              : MENSAGENS.semAtos.titulo
          }
          fonte={atos.length > 0 ? undefined : MENSAGENS.semAtos.detalhe}
          ultima
        />
      </Cartao>

      {atos.length > 0 ? <ListaDeFatos titulo="Registros oficiais" fatos={atos} /> : null}

      <Aviso>{AVISO_INTERPRETACAO}</Aviso>

      <Cartao style={{ paddingVertical: 2, gap: 0 }}>
        <LinhaNavegacao
          titulo="Canais oficiais"
          subtitulo="Onde registrar reclamação ou pedir fiscalização"
          onPress={() => router.push({ pathname: "/guia/canais", params: { posto: posto.posto_id } })}
          ultima
        />
      </Cartao>
    </View>
  );
}

function ListaDeFatos({ titulo, fatos }: { titulo: string; fatos: Fato[] }) {
  return (
    <View style={{ gap: 8 }}>
      <Texto variante="rotulo" accessibilityRole="header">
        {titulo}
      </Texto>
      <Cartao style={{ paddingVertical: 4, gap: 0 }}>
        {fatos.map((fato, indice) => (
          <View
            key={`${fato.tipo}-${fato.data_validade}-${indice}`}
            style={[{ paddingVertical: 10, gap: 2 }, indice > 0 ? { borderTopWidth: 1, borderTopColor: cores.linha } : null]}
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
  );
}

/* -------------------------------------------------------------------------- */
/* Cadastro                                                                    */
/* -------------------------------------------------------------------------- */

/** Campos do cadastro comparados entre versões vizinhas do histórico. */
const CAMPOS_DO_CADASTRO: { campo: keyof HistoricoCadastro; rotulo: string; formatar: (v: string) => string }[] = [
  { campo: "razao_social", rotulo: "Razão social", formatar: nomeProprio },
  { campo: "cnpj", rotulo: "CNPJ", formatar: cnpjBr },
  { campo: "bandeira", rotulo: "Bandeira", formatar: nomeProprio },
  { campo: "endereco", rotulo: "Endereço", formatar: nomeProprio },
  { campo: "municipio", rotulo: "Município", formatar: nomeProprio },
  { campo: "uf", rotulo: "UF", formatar: (v) => v },
];

function valorDoCampo(versao: HistoricoCadastro, campo: keyof HistoricoCadastro, formatar: (v: string) => string) {
  const valor = versao[campo];
  return typeof valor === "string" && valor ? formatar(valor) : "não informado";
}

/**
 * Versões do cadastro vindas do histórico tipado (APP-04). Cada versão é um
 * retrato completo; o que mudou sai da comparação com a versão anterior, campo
 * a campo — nenhum texto é interpretado.
 */
export function VersoesDoCadastro({ versoes, completo }: { versoes: HistoricoCadastro[]; completo: boolean }) {
  return (
    <View style={{ gap: 8 }}>
      <Texto variante="rotulo" accessibilityRole="header">
        Atualizações de cadastro
      </Texto>
      <Cartao style={{ paddingVertical: 4, gap: 0 }}>
        {versoes.map((versao, indice) => {
          const anterior = versoes[indice + 1];
          const linhas = anterior
            ? CAMPOS_DO_CADASTRO.filter(({ campo }) => (versao[campo] ?? null) !== (anterior[campo] ?? null)).map(
                ({ campo, rotulo, formatar }) =>
                  `${rotulo}: ${valorDoCampo(anterior, campo, formatar)} → ${valorDoCampo(versao, campo, formatar)}`,
              )
            : CAMPOS_DO_CADASTRO.filter(({ campo }) => campo === "razao_social" || campo === "bandeira").map(
                ({ campo, rotulo, formatar }) => `${rotulo}: ${valorDoCampo(versao, campo, formatar)}`,
              );
          return (
            <View
              key={`${versao.data_validade}-${indice}`}
              style={[{ paddingVertical: 10, gap: 2 }, indice > 0 ? { borderTopWidth: 1, borderTopColor: cores.linha } : null]}
            >
              <Texto variante="corpoMedio" style={{ fontSize: 14 }}>
                {MENSAGENS.historico.versaoCadastro(dataBr(versao.data_validade))}
              </Texto>
              {!anterior && completo ? (
                <Texto variante="pequeno" cor={cores.tintaSuave}>
                  {MENSAGENS.historico.primeiraVersao}
                </Texto>
              ) : null}
              {anterior && linhas.length === 0 ? (
                <Texto variante="pequeno" cor={cores.tintaSuave}>
                  {MENSAGENS.historico.semMudanca}
                </Texto>
              ) : null}
              {linhas.map((linha) => (
                <Texto key={linha} variante="corpo" style={{ fontSize: 14 }}>
                  {linha}
                </Texto>
              ))}
              <Texto variante="fonte">
                {rotuloFonte(versao)} · {dataBr(versao.data_validade)}
              </Texto>
            </View>
          );
        })}
      </Cartao>
    </View>
  );
}

function BlocoLocalizacao({ posto, nome }: { posto: Posto; nome: string }) {
  const localizacao = posto.localizacao;
  // Campo não servido pela API: a aba fica como antes, sem bloco.
  if (localizacao === undefined) return null;
  if (localizacao === null) {
    return (
      <Cartao tipo="vazio">
        <Etiqueta tipo="vazia">{MENSAGENS.localizacaoDoPosto.semPosicao}</Etiqueta>
        <Texto variante="corpo" style={{ fontSize: 14 }}>
          {MENSAGENS.localizacaoDoPosto.semPosicaoCorpo}
        </Texto>
      </Cartao>
    );
  }
  const origem =
    localizacao.fonte === "GEO-ANP" ? MENSAGENS.proximos.posicaoAnp : MENSAGENS.proximos.posicaoEstimada;
  return (
    <Cartao>
      <CabecalhoSecao titulo="Localização" etiqueta={rotuloFonte(localizacao)} tipoEtiqueta="neutra" />
      {MAPA_DO_POSTO_DISPONIVEL ? <MapaDoPosto localizacao={localizacao} nome={nome} /> : null}
      <ParChaveValor chave="Origem da posição">
        <Texto variante="corpoMedio">{origem}</Texto>
      </ParChaveValor>
      <ParChaveValor chave="Coordenada">
        <Texto variante="mono" style={{ fontSize: 13 }}>
          {localizacao.latitude.toFixed(5).replace(".", ",")}; {localizacao.longitude.toFixed(5).replace(".", ",")}
        </Texto>
      </ParChaveValor>
      <ParChaveValor chave="Coletada pela plataforma em">
        <Texto variante="mono">{dataBr(localizacao.coletado_em)}</Texto>
      </ParChaveValor>
      <Texto variante="pequeno" cor={cores.tintaSuave}>
        {MENSAGENS.localizacaoDoPosto.evidencia}
      </Texto>
    </Cartao>
  );
}

export function SecaoCadastro({
  posto,
  historico,
  historicoCompleto = false,
}: {
  posto: Posto;
  /** APP-04. `undefined` = histórico tipado indisponível; volta ao texto da ficha. */
  historico?: HistoricoCadastro[];
  historicoCompleto?: boolean;
}) {
  const [copiado, setCopiado] = useState(false);
  const nome = nomeProprio(posto.razao_social) || "Posto";
  const enderecoCompleto = [posto.endereco, posto.municipio, posto.uf].filter(Boolean).join(", ");
  const situacao = posto.situacao_cadastral;
  const posicao = posto.localizacao ?? null;
  const atendimentos = posto.fatos_recentes.filter((fato) => fato.tipo === "atendimento");
  const cadastro = posto.fatos_recentes.filter((fato) => fato.tipo === "cadastro");

  async function copiarCnpj() {
    if (!posto.cnpj) return;
    setCopiado(await Clipboard.setStringAsync(cnpjBr(posto.cnpj)));
  }

  return (
    <View style={{ gap: 12 }}>
      <CabecalhoSecao titulo="Cadastro do revendedor" etiqueta="ANP · cadastro" />
      <Cartao>
        <ParChaveValor chave="Razão social">
          <Texto variante="corpoMedio">{nomeProprio(posto.razao_social) || "Não informada na fonte"}</Texto>
        </ParChaveValor>
        <ParChaveValor chave="CNPJ">
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Texto variante="mono" style={{ flex: 1 }}>
              {cnpjBr(posto.cnpj)}
            </Texto>
            {posto.cnpj ? (
              <BotaoIcone
                rotuloAcessivel="Copiar CNPJ"
                icone={copiado ? "marca" : "copiar"}
                cor={cores.petroleo}
                contorno
                onPress={() => void copiarCnpj()}
                estilo={{ marginVertical: -8 }}
              />
            ) : null}
          </View>
          {copiado ? (
            <Texto variante="pequeno" cor={cores.tintaSuave} accessibilityLiveRegion="polite">
              CNPJ copiado
            </Texto>
          ) : null}
        </ParChaveValor>
        <ParChaveValor chave="Bandeira">
          <Texto variante="corpoMedio">{nomeProprio(posto.bandeira) || "Sem bandeira declarada"}</Texto>
        </ParChaveValor>
        <ParChaveValor chave="Endereço">
          <Texto variante="corpoMedio">
            {nomeProprio(posto.endereco) || "Não informado na fonte"}
            {posto.municipio ? `\n${nomeProprio(posto.municipio)}${posto.uf ? `/${posto.uf}` : ""}` : ""}
          </Texto>
        </ParChaveValor>
        <ParChaveValor chave="No cadastro desde">
          <Texto variante="mono">{dataBr(posto.cadastro_desde)}</Texto>
        </ParChaveValor>
        {situacao ? (
          <ParChaveValor chave={MENSAGENS.situacao.rotulo}>
            <Texto variante="corpoMedio">{situacao.descricao}</Texto>
            {situacao.autorizacao ? (
              <Texto variante="pequeno" cor={cores.tintaSuave}>
                Autorização {situacao.autorizacao}
                {situacao.data_publicacao_autorizacao
                  ? `, publicada em ${dataBr(situacao.data_publicacao_autorizacao)}`
                  : ""}
              </Texto>
            ) : null}
            <Texto variante="pequeno" cor={cores.tintaSuave}>
              {MENSAGENS.situacao.aviso}
            </Texto>
          </ParChaveValor>
        ) : null}
        <Texto variante="fonte">Fonte: ANP — cadastro de revendedores varejistas</Texto>
      </Cartao>

      <BlocoLocalizacao posto={posto} nome={nome} />

      {posicao ? (
        <Botao
          rotulo="Abrir rota no app de mapas"
          icone="rota"
          variante="secundario"
          onPress={() => void abrirFora(linkDeRota({ latitude: posicao.latitude, longitude: posicao.longitude }))}
        />
      ) : enderecoCompleto ? (
        <Botao
          rotulo="Abrir rota no app de mapas"
          icone="rota"
          variante="secundario"
          onPress={() => void abrirFora(linkDeRota({ endereco: enderecoCompleto }))}
        />
      ) : null}
      <Texto variante="pequeno" cor={cores.tintaSuave}>
        {posicao
          ? MENSAGENS.localizacaoDoPosto.rotaPorPosicao
          : "A rota usa o endereço do cadastro. Só o destino é enviado ao app de mapas."}
      </Texto>

      {historico !== undefined ? (
        historico.length > 0 ? (
          <VersoesDoCadastro versoes={historico} completo={historicoCompleto} />
        ) : null
      ) : cadastro.length > 0 ? (
        <ListaDeFatos titulo="Atualizações de cadastro" fatos={cadastro} />
      ) : null}
      {atendimentos.length > 0 ? <ListaDeFatos titulo="Atendimentos em Procons" fatos={atendimentos} /> : null}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Do posto (declarado)                                                        */
/* -------------------------------------------------------------------------- */

export function SecaoDoPosto() {
  return (
    <View style={{ gap: 12 }}>
      <CabecalhoSecao titulo="Informado pelo posto" etiqueta="Declarado" tipoEtiqueta="declarado" />
      <Aviso icone="lapis">{MENSAGENS.doPosto.aviso}</Aviso>
      <Cartao tipo="declarado">
        <Etiqueta tipo="vazia">Nada publicado pelo posto ainda</Etiqueta>
        <Texto variante="corpo" style={{ fontSize: 14 }}>
          {MENSAGENS.doPosto.emBreve}
        </Texto>
      </Cartao>
      <LinhaNavegacao
        titulo="Sou responsável por este posto"
        subtitulo="Saiba como pedir correção ou publicar informações"
        onPress={() => router.push("/sobre")}
        ultima
      />
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Fontes e metodologia                                                        */
/* -------------------------------------------------------------------------- */

/**
 * Data do dado (APP-07). Três estados: campo não servido → nada (comportamento
 * anterior); `null` → "não informada"; período → do primeiro ao último dia
 * coberto (o fim do contrato é exclusivo).
 */
function LinhasDeFrescor({ carga }: { carga: CargaFonte }) {
  const linha = (rotulo: string, valor: string) => (
    <View key={rotulo} style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
      <Texto variante="pequeno" cor={cores.tintaSuave}>
        {rotulo}
      </Texto>
      <Texto variante="fonte" cor={cores.tinta} style={{ flexShrink: 1, textAlign: "right" }}>
        {valor}
      </Texto>
    </View>
  );
  return (
    <>
      {carga.referencia_inicio !== undefined
        ? linha(
            MENSAGENS.fontes.dataDoDado,
            carga.referencia_inicio
              ? periodoDoDado(carga.referencia_inicio, carga.referencia_fim)
              : MENSAGENS.fontes.naoInformada,
          )
        : null}
      {carga.publicado_em ? linha(MENSAGENS.fontes.publicado, dataBr(carga.publicado_em)) : null}
      {linha(MENSAGENS.fontes.lido, instanteBr(carga.coletado_em))}
    </>
  );
}

export function SecaoFontes({
  posto,
  salvoEm,
  asOfDaVisao = null,
}: {
  posto: Posto;
  salvoEm: number;
  /** `as_of` pedido na rota (visão histórica); `null` na visão atual. */
  asOfDaVisao?: string | null;
}) {
  const [copiado, setCopiado] = useState(false);

  async function copiarLinkPermanente() {
    setCopiado(await Clipboard.setStringAsync(linkDaFicha(posto.posto_id, posto.as_of)));
  }

  return (
    <View style={{ gap: 12 }}>
      <Texto variante="rotulo" accessibilityRole="header">
        De onde veio cada parte desta ficha
      </Texto>

      <Cartao style={{ paddingVertical: 4, gap: 0 }}>
        {posto.cargas.length === 0 ? (
          <Texto variante="pequeno" cor={cores.tintaSuave} style={{ paddingVertical: 10 }}>
            A resposta não trouxe a data de leitura das fontes.
          </Texto>
        ) : null}
        {posto.cargas.map((carga, indice) => (
          <View
            key={carga.fonte}
            style={[{ paddingVertical: 10, gap: 4 }, indice > 0 ? { borderTopWidth: 1, borderTopColor: cores.linha } : null]}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Texto variante="corpoForte" style={{ flex: 1 }}>
                {rotuloFonte(carga)}
              </Texto>
              {SECAO_DA_FONTE[carga.fonte] ? <Etiqueta>{SECAO_DA_FONTE[carga.fonte] as string}</Etiqueta> : null}
            </View>
            <LinhasDeFrescor carga={carga} />
          </View>
        ))}
      </Cartao>

      <Texto variante="pequeno" cor={cores.tintaSuave}>
        {MENSAGENS.frescor}
      </Texto>

      <Cartao>
        <Texto variante="rotulo" accessibilityRole="header">
          Versão desta visão
        </Texto>
        <ParChaveValor chave="Dados até">
          <Texto variante="mono" style={{ fontSize: 13 }}>
            {instanteBr(posto.as_of)}
          </Texto>
        </ParChaveValor>
        <ParChaveValor chave="Neste aparelho">
          <Texto variante="mono" style={{ fontSize: 13 }}>
            consultado em {instanteBr(new Date(salvoEm).toISOString())}
          </Texto>
        </ParChaveValor>
        <Botao
          rotulo={copiado ? "Link copiado" : "Copiar link permanente desta versão"}
          icone={copiado ? "marca" : "copiar"}
          variante="secundario"
          compacto
          onPress={() => void copiarLinkPermanente()}
        />
        <Texto variante="pequeno" cor={cores.tintaSuave}>
          O link permanente abre sempre os dados conhecidos nesta mesma data.
        </Texto>
      </Cartao>

      <Cartao style={{ paddingVertical: 2, gap: 0 }}>
        <LinhaNavegacao
          titulo={MENSAGENS.historico.titulo}
          subtitulo="Todos os registros públicos, do mais recente ao mais antigo"
          onPress={() =>
            router.push({
              pathname: "/historico/[postoId]",
              params: { postoId: posto.posto_id, ...(asOfDaVisao ? { as_of: asOfDaVisao } : {}) },
            })
          }
        />
        <LinhaNavegacao titulo="Como os dados são reunidos" onPress={() => router.push("/sobre")} />
        <LinhaNavegacao
          titulo="Ver esta ficha no portal"
          iconeDireita="externo"
          onPress={() => void abrirFora(linkDaFicha(posto.posto_id))}
          ultima
        />
      </Cartao>
    </View>
  );
}
