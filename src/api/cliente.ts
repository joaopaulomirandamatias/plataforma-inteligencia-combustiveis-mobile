/**
 * Cliente HTTP da API pública da plataforma.
 *
 * O app é um canal de entrega: não fala com banco, não tem regra de negócio e
 * só chama operações com `x-estado: implemented` no `openapi.yaml`. A lista
 * abaixo É a allowlist — operação `planned` ou `restricted` não tem função
 * aqui, e a ausência é deliberada.
 *
 * A API é anônima: nenhuma credencial de pessoa é enviada. A única exceção é
 * o segredo do APARELHO nas rotas de alertas (APP-31), no cabeçalho
 * `X-Aparelho-Segredo`, e só depois de o usuário ligar os alertas.
 *
 * Rotas e parâmetros NOVOS (APP-02, APP-03, APP-04, APP-08) ainda não estão
 * na API de produção. Rota nova que responda 404 chega às telas como
 * `nao_encontrado` e vira "indisponível". Parâmetro novo só é enviado quando
 * o usuário o escolheu, e o efeito dele só é aceito com o ECO da API: uma
 * API que ignorasse o parâmetro devolveria a lista sem o recorte, e o app a
 * mostraria como se fosse o resultado pedido.
 */
import {
  paraAparelhoRegistrado,
  paraAssinatura,
  paraContextoRegional,
  paraEstadoAparelho,
  paraListaAssinaturas,
  paraPaginaAlertas,
  paraListaMunicipios,
  paraMapaPostos,
  paraPaginaHistorico,
  paraPaginaPostos,
  paraPaginaPrecos,
  paraPosto,
  paraSaude,
  RespostaForaDoContrato,
} from "@/api/borda";
import type {
  AssinaturaAlerta,
  ContextoRegional,
  CredencialAparelho,
  EstadoAparelho,
  ListaAssinaturas,
  PaginaAlertas,
  TipoAlerta,
  ListaMunicipios,
  MapaPostos,
  OrdemPostos,
  PaginaHistorico,
  PaginaPostos,
  Posto,
  PrecoSemanal,
  Problema,
  Saude,
} from "@/api/tipos";

const ORIGEM_PADRAO = "https://pic-api-production.up.railway.app";
const TEMPO_LIMITE_MS = 10_000;

export function origemDaApi(): string {
  const configurada = process.env.EXPO_PUBLIC_PIC_API_URL?.trim().replace(/\/+$/, "");
  return configurada || ORIGEM_PADRAO;
}

export type MotivoFalha =
  | "sem_conexao"
  | "tempo_esgotado"
  | "nao_encontrado"
  | "recusada"
  | "indisponivel"
  /** 401 das rotas de aparelho: credencial desconhecida, apagada ou expirada. */
  | "nao_autorizado";

/**
 * Toda falha de consulta chega às telas nesta forma. `motivo` decide a
 * mensagem; `codigo` é o código de domínio da API (ex.: `busca_curta`).
 */
export class FalhaDeConsulta extends Error {
  constructor(
    public readonly motivo: MotivoFalha,
    public readonly status: number | null = null,
    public readonly codigo: string | null = null,
  ) {
    super(`Consulta falhou: ${motivo}${codigo ? ` (${codigo})` : ""}`);
    this.name = "FalhaDeConsulta";
  }
}

type Parametros = Record<string, string | number | boolean | null | undefined>;

export function montarUrl(caminho: string, parametros: Parametros = {}): string {
  const consulta = Object.entries(parametros)
    .filter((par): par is [string, string | number | boolean] => par[1] !== null && par[1] !== undefined && par[1] !== "")
    .map(([chave, valor]) => `${encodeURIComponent(chave)}=${encodeURIComponent(String(valor))}`)
    .join("&");
  return `${origemDaApi()}${caminho}${consulta ? `?${consulta}` : ""}`;
}

interface Pedido {
  metodo?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  parametros?: Parametros;
  corpo?: unknown;
  /** Credencial do aparelho (APP-31). O segredo vai só no cabeçalho. */
  segredo?: string;
  sinal?: AbortSignal;
}

async function pedir(caminho: string, pedido: Pedido = {}): Promise<unknown> {
  const { metodo = "GET", parametros, corpo, segredo, sinal } = pedido;
  const controle = new AbortController();
  let esgotou = false;
  const relogio = setTimeout(() => {
    esgotou = true;
    controle.abort();
  }, TEMPO_LIMITE_MS);
  const aoCancelar = () => controle.abort();
  sinal?.addEventListener("abort", aoCancelar);

  const cabecalhos: Record<string, string> = { Accept: "application/json" };
  if (corpo !== undefined) cabecalhos["Content-Type"] = "application/json";
  if (segredo !== undefined) cabecalhos["X-Aparelho-Segredo"] = segredo;

  let resposta: Response;
  try {
    resposta = await fetch(montarUrl(caminho, parametros), {
      method: metodo,
      headers: cabecalhos,
      ...(corpo !== undefined ? { body: JSON.stringify(corpo) } : {}),
      signal: controle.signal,
    });
  } catch {
    throw new FalhaDeConsulta(esgotou ? "tempo_esgotado" : "sem_conexao");
  } finally {
    clearTimeout(relogio);
    sinal?.removeEventListener("abort", aoCancelar);
  }

  if (!resposta.ok) {
    let problema: Problema = {};
    try {
      problema = (await resposta.json()) as Problema;
    } catch {
      // corpo ausente ou não-JSON: o status já basta para classificar.
    }
    const codigo = typeof problema.codigo === "string" ? problema.codigo : null;
    if (resposta.status === 404) throw new FalhaDeConsulta("nao_encontrado", 404, codigo);
    if (resposta.status === 401) throw new FalhaDeConsulta("nao_autorizado", 401, codigo);
    if (resposta.status === 400 || resposta.status === 409 || resposta.status === 422) {
      throw new FalhaDeConsulta("recusada", resposta.status, codigo);
    }
    throw new FalhaDeConsulta("indisponivel", resposta.status, codigo);
  }

  if (resposta.status === 204) return null;
  try {
    return await resposta.json();
  } catch {
    throw new FalhaDeConsulta("indisponivel", resposta.status);
  }
}

function obter(caminho: string, parametros?: Parametros, sinal?: AbortSignal): Promise<unknown> {
  return pedir(caminho, { parametros, sinal });
}

/** Aplica a borda; resposta fora do contrato vira indisponibilidade honesta. */
function naBorda<T>(converter: (bruto: unknown) => T, bruto: unknown): T {
  try {
    return converter(bruto);
  } catch (erro) {
    if (erro instanceof RespostaForaDoContrato) throw new FalhaDeConsulta("indisponivel", 200, "fora_do_contrato");
    throw erro;
  }
}

/** Filtros declarados da coleção (APP-02). Falam de EXISTÊNCIA de dado, nunca do conteúdo. */
export interface FiltrosDeclarados {
  produto?: string;
  bandeira?: string;
  com_resultado_qualidade?: boolean;
  com_preco_ultima_pesquisa?: boolean;
  com_posicao_anp?: boolean;
  /** `posto_id` é o padrão da API e nunca é enviado. */
  ordem?: OrdemPostos;
}

export interface FiltroPostos extends FiltrosDeclarados {
  q?: string;
  uf?: string;
  municipio?: string;
  cursor?: string | null;
  limite?: number;
}

/** Teto de páginas seguidas na série de um posto: 8 semanas cabem em uma. */
const PAGINAS_DA_SERIE = 3;

export const BUSCA_MINIMA = 3;

export const api = {
  /** `GET /saude` — frescor das fontes. */
  async saude(sinal?: AbortSignal): Promise<Saude> {
    return naBorda(paraSaude, await obter("/saude", undefined, sinal));
  },

  /** `GET /v1/postos` — coleção com cursor keyset opaco. */
  async postos(filtro: FiltroPostos, sinal?: AbortSignal): Promise<PaginaPostos> {
    const bruto = await obter(
      "/v1/postos",
      {
        q: filtro.q,
        uf: filtro.uf,
        municipio: filtro.municipio,
        produto: filtro.produto,
        bandeira: filtro.bandeira,
        com_resultado_qualidade: filtro.com_resultado_qualidade,
        com_preco_ultima_pesquisa: filtro.com_preco_ultima_pesquisa,
        com_posicao_anp: filtro.com_posicao_anp,
        ordem: filtro.ordem === "nome" ? "nome" : undefined,
        cursor: filtro.cursor,
        limit: filtro.limite ?? 30,
      },
      sinal,
    );
    return naBorda(paraPaginaPostos, bruto);
  },

  /** `GET /v1/postos/{posto_id}` — ficha as-of. */
  async posto(postoId: string, asOf?: string | null, sinal?: AbortSignal): Promise<Posto> {
    return naBorda(paraPosto, await obter(`/v1/postos/${encodeURIComponent(postoId)}`, { as_of: asOf }, sinal));
  },

  /** `GET /v1/postos/{posto_id}/contexto-regional`. */
  async contextoRegional(postoId: string, asOf?: string | null, sinal?: AbortSignal): Promise<ContextoRegional> {
    const bruto = await obter(
      `/v1/postos/${encodeURIComponent(postoId)}/contexto-regional`,
      { as_of: asOf },
      sinal,
    );
    return naBorda(paraContextoRegional, bruto);
  },

  /** `GET /v1/postos/mapa` no modo raio — a distância é calculada pelo servidor. */
  async postosProximos(
    centro: { latitude: number; longitude: number },
    raioMetros: number,
    sinal?: AbortSignal,
  ): Promise<MapaPostos> {
    const bruto = await obter(
      "/v1/postos/mapa",
      { lat: centro.latitude, lon: centro.longitude, raio_m: raioMetros, limit: 200 },
      sinal,
    );
    return naBorda(paraMapaPostos, bruto);
  },

  /**
   * `GET /v1/precos?posto_id=` — observações de UM posto num período (APP-03).
   *
   * Só aceita a resposta se a API ecoar o posto em `filtros.posto_id`: uma API
   * sem esse filtro devolveria preços de outros postos, e o gráfico seria de
   * outro lugar. Sem o eco, a série é tratada como indisponível.
   */
  async precosDoPosto(
    postoId: string,
    periodo: { semana_de: string; semana_ate: string },
    asOf?: string | null,
    sinal?: AbortSignal,
  ): Promise<PrecoSemanal[]> {
    const itens: PrecoSemanal[] = [];
    let cursor: string | null = null;
    for (let pagina = 0; pagina < PAGINAS_DA_SERIE; pagina += 1) {
      const bruto = await obter(
        "/v1/precos",
        { posto_id: postoId, semana_de: periodo.semana_de, semana_ate: periodo.semana_ate, as_of: asOf, cursor, limit: 200 },
        sinal,
      );
      const resposta = naBorda(paraPaginaPrecos, bruto);
      if (resposta.posto_id_aplicado !== postoId || resposta.itens.some((item) => item.posto_id !== postoId)) {
        throw new FalhaDeConsulta("indisponivel", 200, "filtro_nao_aplicado");
      }
      itens.push(...resposta.itens);
      cursor = resposta.proximo_cursor;
      if (!cursor) break;
    }
    return itens;
  },

  /** `GET /v1/postos/{posto_id}/historico` — fatos tipados, cursor keyset (APP-04). */
  async historico(
    postoId: string,
    asOf?: string | null,
    cursor?: string | null,
    sinal?: AbortSignal,
  ): Promise<PaginaHistorico> {
    const bruto = await obter(
      `/v1/postos/${encodeURIComponent(postoId)}/historico`,
      { as_of: asOf, cursor, limit: 100 },
      sinal,
    );
    return naBorda(paraPaginaHistorico, bruto);
  },

  /** `GET /v1/municipios?uf=` — cidades com posto vigente na UF (APP-08). */
  async municipios(uf: string, sinal?: AbortSignal): Promise<ListaMunicipios> {
    return naBorda(paraListaMunicipios, await obter("/v1/municipios", { uf }, sinal));
  },

  /* ---------------------------- alertas (APP-31) ---------------------------- */

  /**
   * `POST /v1/aparelhos`. Só é chamado depois do consentimento explícito na
   * tela de Alertas. O corpo leva no máximo o token de push; `{}` registra
   * sem push (a central funciona igual).
   */
  async registrarAparelho(
    tokenPush: string | null,
  ): Promise<{ credencial: CredencialAparelho; estado: EstadoAparelho }> {
    const corpo = tokenPush ? { token_push: tokenPush } : {};
    return naBorda(paraAparelhoRegistrado, await pedir("/v1/aparelhos", { metodo: "POST", corpo }));
  },

  /** `PATCH /v1/aparelhos/{id}` — troca ou desliga (`null`) o token de push. */
  async atualizarAparelho(credencial: CredencialAparelho, tokenPush: string | null): Promise<EstadoAparelho> {
    const bruto = await pedir(`/v1/aparelhos/${encodeURIComponent(credencial.aparelho_id)}`, {
      metodo: "PATCH",
      corpo: { token_push: tokenPush },
      segredo: credencial.segredo,
    });
    return naBorda(paraEstadoAparelho, bruto);
  },

  /** `DELETE /v1/aparelhos/{id}` — apaga aparelho, token, assinaturas e central. */
  async apagarAparelho(credencial: CredencialAparelho): Promise<void> {
    await pedir(`/v1/aparelhos/${encodeURIComponent(credencial.aparelho_id)}`, {
      metodo: "DELETE",
      segredo: credencial.segredo,
    });
  },

  /** `GET /v1/aparelhos/{id}/assinaturas`. */
  async assinaturas(credencial: CredencialAparelho, sinal?: AbortSignal): Promise<ListaAssinaturas> {
    const bruto = await pedir(`/v1/aparelhos/${encodeURIComponent(credencial.aparelho_id)}/assinaturas`, {
      segredo: credencial.segredo,
      sinal,
    });
    return naBorda(paraListaAssinaturas, bruto);
  },

  /** `PUT /v1/aparelhos/{id}/assinaturas/{posto_id}/{tipo}` — idempotente. */
  async assinar(credencial: CredencialAparelho, postoId: string, tipo: TipoAlerta): Promise<AssinaturaAlerta> {
    const bruto = await pedir(
      `/v1/aparelhos/${encodeURIComponent(credencial.aparelho_id)}/assinaturas/${encodeURIComponent(postoId)}/${encodeURIComponent(tipo)}`,
      { metodo: "PUT", segredo: credencial.segredo },
    );
    return naBorda(paraAssinatura, bruto);
  },

  /** `DELETE /v1/aparelhos/{id}/assinaturas/{posto_id}/{tipo}` — idempotente. */
  async desassinar(credencial: CredencialAparelho, postoId: string, tipo: TipoAlerta): Promise<void> {
    await pedir(
      `/v1/aparelhos/${encodeURIComponent(credencial.aparelho_id)}/assinaturas/${encodeURIComponent(postoId)}/${encodeURIComponent(tipo)}`,
      { metodo: "DELETE", segredo: credencial.segredo },
    );
  },

  /** `GET /v1/aparelhos/{id}/alertas` — central, do mais novo ao mais antigo. */
  async alertas(credencial: CredencialAparelho, cursor?: string | null, sinal?: AbortSignal): Promise<PaginaAlertas> {
    const bruto = await pedir(`/v1/aparelhos/${encodeURIComponent(credencial.aparelho_id)}/alertas`, {
      parametros: { cursor, limit: 50 },
      segredo: credencial.segredo,
      sinal,
    });
    return naBorda(paraPaginaAlertas, bruto);
  },
};
