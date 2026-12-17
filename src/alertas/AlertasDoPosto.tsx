/**
 * Assinar e desassinar alertas de um posto pela ficha (APP-31).
 *
 * Sem aparelho registrado, a ficha só aponta para a aba Alertas: o
 * consentimento é dado lá, nunca aqui de passagem.
 */
import { router } from "expo-router";
import { View } from "react-native";

import { FalhaDeConsulta } from "@/api/cliente";
import type { TipoAlerta } from "@/api/tipos";
import { alertasIndisponiveis, useAparelho } from "@/alertas/aparelho";
import { useAlternarAssinatura, useAssinaturas } from "@/alertas/consultas";
import { MENSAGENS, mensagemDeFalha, TIPOS_DE_ALERTA } from "@/lib/mensagens";
import { cores } from "@/tema/tokens";
import { Chave } from "@/ui/Controles";
import { Etiqueta } from "@/ui/Etiqueta";
import { Carregando } from "@/ui/Estados";
import { Cartao, Divisor, LinhaNavegacao } from "@/ui/Superficies";
import { Texto } from "@/ui/Texto";

function mensagemDoErro(erro: unknown): string {
  if (alertasIndisponiveis(erro)) return MENSAGENS.alertas.indisponivel;
  if (erro instanceof FalhaDeConsulta && erro.codigo === "limite_de_assinaturas") return MENSAGENS.alertas.naFicha.limite;
  if (erro instanceof FalhaDeConsulta && erro.motivo === "nao_autorizado") return MENSAGENS.alertas.expirou;
  return mensagemDeFalha(erro instanceof FalhaDeConsulta ? erro.motivo : "indisponivel").corpo;
}

export function AlertasDoPosto({ postoId }: { postoId: string }) {
  const { carregado, credencial } = useAparelho();
  const assinaturas = useAssinaturas(credencial);
  const alternar = useAlternarAssinatura(credencial);

  if (!carregado) return null;

  if (!credencial) {
    return (
      <Cartao style={{ paddingVertical: 2, gap: 0, marginTop: 12 }}>
        <LinhaNavegacao
          titulo={MENSAGENS.alertas.naFicha.ligar}
          subtitulo={MENSAGENS.alertas.naFicha.ligarCorpo}
          onPress={() => router.navigate("/alertas")}
          ultima
        />
      </Cartao>
    );
  }

  const ligados = new Set(
    (assinaturas.data?.itens ?? []).filter((item) => item.posto_id === postoId).map((item) => item.tipo),
  );
  const pendente = alternar.isPending ? alternar.variables : undefined;

  return (
    <View style={{ gap: 8, marginTop: 12 }}>
      <Texto variante="rotulo" accessibilityRole="header">
        {MENSAGENS.alertas.naFicha.titulo}
      </Texto>
      <Cartao style={{ paddingVertical: 2, gap: 0 }}>
        {assinaturas.isPending ? <Carregando mensagem={MENSAGENS.carregando} /> : null}
        {assinaturas.isError ? (
          <View style={{ paddingVertical: 10, gap: 4 }}>
            <Etiqueta tipo="vazia">Indisponível</Etiqueta>
            <Texto variante="pequeno" accessibilityRole="alert">
              {mensagemDoErro(assinaturas.error)}
            </Texto>
          </View>
        ) : null}
        {assinaturas.data
          ? TIPOS_DE_ALERTA.map((item, indice) => {
              const tipo = item.tipo as TipoAlerta;
              const valor = pendente?.tipo === tipo ? pendente.ligar : ligados.has(tipo);
              return (
                <View key={tipo}>
                  {indice > 0 ? <Divisor /> : null}
                  <Chave
                    rotulo={item.rotulo}
                    descricao={item.descricao}
                    valor={valor}
                    desabilitada={alternar.isPending}
                    aoMudar={(novo) => alternar.mutate({ postoId, tipo, ligar: novo })}
                  />
                </View>
              );
            })
          : null}
      </Cartao>
      {alternar.isError ? (
        <Texto variante="pequeno" cor={cores.erro} accessibilityRole="alert">
          {mensagemDoErro(alternar.error)}
        </Texto>
      ) : null}
      <Texto variante="pequeno" cor={cores.tintaSuave}>
        {MENSAGENS.alertas.naFicha.corpo}
      </Texto>
    </View>
  );
}
