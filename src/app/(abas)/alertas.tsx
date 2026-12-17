import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { FalhaDeConsulta } from "@/api/cliente";
import type { Alerta, AssinaturaAlerta } from "@/api/tipos";
import { alertasIndisponiveis, apagarAlertas, ligarAlertas, useAparelho } from "@/alertas/aparelho";
import { useAlternarAssinatura, useAssinaturas, useCentralDeAlertas } from "@/alertas/consultas";
import { useLoja } from "@/armazenamento/loja";
import { lojaFavoritos, lojaRecentes, type PostoGuardado } from "@/armazenamento/usuario";
import { dataBr, nomeProprio } from "@/lib/formato";
import { MENSAGENS, mensagemDeFalha, TIPOS_DE_ALERTA } from "@/lib/mensagens";
import { CHAVE_ALERTAS } from "@/offline/consultas";
import { cores } from "@/tema/tokens";
import { Botao } from "@/ui/Botao";
import { Chave } from "@/ui/Controles";
import { Etiqueta } from "@/ui/Etiqueta";
import { Carregando } from "@/ui/Estados";
import { Aviso, Cartao, Divisor } from "@/ui/Superficies";
import { BarraTopo, Corpo, Tela } from "@/ui/Tela";
import { Texto } from "@/ui/Texto";

/**
 * Alertas de publicação nova (APP-31), sem conta de pessoa.
 *
 * O interruptor de consentimento nasce DESLIGADO. Só ao ligá-lo o app
 * registra o aparelho; desligar apaga tudo (aparelho, assinaturas, central),
 * no servidor e aqui. O app não pede permissão de notificação: a central
 * funciona sem push (ver `alertas/push.ts`).
 */

function textoDaFalha(erro: unknown): { titulo: string; corpo: string } {
  if (alertasIndisponiveis(erro)) {
    return { titulo: MENSAGENS.alertas.indisponivel, corpo: MENSAGENS.alertas.indisponivelCorpo };
  }
  if (erro instanceof FalhaDeConsulta && erro.motivo === "nao_autorizado") {
    return { titulo: MENSAGENS.alertas.indisponivel, corpo: MENSAGENS.alertas.expirou };
  }
  return mensagemDeFalha(erro instanceof FalhaDeConsulta ? erro.motivo : "indisponivel");
}

function nomeDoPosto(postoId: string, conhecidos: PostoGuardado[]): string {
  const posto = conhecidos.find((item) => item.posto_id === postoId);
  if (!posto) return "Posto acompanhado";
  const local = [nomeProprio(posto.municipio), posto.uf].filter(Boolean).join("/");
  return `${nomeProprio(posto.razao_social) || "Posto acompanhado"}${local ? ` · ${local}` : ""}`;
}

function rotuloDoTipo(tipo: string): string {
  return TIPOS_DE_ALERTA.find((item) => item.tipo === tipo)?.rotulo ?? tipo;
}

function CartaoAlerta({ alerta, nome }: { alerta: Alerta; nome: string }) {
  return (
    <Cartao>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        <Etiqueta tipo="oficial">{alerta.fonte_rotulo}</Etiqueta>
        <Etiqueta tipo="neutra">{alerta.tipo_rotulo}</Etiqueta>
      </View>
      <Texto variante="corpoForte" accessibilityRole="header">
        {alerta.titulo}
      </Texto>
      <Texto variante="pequenoForte">{nome}</Texto>
      <Texto variante="corpo" style={{ fontSize: 14 }}>
        {alerta.o_que_disparou}
      </Texto>
      <Texto variante="pequeno" cor={cores.tintaSuave}>
        {alerta.cobertura}
      </Texto>
      <Texto variante="pequeno">{alerta.o_que_fazer}</Texto>
      <Texto variante="fonte">
        {alerta.fonte_rotulo} · {dataBr(alerta.data_referencia)}
      </Texto>
      <Botao
        rotulo={MENSAGENS.alertas.oQueFazer}
        variante="secundario"
        compacto
        onPress={() => router.push({ pathname: "/postos/[postoId]", params: { postoId: alerta.posto_id } })}
      />
    </Cartao>
  );
}

function Acompanhados({
  itens,
  conhecidos,
  aoDesligar,
  ocupado,
}: {
  itens: AssinaturaAlerta[];
  conhecidos: PostoGuardado[];
  aoDesligar: (item: AssinaturaAlerta) => void;
  ocupado: boolean;
}) {
  if (itens.length === 0) {
    return (
      <Cartao tipo="vazio">
        <Texto variante="corpo" style={{ fontSize: 14 }}>
          {MENSAGENS.alertas.nenhumAcompanhado}
        </Texto>
      </Cartao>
    );
  }
  const porPosto = new Map<string, AssinaturaAlerta[]>();
  for (const item of itens) porPosto.set(item.posto_id, [...(porPosto.get(item.posto_id) ?? []), item]);
  return (
    <Cartao style={{ paddingVertical: 4, gap: 0 }}>
      {[...porPosto.entries()].map(([postoId, tipos], indice) => (
        <View key={postoId} style={{ paddingVertical: 8, gap: 4 }}>
          {indice > 0 ? <Divisor /> : null}
          <Texto variante="corpoForte">{nomeDoPosto(postoId, conhecidos)}</Texto>
          {tipos.map((item) => (
            <Chave
              key={item.tipo}
              rotulo={rotuloDoTipo(item.tipo)}
              valor
              desabilitada={ocupado}
              aoMudar={() => aoDesligar(item)}
            />
          ))}
        </View>
      ))}
    </Cartao>
  );
}

export default function Alertas() {
  const cliente = useQueryClient();
  const { carregado, credencial, expirou } = useAparelho();
  const favoritos = useLoja(lojaFavoritos).itens;
  const recentes = useLoja(lojaRecentes).itens;
  const conhecidos = [...favoritos, ...recentes];

  const [ligando, setLigando] = useState(false);
  const [falhaAoLigar, setFalhaAoLigar] = useState<unknown>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [apagando, setApagando] = useState(false);
  const [falhaAoApagar, setFalhaAoApagar] = useState(false);
  const [apagado, setApagado] = useState(false);

  const assinaturas = useAssinaturas(credencial);
  const central = useCentralDeAlertas(credencial);
  const alternar = useAlternarAssinatura(credencial);

  async function ligar() {
    setLigando(true);
    setFalhaAoLigar(null);
    setApagado(false);
    try {
      await ligarAlertas();
    } catch (erro) {
      setFalhaAoLigar(erro);
    } finally {
      setLigando(false);
    }
  }

  async function apagar() {
    setApagando(true);
    setFalhaAoApagar(false);
    try {
      await apagarAlertas();
      cliente.removeQueries({ queryKey: [CHAVE_ALERTAS] });
      setConfirmando(false);
      setApagado(true);
    } catch {
      setFalhaAoApagar(true);
    } finally {
      setApagando(false);
    }
  }

  const alertas = central.data?.pages.flatMap((pagina) => pagina.itens) ?? [];
  const falhaDaCentral = assinaturas.error ?? central.error;

  return (
    <Tela>
      <BarraTopo titulo="Alertas" voltar={false} />
      <Corpo>
        <Aviso>{MENSAGENS.alertas.explicacao}</Aviso>

        {!carregado ? (
          <Carregando mensagem={MENSAGENS.carregando} />
        ) : (
          <Cartao style={{ paddingVertical: 2, gap: 0 }}>
            <Chave
              rotulo={MENSAGENS.alertas.consentimento}
              descricao={MENSAGENS.alertas.consentimentoCorpo}
              valor={credencial !== null}
              desabilitada={ligando || apagando}
              aoMudar={(novo) => {
                if (novo) void ligar();
                else setConfirmando(true);
              }}
            />
          </Cartao>
        )}

        {ligando ? <Carregando mensagem={MENSAGENS.alertas.registrando} /> : null}

        {falhaAoLigar ? (
          <Cartao tipo="vazio" accessibilityRole="alert">
            <Etiqueta tipo="vazia">Indisponível</Etiqueta>
            <Texto variante="corpoForte">{textoDaFalha(falhaAoLigar).titulo}</Texto>
            <Texto variante="corpo" style={{ fontSize: 14 }}>
              {textoDaFalha(falhaAoLigar).corpo}
            </Texto>
          </Cartao>
        ) : null}

        {expirou && !credencial ? <Aviso>{MENSAGENS.alertas.expirou}</Aviso> : null}

        {apagado && !credencial ? (
          <Texto variante="pequeno" cor={cores.tintaSuave} accessibilityLiveRegion="polite">
            {MENSAGENS.alertas.apagado}
          </Texto>
        ) : null}

        {credencial ? (
          <>
            <Aviso>{MENSAGENS.alertas.semPush}</Aviso>

            {falhaDaCentral && alertasIndisponiveis(falhaDaCentral) ? (
              <Cartao tipo="vazio" accessibilityRole="alert">
                <Etiqueta tipo="vazia">Indisponível</Etiqueta>
                <Texto variante="corpoForte">{MENSAGENS.alertas.indisponivel}</Texto>
              </Cartao>
            ) : null}

            <Texto variante="rotulo" accessibilityRole="header">
              {MENSAGENS.alertas.acompanhados}
            </Texto>
            {assinaturas.isPending ? <Carregando mensagem={MENSAGENS.carregando} /> : null}
            {assinaturas.isError && !alertasIndisponiveis(assinaturas.error) ? (
              <Aviso>{textoDaFalha(assinaturas.error).corpo}</Aviso>
            ) : null}
            {assinaturas.data ? (
              <Acompanhados
                itens={assinaturas.data.itens}
                conhecidos={conhecidos}
                ocupado={alternar.isPending}
                aoDesligar={(item) => alternar.mutate({ postoId: item.posto_id, tipo: item.tipo, ligar: false })}
              />
            ) : null}

            <Texto variante="rotulo" accessibilityRole="header">
              {MENSAGENS.alertas.central}
            </Texto>
            {central.isPending ? <Carregando mensagem={MENSAGENS.carregando} /> : null}
            {central.isError && !alertasIndisponiveis(central.error) ? (
              <Aviso>{textoDaFalha(central.error).corpo}</Aviso>
            ) : null}
            {central.data && alertas.length === 0 ? (
              <Cartao tipo="vazio">
                <Texto variante="corpo" style={{ fontSize: 14 }}>
                  {MENSAGENS.alertas.centralVazia}
                </Texto>
              </Cartao>
            ) : null}
            {alertas.map((alerta) => (
              <CartaoAlerta key={alerta.alerta_id} alerta={alerta} nome={nomeDoPosto(alerta.posto_id, conhecidos)} />
            ))}
            {central.hasNextPage ? (
              <Botao
                rotulo={MENSAGENS.alertas.carregarMais}
                variante="secundario"
                compacto
                disabled={central.isFetchingNextPage}
                onPress={() => void central.fetchNextPage()}
              />
            ) : null}

            {!confirmando ? (
              <Botao rotulo={MENSAGENS.alertas.apagar} variante="secundario" onPress={() => setConfirmando(true)} />
            ) : null}
          </>
        ) : null}

        {confirmando && credencial ? (
          <Cartao>
            <Texto variante="pequenoForte" cor={cores.erro} accessibilityRole="alert">
              {MENSAGENS.alertas.apagarConfirmacao}
            </Texto>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Botao
                rotulo="Cancelar"
                variante="secundario"
                compacto
                onPress={() => setConfirmando(false)}
                estilo={{ flex: 1 }}
              />
              <Botao
                rotulo="Apagar tudo"
                variante="escuro"
                compacto
                disabled={apagando}
                onPress={() => void apagar()}
                estilo={{ flex: 1 }}
              />
            </View>
            {falhaAoApagar ? (
              <Texto variante="pequeno" cor={cores.erro} accessibilityRole="alert">
                {MENSAGENS.alertas.falhaAoApagar}
              </Texto>
            ) : null}
          </Cartao>
        ) : null}

        {!credencial ? (
          <Botao rotulo="Ver meus favoritos" variante="secundario" onPress={() => router.navigate("/favoritos")} />
        ) : null}
      </Corpo>
    </Tela>
  );
}
