/**
 * O que o app carrega — NÃO o que a API devolve.
 *
 * A forma do fio é `unknown`: só existe dentro de `borda.ts`, que a converte
 * nestes tipos. O que está aqui é o que pode entrar na árvore de componentes
 * e — ponto que só existe no app — no CACHE OFFLINE em disco.
 *
 * A separação é a mesma defesa do portal (política de linguagem, "entrada
 * tolerante, saída restrita"): `localizador`, hashes e ids de evidência são
 * dado de auditoria. No app o risco não é o payload de hidratação, é o
 * AsyncStorage: o que entra no cache fica gravado no aparelho. Por isso a
 * borda (`borda.ts`) é uma lista de permissão campo a campo, e o cache só
 * recebe o que passou por ela.
 */

/**
 * Tipos de fato exibidos. `atendimento` (F06, Sindec/Procon) saiu da ficha
 * pública por decisão de produto de 2026-12-17, até o gate de privacidade: a
 * borda descarta o tipo e a fonte antes de chegar à tela ou ao cache.
 */
export type TipoFato = "cadastro" | "pmqc" | "preco" | "autuacao" | "aferição";

/**
 * CONVENÇÃO DOS CAMPOS NOVOS (histórias APP-01 a APP-12 do backlog do app).
 *
 * A API de produção ainda não serve esses campos. Por isso cada um é
 * OPCIONAL aqui, com três estados que a tela distingue:
 *
 * - `undefined` (campo ausente): a API consultada não serve o campo. A tela
 *   volta ao comportamento anterior ou mostra o recurso como indisponível.
 * - `null`: a API serve o campo e diz que NÃO há dado público vinculado.
 *   Ausência de registro, nunca atestado.
 * - valor: o dado, como a API o entregou.
 */

export interface Fato {
  tipo: TipoFato;
  data_validade: string;
  descricao: string;
  fonte: string;
  fonte_rotulo?: string;
}

export type ClassificacaoPMQC = "conforme" | "não conforme" | "não classificado";

export interface ContagensPMQC {
  conforme: number;
  nao_conforme: number;
  nao_classificado: number;
}

export interface EnsaioPMQC {
  ensaio: string;
  resultado: string | null;
  unidade: string | null;
  /** Triestado da fonte. Coerção por truthy/falsy é proibida. */
  conforme: boolean | null;
  classificacao: ClassificacaoPMQC;
  fonte: string;
  fonte_rotulo?: string;
  data_coleta: string;
}

export interface AgrupamentoPMQC {
  data_coleta: string;
  produto: string;
  produto_rotulo?: string;
  grupo_produto: string | null;
  fonte: string;
  fonte_rotulo?: string;
  contagens: ContagensPMQC;
  ensaios: EnsaioPMQC[];
}

export interface QualidadeCombustivel {
  identidade_agrupamento: "derivada";
  limite: number;
  truncado: boolean;
  agrupamentos: AgrupamentoPMQC[];
}

/** Frescor de uma fonte na ficha (`FrescorFonte` no contrato). */
export interface CargaFonte {
  fonte: string;
  fonte_rotulo?: string;
  /** Quando a PLATAFORMA leu a fonte. Não é a data do dado. */
  coletado_em: string;
  /** Início (inclusive) do período a que o dado se refere; `null` = a fonte não declara. */
  referencia_inicio?: string | null;
  /** Fim EXCLUSIVO do período: o último dia coberto é o anterior a este. */
  referencia_fim?: string | null;
  /** Data de publicação declarada pela própria fonte; `null` = não informada. */
  publicado_em?: string | null;
}

export type FonteGeo = "GEO-ANP" | "GEO-01";

/** Como a fonte permite afirmar a situação: hoje só "consta na relação da ANP". */
export interface SituacaoCadastral {
  codigo: string;
  /** Frase pronta da API, factual. Não é atestado de operação nem de conformidade. */
  descricao: string;
  autorizacao: string | null;
  data_publicacao_autorizacao: string | null;
  vigente_desde: string | null;
  fonte: string;
  fonte_rotulo?: string;
}

/** Evidência de posição escolhida pela API — não é coordenada oficial. */
export interface LocalizacaoPosto {
  latitude: number;
  longitude: number;
  fonte: FonteGeo;
  fonte_rotulo?: string;
  coletado_em: string;
}

export interface Posto {
  posto_id: string;
  versao_snapshot: string;
  as_of: string;
  razao_social: string | null;
  cnpj: string | null;
  bandeira: string | null;
  endereco: string | null;
  municipio: string | null;
  uf: string | null;
  cadastro_desde: string | null;
  cargas: CargaFonte[];
  fatos_recentes: Fato[];
  qualidade_combustivel: QualidadeCombustivel;
  /** APP-09. `undefined` = a API não serve o campo. */
  situacao_cadastral?: SituacaoCadastral;
  /** APP-05. `null` = sem posição viva no `as_of`; `undefined` = campo não servido. */
  localizacao?: LocalizacaoPosto | null;
  /**
   * APP-20. O que o PRÓPRIO POSTO informou. `undefined` = campo não servido;
   * `null` = nada publicado, ficha com `as_of` ou leitura indisponível.
   */
  declarado?: Declarado | null;
  /** APP-21. Manifestações do posto sobre fatos exibidos; `undefined` = não servido. */
  contraditorio?: Manifestacao[];
}

/* -------------------------------------------------------------------------- */
/* Declarado pelo estabelecimento (APP-20) e contraditório (APP-21)            */
/* -------------------------------------------------------------------------- */

/**
 * Todo texto destes blocos é TEXTO PURO do posto: exibido em `<Texto>`, nunca
 * interpretado. Nada aqui é dado oficial nem se funde com campo oficial.
 */
export interface HorarioDeclarado {
  dias: string[];
  abre: string;
  fecha: string;
  excecoes: string[];
  declarado_em: string;
}

export interface ServicoDeclarado {
  nome: string;
  descricao: string | null;
  declarado_em: string;
}

export interface PagamentoDeclarado {
  forma: string;
  rotulo: string;
  declarado_em: string;
}

/** Preço INFORMADO PELO POSTO. Não é observação da ANP e nunca a substitui. */
export interface PrecoDeclarado {
  produto: string;
  valor: number;
  unidade: string;
  forma_pagamento: string | null;
  inicio: string;
  fim: string | null;
  declarado_em: string;
}

/** Publicidade do posto: sempre exibida como tal. */
export interface PromocaoDeclarada {
  titulo: string;
  texto: string;
  condicoes: string | null;
  valido_ate: string | null;
  rotulo: string;
  declarado_em: string;
}

export interface Declarado {
  natureza: "declarado_pelo_estabelecimento";
  /** Rótulo de origem pronto ("Informado pelo posto"). Sempre exibido. */
  rotulo: string;
  aviso: string;
  /** Opaco: só serve para comparar igualdade. */
  versao: string;
  publicado_em: string;
  horario: HorarioDeclarado[];
  servicos: ServicoDeclarado[];
  pagamento: PagamentoDeclarado[];
  precos: PrecoDeclarado[];
  promocoes: PromocaoDeclarada[];
}

export type EstadoManifestacao = "em_revisao" | "respondido";

export interface Manifestacao {
  /** `secao[:parte...]`, ex. `fatos_recentes:autuacao:2026-11-03`. */
  fato_ref: string;
  estado: EstadoManifestacao;
  /** Só em `respondido`. Texto do posto, não da plataforma. */
  manifestacao: string | null;
  /** Dia em que o item passou a ser exibido neste estado. */
  data: string;
  rotulo: string;
  aviso: string | null;
}

/* -------------------------------------------------------------------------- */
/* Alertas (APP-31)                                                            */
/* -------------------------------------------------------------------------- */

export type TipoAlerta = "qualidade_pmqc" | "preco_semanal" | "cadastro";

/** Credencial do aparelho. Vive só no cofre do aparelho, nunca no cache de consultas. */
export interface CredencialAparelho {
  aparelho_id: string;
  segredo: string;
}

export interface EstadoAparelho {
  aparelho_id: string;
  push_registrado: boolean;
  assinaturas: number;
  limite_assinaturas: number;
  inatividade_expira_dias: number;
}

export interface AssinaturaAlerta {
  posto_id: string;
  tipo: TipoAlerta;
  tipo_rotulo: string;
  criada_em: string;
}

export interface ListaAssinaturas {
  limite_assinaturas: number;
  itens: AssinaturaAlerta[];
}

export interface Alerta {
  alerta_id: number;
  posto_id: string;
  tipo: TipoAlerta;
  tipo_rotulo: string;
  titulo: string;
  o_que_disparou: string;
  cobertura: string;
  o_que_fazer: string;
  data_referencia: string;
  fonte: string;
  fonte_rotulo: string;
  criado_em: string;
}

export interface PaginaAlertas {
  itens: Alerta[];
  proximo_cursor: string | null;
}

/** Campos de disponibilidade do cartão de lista (APP-01). */
export interface DisponibilidadeDeDado {
  /** Logradouro e número do cadastro; `null` = a fonte não publicou. */
  endereco?: string | null;
  /** Data da coleta PMQC vinculada mais recente; `null` = nenhuma amostra vinculada. */
  ultima_coleta_pmqc?: string | null;
  /** Domingo da semana ANP mais recente com preço; `null` = nenhum preço publicado. */
  ultima_pesquisa_preco?: string | null;
}

export interface PostoResumo extends DisponibilidadeDeDado {
  posto_id: string;
  razao_social: string | null;
  bandeira: string | null;
  municipio: string | null;
  uf: string | null;
}

export type OrdemPostos = "posto_id" | "nome";

/** Recorte EFETIVAMENTE aplicado à coleção; `null` = filtro não aplicado. */
export interface FiltrosPostos {
  uf: string | null;
  municipio: string | null;
  bandeira: string | null;
  produto: string | null;
  com_resultado_qualidade: boolean | null;
  com_preco_ultima_pesquisa: boolean | null;
  com_posicao_anp: boolean | null;
}

export interface PaginaPostos {
  itens: PostoResumo[];
  proximo_cursor: string | null;
  as_of: string;
  /** Eco antifalha-silenciosa: `null` significa que NENHUMA busca textual foi aplicada. */
  busca: string | null;
  /** APP-02. `undefined` = a API não ecoa filtros (não os aplica). */
  filtros?: FiltrosPostos;
  ordem?: OrdemPostos;
}

export interface MediaRegional {
  escopo: "municipio" | "uf";
  nome: string;
  uf: string;
  media: number;
  /** Postos DISTINTOS por trás da média (cobertura), nunca linhas. */
  amostras: number;
  /** APP-06: juízo sobre a MÉDIA (piso versionado no backend), nunca sobre o posto. */
  cobertura_suficiente?: boolean;
}

export interface ItemContextoRegional {
  produto: string;
  produto_rotulo?: string;
  preco_posto: number;
  unidade: string | null;
  semana_inicio: string;
  semana_fim: string;
  fonte: string;
  fonte_rotulo?: string;
  medias: MediaRegional[];
}

export interface ContextoRegional {
  posto_id: string;
  as_of: string;
  itens: ItemContextoRegional[];
}

export interface PontoMapa extends DisponibilidadeDeDado {
  posto_id: string;
  razao_social: string | null;
  bandeira: string | null;
  municipio: string | null;
  uf: string | null;
  latitude: number;
  longitude: number;
  distancia_m: number | null;
  /** GEO-ANP = posição publicada pela ANP; GEO-01 = estimada pelo endereço. */
  fonte: FonteGeo;
  fonte_rotulo?: string;
  coletado_em: string;
}

export interface MapaPostos {
  itens: PontoMapa[];
  truncado: boolean;
  modo: "bbox" | "raio";
  limite: number;
  as_of: string;
}

/** Uma observação de preço: posto × produto × semana ANP (APP-03). */
export interface PrecoSemanal {
  posto_id: string;
  produto: string;
  produto_rotulo?: string;
  /** Nominal, na unidade da fonte. `null` = publicado sem preço — nunca zero. */
  valor_venda: number | null;
  unidade: string | null;
  semana_inicio: string;
  /** Fim EXCLUSIVO da semana ANP. */
  semana_fim: string;
  fonte: string;
  fonte_rotulo?: string;
}

export interface PaginaPrecos {
  itens: PrecoSemanal[];
  proximo_cursor: string | null;
  as_of: string;
  /** Eco do posto pedido; `null` = o filtro por posto NÃO foi aplicado. */
  posto_id_aplicado: string | null;
}

/** Histórico tipado do posto (APP-04). Campos já estruturados por tipo. */
export interface HistoricoCadastro {
  tipo: "cadastro";
  data_validade: string;
  fonte: string;
  razao_social: string | null;
  cnpj: string | null;
  bandeira: string | null;
  endereco: string | null;
  municipio: string | null;
  uf: string | null;
}

export interface HistoricoPMQC {
  tipo: "pmqc";
  data_validade: string;
  fonte: string;
  data_coleta: string;
  produto: string;
  grupo_produto: string | null;
  ensaio: string;
  resultado: string | null;
  unidade: string | null;
  conforme: boolean | null;
  classificacao: ClassificacaoPMQC;
}

export interface HistoricoPreco {
  tipo: "preco";
  data_validade: string;
  fonte: string;
  produto: string;
  valor_venda: number | null;
  unidade: string | null;
  semana_inicio: string;
  semana_fim: string;
}

export type ItemHistorico = HistoricoCadastro | HistoricoPMQC | HistoricoPreco;

export interface PaginaHistorico {
  posto_id: string;
  as_of: string;
  itens: ItemHistorico[];
  proximo_cursor: string | null;
}

/** Município com posto vigente na UF (APP-08), na grafia da fonte. */
export interface Municipio {
  nome: string;
  uf: string;
}

export interface ListaMunicipios {
  uf: string;
  as_of: string;
  itens: Municipio[];
}

export interface CargaSaude {
  fonte: string;
  fonte_rotulo?: string;
  coletado_em: string;
  /** APP-07, mesma semântica de `CargaFonte`. */
  referencia_inicio?: string | null;
  referencia_fim?: string | null;
}

export interface ExecucaoSaude {
  fonte: string;
  ultima_execucao: string;
  acao: string;
}

export interface Saude {
  estado: string;
  versao_snapshot: string;
  cargas: CargaSaude[];
  execucoes: ExecucaoSaude[];
}

/** Erro RFC 9457 devolvido pela API. */
export interface Problema {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  codigo?: string;
  correlation_id?: string;
}
