/**
 * Estado do aparelho para alertas (APP-31), sem conta de pessoa.
 *
 * Regras:
 *
 * 1. Nada é registrado sem o consentimento explícito do usuário (o
 *    interruptor da tela de Alertas nasce desligado). Abrir o app, abrir uma
 *    ficha ou favoritar NÃO registra o aparelho.
 * 2. A credencial vive no `Cofre`, nunca no cache de consultas.
 * 3. 401 em qualquer rota do aparelho quer dizer que o servidor não o conhece
 *    mais (apagado ou expirado por inatividade): a credencial local é
 *    esquecida e o usuário volta a decidir.
 */
import { useSyncExternalStore } from "react";

import { api, FalhaDeConsulta } from "@/api/cliente";
import type { CredencialAparelho } from "@/api/tipos";
import { cofreAsyncStorage, type Cofre } from "@/alertas/cofre";
import { semPush, type ProvedorDePush } from "@/alertas/push";

export interface EstadoLocalAparelho {
  carregado: boolean;
  credencial: CredencialAparelho | null;
  /** O servidor deixou de reconhecer o aparelho (401). */
  expirou: boolean;
}

let cofre: Cofre = cofreAsyncStorage;
let push: ProvedorDePush = semPush;
let estado: EstadoLocalAparelho = { carregado: false, credencial: null, expirou: false };
let leitura: Promise<void> | null = null;
const ouvintes = new Set<() => void>();

function definir(novo: Partial<EstadoLocalAparelho>) {
  estado = { ...estado, ...novo };
  ouvintes.forEach((ouvinte) => ouvinte());
}

/** Lê o cofre uma vez. Chamado pelo hook; seguro chamar de novo. */
export function carregarAparelho(): Promise<void> {
  if (!leitura) {
    leitura = cofre
      .ler()
      .then((credencial) => definir({ carregado: true, credencial }))
      .catch(() => definir({ carregado: true, credencial: null }));
  }
  return leitura;
}

export function lerAparelho(): EstadoLocalAparelho {
  return estado;
}

function assinar(ouvinte: () => void) {
  ouvintes.add(ouvinte);
  return () => {
    ouvintes.delete(ouvinte);
  };
}

export function useAparelho(): EstadoLocalAparelho {
  const atual = useSyncExternalStore(assinar, lerAparelho, lerAparelho);
  if (!atual.carregado) void carregarAparelho();
  return atual;
}

/**
 * Consentimento dado: registra o aparelho e guarda a credencial. O provedor
 * de push decide se há token; sem token, registra sem push.
 */
export async function ligarAlertas(): Promise<void> {
  await carregarAparelho();
  if (estado.credencial) return;
  const token = await push.obterToken().catch(() => null);
  const { credencial } = await api.registrarAparelho(token);
  await cofre.gravar(credencial);
  definir({ credencial, expirou: false });
}

/** Esquece a credencial local sem chamar o servidor. */
export async function esquecerAparelho(expirou = false): Promise<void> {
  await cofre.apagar().catch(() => undefined);
  definir({ credencial: null, expirou });
}

/**
 * Apaga tudo: aparelho, token, assinaturas e central no servidor; depois a
 * credencial local. 401/404 = o servidor já não tem nada; apaga só aqui. Sem
 * rede ou com o serviço fora, a credencial fica para tentar de novo — senão o
 * usuário perderia o meio de apagar o que está no servidor.
 */
export async function apagarAlertas(): Promise<void> {
  await carregarAparelho();
  const credencial = estado.credencial;
  if (credencial) {
    try {
      await api.apagarAparelho(credencial);
    } catch (erro) {
      const jaNaoExiste =
        erro instanceof FalhaDeConsulta && (erro.motivo === "nao_autorizado" || erro.motivo === "nao_encontrado");
      if (!jaNaoExiste) throw erro;
    }
  }
  await esquecerAparelho(false);
}

/** Erro de rota do aparelho: 401 faz esquecer a credencial. Devolve o erro. */
export function tratarFalhaDoAparelho(erro: unknown): unknown {
  if (erro instanceof FalhaDeConsulta && erro.motivo === "nao_autorizado") void esquecerAparelho(true);
  return erro;
}

/**
 * Alertas desligados no ambiente (503 `alertas_desligados`), ou rotas ainda
 * não servidas (404 na API de produção atual).
 */
export function alertasIndisponiveis(erro: unknown): boolean {
  if (!(erro instanceof FalhaDeConsulta)) return false;
  if (erro.codigo === "alertas_desligados" || erro.status === 503) return true;
  return erro.motivo === "nao_encontrado" && erro.codigo !== "posto_nao_encontrado";
}

/** Só para testes: troca cofre e push e zera o estado em memória. */
export function prepararAparelhoParaTeste(dubles: { cofre?: Cofre; push?: ProvedorDePush } = {}) {
  cofre = dubles.cofre ?? cofreAsyncStorage;
  push = dubles.push ?? semPush;
  leitura = null;
  estado = { carregado: false, credencial: null, expirou: false };
}
