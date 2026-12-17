/**
 * A borda: converte o que veio do fio no que o app pode carregar e GRAVAR.
 *
 * Lista de permissão, campo a campo. Campo novo que a API passe a expor não
 * atravessa para a tela nem para o cache em disco até alguém incluí-lo aqui
 * conscientemente (política de linguagem, decisão de 2026-08-08).
 *
 * Ficam do lado de fora, sempre: `localizador`, `resultado_sha256`,
 * `resultado_chave`, `evidencia_id`, `carga_id`, `provedor`,
 * `versao_provedor`. São dado de auditoria da plataforma, não do consumidor.
 *
 * Campos NOVOS do contrato (APP-01 a APP-12) são opcionais aqui: a API de
 * produção ainda não os serve. Campo ausente fica ausente (`undefined`, e a
 * tela volta ao comportamento anterior); `null` servido continua `null`
 * ("sem dado público vinculado"). Um bloco novo malformado é descartado como
 * se não tivesse sido servido — ele não derruba a ficha que já funcionava.
 *
 * A borda também valida o mínimo que as telas presumem. Resposta fora do
 * contrato vira `RespostaForaDoContrato` — melhor uma mensagem honesta de
 * indisponibilidade do que uma tela montada sobre `undefined`.
 */
import { termosBloqueados } from "@/lib/politica";
import type {
  AgrupamentoPMQC,
  Alerta,
  AssinaturaAlerta,
  CredencialAparelho,
  Declarado,
  EstadoAparelho,
  EstadoManifestacao,
  HorarioDeclarado,
  ListaAssinaturas,
  Manifestacao,
  PagamentoDeclarado,
  PaginaAlertas,
  PrecoDeclarado,
  PromocaoDeclarada,
  ServicoDeclarado,
  TipoAlerta,
  ClassificacaoPMQC,
  ContextoRegional,
  EnsaioPMQC,
  CargaFonte,
  DisponibilidadeDeDado,
  Fato,
  FiltrosPostos,
  FonteGeo,
  ItemContextoRegional,
  ItemHistorico,
  ListaMunicipios,
  LocalizacaoPosto,
  MapaPostos,
  MediaRegional,
  PaginaHistorico,
  PaginaPostos,
  PaginaPrecos,
  PontoMapa,
  Posto,
  PostoResumo,
  PrecoSemanal,
  QualidadeCombustivel,
  Saude,
  SituacaoCadastral,
  TipoFato,
} from "@/api/tipos";

export class RespostaForaDoContrato extends Error {
  constructor(onde: string) {
    super(`Resposta fora do contrato em ${onde}`);
    this.name = "RespostaForaDoContrato";
  }
}

type Bruto = Record<string, unknown>;

function objeto(valor: unknown, onde: string): Bruto {
  if (valor === null || typeof valor !== "object" || Array.isArray(valor)) {
    throw new RespostaForaDoContrato(onde);
  }
  return valor as Bruto;
}

function lista(valor: unknown, onde: string): unknown[] {
  if (!Array.isArray(valor)) throw new RespostaForaDoContrato(onde);
  return valor;
}

function texto(valor: unknown, onde: string): string {
  if (typeof valor !== "string") throw new RespostaForaDoContrato(onde);
  return valor;
}

function textoOuNulo(valor: unknown): string | null {
  return typeof valor === "string" && valor.trim() !== "" ? valor : null;
}

function numero(valor: unknown, onde: string): number {
  if (typeof valor !== "number" || !Number.isFinite(valor)) throw new RespostaForaDoContrato(onde);
  return valor;
}

function booleano(valor: unknown, onde: string): boolean {
  if (typeof valor !== "boolean") throw new RespostaForaDoContrato(onde);
  return valor;
}

/* ---------------------------- campos opcionais ---------------------------- */

/** Remove as chaves `undefined`: campo não servido não vira chave no cache. */
function semAusentes<T extends object>(valor: T): T {
  for (const chave of Object.keys(valor) as (keyof T)[]) {
    if (valor[chave] === undefined) delete valor[chave];
  }
  return valor;
}

/** Rótulo de apresentação vindo da API (APP-06); vazio ou ausente = não servido. */
function rotulo(valor: unknown): string | undefined {
  return typeof valor === "string" && valor.trim() !== "" ? valor : undefined;
}

/**
 * Texto/data opcional com três estados: ausente → `undefined`, `null` → `null`,
 * texto → texto. Tipo inesperado é tratado como não servido.
 */
function opcional(o: Bruto, campo: string): string | null | undefined {
  if (!(campo in o)) return undefined;
  const valor = o[campo];
  if (valor === null) return null;
  if (typeof valor === "string") return valor.trim() === "" ? null : valor;
  return undefined;
}

function disponibilidade(o: Bruto): DisponibilidadeDeDado {
  return {
    endereco: opcional(o, "endereco"),
    ultima_coleta_pmqc: opcional(o, "ultima_coleta_pmqc"),
    ultima_pesquisa_preco: opcional(o, "ultima_pesquisa_preco"),
  };
}

// `atendimento` (F06) não está na lista: saiu da ficha pública em 2026-12-17,
// até o gate de privacidade. Fato desse tipo é descartado aqui, antes da tela
// e do cache em disco.
const TIPOS_FATO: readonly TipoFato[] = ["cadastro", "pmqc", "preco", "autuacao", "aferição"];

/** Fontes fora da ficha pública: a carga delas não é exibida nem gravada. */
const FONTES_FORA_DA_FICHA: readonly string[] = ["F06"];

function fato(bruto: unknown): Fato | null {
  const f = objeto(bruto, "fato");
  const tipo = f.tipo as TipoFato;
  // Tipo desconhecido é descartado, não exibido: a ficha só mostra fato cujo
  // tipo tem contrato público aprovado.
  if (!TIPOS_FATO.includes(tipo)) return null;
  if (typeof f.fonte === "string" && FONTES_FORA_DA_FICHA.includes(f.fonte.trim().toUpperCase())) return null;
  return semAusentes({
    tipo,
    data_validade: texto(f.data_validade, "fato.data_validade"),
    descricao: typeof f.descricao === "string" ? f.descricao : "",
    fonte: texto(f.fonte, "fato.fonte"),
    fonte_rotulo: rotulo(f.fonte_rotulo),
  });
}

/**
 * Mapeamento FECHADO do triestado: `true` → conforme, `false` → não conforme,
 * `null` → não classificado. Qualquer outra coisa (0, "", undefined) é
 * resposta fora do contrato — nunca é coagida.
 */
export function classificar(conforme: unknown): ClassificacaoPMQC {
  if (conforme === true) return "conforme";
  if (conforme === false) return "não conforme";
  if (conforme === null) return "não classificado";
  throw new RespostaForaDoContrato("ensaio.conforme");
}

function ensaio(bruto: unknown): EnsaioPMQC {
  const e = objeto(bruto, "ensaio");
  const conforme = e.conforme as boolean | null;
  return semAusentes({
    ensaio: texto(e.ensaio, "ensaio.ensaio"),
    resultado: textoOuNulo(e.resultado),
    unidade: textoOuNulo(e.unidade),
    conforme,
    // A classificação exibida deriva do triestado, não do texto recebido:
    // assim rótulo e contagem nunca divergem entre si.
    classificacao: classificar(conforme),
    fonte: texto(e.fonte, "ensaio.fonte"),
    fonte_rotulo: rotulo(e.fonte_rotulo),
    data_coleta: texto(e.data_coleta, "ensaio.data_coleta"),
  });
}

function agrupamento(bruto: unknown): AgrupamentoPMQC {
  const a = objeto(bruto, "agrupamento");
  const c = objeto(a.contagens, "agrupamento.contagens");
  return semAusentes({
    data_coleta: texto(a.data_coleta, "agrupamento.data_coleta"),
    produto: texto(a.produto, "agrupamento.produto"),
    produto_rotulo: rotulo(a.produto_rotulo),
    grupo_produto: textoOuNulo(a.grupo_produto),
    fonte: texto(a.fonte, "agrupamento.fonte"),
    fonte_rotulo: rotulo(a.fonte_rotulo),
    contagens: {
      conforme: numero(c.conforme, "contagens.conforme"),
      nao_conforme: numero(c.nao_conforme, "contagens.nao_conforme"),
      nao_classificado: numero(c.nao_classificado, "contagens.nao_classificado"),
    },
    ensaios: lista(a.ensaios, "agrupamento.ensaios").map(ensaio),
  });
}

function qualidade(bruto: unknown): QualidadeCombustivel {
  const q = objeto(bruto, "qualidade_combustivel");
  if (q.identidade_agrupamento !== "derivada") {
    throw new RespostaForaDoContrato("qualidade_combustivel.identidade_agrupamento");
  }
  return {
    identidade_agrupamento: "derivada",
    limite: numero(q.limite, "qualidade_combustivel.limite"),
    truncado: booleano(q.truncado, "qualidade_combustivel.truncado"),
    agrupamentos: lista(q.agrupamentos, "qualidade_combustivel.agrupamentos").map(agrupamento),
  };
}

function carga(bruta: unknown): CargaFonte {
  const c = objeto(bruta, "posto.cargas");
  // `carga_id` é dado de auditoria e fica de fora.
  return semAusentes({
    fonte: texto(c.fonte, "carga.fonte"),
    fonte_rotulo: rotulo(c.fonte_rotulo),
    coletado_em: texto(c.coletado_em, "carga.coletado_em"),
    referencia_inicio: opcional(c, "referencia_inicio"),
    referencia_fim: opcional(c, "referencia_fim"),
    publicado_em: opcional(c, "publicado_em"),
  });
}

/** APP-09. Ausente ou malformada → `undefined` (a ficha segue como antes). */
function situacao(valor: unknown): SituacaoCadastral | undefined {
  if (valor === null || typeof valor !== "object" || Array.isArray(valor)) return undefined;
  const s = valor as Bruto;
  if (typeof s.codigo !== "string" || typeof s.descricao !== "string" || s.descricao.trim() === "") return undefined;
  if (typeof s.fonte !== "string") return undefined;
  // `localizador` é linhagem de auditoria e não atravessa.
  return semAusentes({
    codigo: s.codigo,
    descricao: s.descricao,
    autorizacao: textoOuNulo(s.autorizacao),
    data_publicacao_autorizacao: textoOuNulo(s.data_publicacao_autorizacao),
    vigente_desde: textoOuNulo(s.vigente_desde),
    fonte: s.fonte,
    fonte_rotulo: rotulo(s.fonte_rotulo),
  });
}

/**
 * APP-05. Três estados: campo ausente → `undefined`; `null` → `null` (sem
 * posição viva); objeto válido → a evidência. Objeto fora do contrato
 * (coordenada fora da faixa, origem desconhecida) é descartado como não
 * servido — nunca vira `0,0` nem coordenada inventada.
 */
function localizacao(p: Bruto): LocalizacaoPosto | null | undefined {
  if (!("localizacao" in p)) return undefined;
  const valor = p.localizacao;
  if (valor === null) return null;
  if (typeof valor !== "object" || Array.isArray(valor)) return undefined;
  const l = valor as Bruto;
  const { latitude, longitude, fonte, coletado_em } = l;
  if (typeof latitude !== "number" || !Number.isFinite(latitude) || latitude < -90 || latitude > 90) return undefined;
  if (typeof longitude !== "number" || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) return undefined;
  if (fonte !== "GEO-ANP" && fonte !== "GEO-01") return undefined;
  if (typeof coletado_em !== "string") return undefined;
  const origem: FonteGeo = fonte;
  return semAusentes({ latitude, longitude, fonte: origem, fonte_rotulo: rotulo(l.fonte_rotulo), coletado_em });
}

export function paraPosto(bruto: unknown): Posto {
  const p = objeto(bruto, "posto");
  return semAusentes({
    posto_id: texto(p.posto_id, "posto.posto_id"),
    versao_snapshot: texto(p.versao_snapshot, "posto.versao_snapshot"),
    as_of: texto(p.as_of, "posto.as_of"),
    razao_social: textoOuNulo(p.razao_social),
    cnpj: textoOuNulo(p.cnpj),
    bandeira: textoOuNulo(p.bandeira),
    endereco: textoOuNulo(p.endereco),
    municipio: textoOuNulo(p.municipio),
    uf: textoOuNulo(p.uf),
    cadastro_desde: textoOuNulo(p.cadastro_desde),
    cargas: (Array.isArray(p.cargas) ? p.cargas : [])
      .map(carga)
      .filter((c) => !FONTES_FORA_DA_FICHA.includes(c.fonte.trim().toUpperCase())),
    fatos_recentes: (Array.isArray(p.fatos_recentes) ? p.fatos_recentes : [])
      .map(fato)
      .filter((f): f is Fato => f !== null),
    qualidade_combustivel: qualidade(p.qualidade_combustivel),
    situacao_cadastral: situacao(p.situacao_cadastral),
    localizacao: localizacao(p),
    declarado: declarado(p),
    contraditorio: contraditorio(p),
  });
}

/* ---------------------- declarado e contraditório ----------------------- */

/**
 * Texto do posto: precisa ser texto não vazio e passar pelo léxico bloqueado.
 * A API já garante isso; a borda confere de novo e, se falhar, o ITEM inteiro
 * sai (nunca o texto parcial). Texto puro: nada aqui é interpretado.
 */
function textoDoPosto(valor: unknown): string | null {
  if (typeof valor !== "string" || valor.trim() === "") return null;
  if (termosBloqueados(valor).length > 0) return null;
  return valor;
}

/** Texto opcional do posto: `null` admitido; texto bloqueado invalida o item. */
function textoDoPostoOpcional(valor: unknown): string | null | false {
  if (valor === null || valor === undefined) return null;
  return textoDoPosto(valor) ?? false;
}

function instante(valor: unknown): string | null {
  return typeof valor === "string" && !Number.isNaN(Date.parse(valor)) ? valor : null;
}

const HORA = /^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/;

function horarioDeclarado(bruto: unknown): HorarioDeclarado | null {
  if (bruto === null || typeof bruto !== "object" || Array.isArray(bruto)) return null;
  const h = bruto as Bruto;
  const declarado_em = instante(h.declarado_em);
  if (!declarado_em || typeof h.abre !== "string" || !HORA.test(h.abre)) return null;
  if (typeof h.fecha !== "string" || !HORA.test(h.fecha)) return null;
  const dias = Array.isArray(h.dias) ? h.dias.map(textoDoPosto) : [];
  if (dias.length === 0 || dias.some((d) => d === null)) return null;
  const excecoes = Array.isArray(h.excecoes) ? h.excecoes.map(textoDoPosto) : [];
  if (excecoes.some((e) => e === null)) return null;
  return { dias: dias as string[], abre: h.abre, fecha: h.fecha, excecoes: excecoes as string[], declarado_em };
}

function servicoDeclarado(bruto: unknown): ServicoDeclarado | null {
  if (bruto === null || typeof bruto !== "object" || Array.isArray(bruto)) return null;
  const s = bruto as Bruto;
  const nome = textoDoPosto(s.nome);
  const descricao = textoDoPostoOpcional(s.descricao);
  const declarado_em = instante(s.declarado_em);
  if (!nome || descricao === false || !declarado_em) return null;
  return { nome, descricao, declarado_em };
}

function pagamentoDeclarado(bruto: unknown): PagamentoDeclarado | null {
  if (bruto === null || typeof bruto !== "object" || Array.isArray(bruto)) return null;
  const p = bruto as Bruto;
  const forma = textoDoPosto(p.forma);
  const rotuloForma = textoDoPosto(p.rotulo);
  const declarado_em = instante(p.declarado_em);
  if (!forma || !rotuloForma || !declarado_em) return null;
  return { forma, rotulo: rotuloForma, declarado_em };
}

function precoDeclarado(bruto: unknown): PrecoDeclarado | null {
  if (bruto === null || typeof bruto !== "object" || Array.isArray(bruto)) return null;
  const p = bruto as Bruto;
  const produto = textoDoPosto(p.produto);
  const unidade = textoDoPosto(p.unidade);
  const forma_pagamento = textoDoPostoOpcional(p.forma_pagamento);
  const declarado_em = instante(p.declarado_em);
  const inicio = typeof p.inicio === "string" && p.inicio.trim() !== "" ? p.inicio : null;
  const fim = typeof p.fim === "string" && p.fim.trim() !== "" ? p.fim : null;
  if (!produto || !unidade || forma_pagamento === false || !declarado_em || !inicio) return null;
  if (typeof p.valor !== "number" || !Number.isFinite(p.valor) || p.valor <= 0) return null;
  return { produto, valor: p.valor, unidade, forma_pagamento, inicio, fim, declarado_em };
}

function promocaoDeclarada(bruto: unknown): PromocaoDeclarada | null {
  if (bruto === null || typeof bruto !== "object" || Array.isArray(bruto)) return null;
  const p = bruto as Bruto;
  // Promoção sem a marca de publicidade não é exibida: a ficha não mostra
  // conteúdo promocional que possa passar por informação.
  if (p.publicidade !== true) return null;
  const titulo = textoDoPosto(p.titulo);
  const corpo = textoDoPosto(p.texto);
  const condicoes = textoDoPostoOpcional(p.condicoes);
  const declarado_em = instante(p.declarado_em);
  if (!titulo || !corpo || condicoes === false || !declarado_em) return null;
  return {
    titulo,
    texto: corpo,
    condicoes,
    valido_ate: typeof p.valido_ate === "string" && p.valido_ate.trim() !== "" ? p.valido_ate : null,
    rotulo: rotulo(p.rotulo) ?? "Publicidade",
    declarado_em,
  };
}

function itensValidos<T>(valor: unknown, converter: (bruto: unknown) => T | null): T[] {
  return (Array.isArray(valor) ? valor : []).map(converter).filter((item): item is T => item !== null);
}

/**
 * APP-20. Ausente → `undefined` (comportamento anterior); `null` → `null`;
 * bloco fora do contrato → `undefined`, como se não tivesse sido servido.
 * `versao` (opaca) entra só para comparar igualdade; nenhum identificador
 * interno atravessa.
 */
function declarado(p: Bruto): Declarado | null | undefined {
  if (!("declarado" in p)) return undefined;
  const valor = p.declarado;
  if (valor === null) return null;
  if (typeof valor !== "object" || Array.isArray(valor)) return undefined;
  const d = valor as Bruto;
  if (d.natureza !== "declarado_pelo_estabelecimento") return undefined;
  const rotuloOrigem = rotulo(d.rotulo);
  const aviso = rotulo(d.aviso);
  const publicado_em = instante(d.publicado_em);
  if (!rotuloOrigem || !aviso || !publicado_em || typeof d.versao !== "string") return undefined;
  if (termosBloqueados(`${rotuloOrigem} ${aviso}`).length > 0) return undefined;
  return {
    natureza: "declarado_pelo_estabelecimento",
    rotulo: rotuloOrigem,
    aviso,
    versao: d.versao,
    publicado_em,
    horario: itensValidos(d.horario, horarioDeclarado),
    servicos: itensValidos(d.servicos, servicoDeclarado),
    pagamento: itensValidos(d.pagamento, pagamentoDeclarado),
    precos: itensValidos(d.precos, precoDeclarado),
    promocoes: itensValidos(d.promocoes, promocaoDeclarada),
  };
}

function manifestacao(bruto: unknown): Manifestacao | null {
  if (bruto === null || typeof bruto !== "object" || Array.isArray(bruto)) return null;
  const m = bruto as Bruto;
  const fato_ref = rotulo(m.fato_ref);
  const data = rotulo(m.data);
  if (!fato_ref || !data) return null;
  const texto = m.manifestacao === undefined || m.manifestacao === null ? null : textoDoPosto(m.manifestacao);
  if (m.manifestacao !== undefined && m.manifestacao !== null && texto === null) return null;
  // Sem `estado` (versão anterior do contrato), o item com texto é resposta.
  const estado: EstadoManifestacao | null =
    m.estado === "em_revisao" || m.estado === "respondido" ? m.estado : m.estado === undefined && texto ? "respondido" : null;
  if (!estado) return null;
  // Resposta sem texto não tem o que exibir; revisão nunca traz texto.
  if (estado === "respondido" && !texto) return null;
  const aviso = rotulo(m.aviso) ?? null;
  if (aviso && termosBloqueados(aviso).length > 0) return null;
  return {
    fato_ref,
    estado,
    manifestacao: estado === "respondido" ? texto : null,
    data,
    rotulo: rotulo(m.rotulo) ?? "Manifestação do posto",
    aviso,
  };
}

/** APP-21. Ausente → `undefined`; itens fora do contrato saem um a um. */
function contraditorio(p: Bruto): Manifestacao[] | undefined {
  if (!("contraditorio" in p) || !Array.isArray(p.contraditorio)) return undefined;
  return itensValidos(p.contraditorio, manifestacao);
}

function resumo(bruto: unknown): PostoResumo {
  const r = objeto(bruto, "posto_resumo");
  return semAusentes({
    posto_id: texto(r.posto_id, "posto_resumo.posto_id"),
    razao_social: textoOuNulo(r.razao_social),
    bandeira: textoOuNulo(r.bandeira),
    municipio: textoOuNulo(r.municipio),
    uf: textoOuNulo(r.uf),
    ...disponibilidade(r),
  });
}

function booleanoOuNulo(valor: unknown): boolean | null {
  return typeof valor === "boolean" ? valor : null;
}

/** Eco do recorte aplicado (APP-02). Ausente = a API não aplicou filtro nenhum. */
function filtrosPostos(valor: unknown): FiltrosPostos | undefined {
  if (valor === null || typeof valor !== "object" || Array.isArray(valor)) return undefined;
  const f = valor as Bruto;
  return {
    uf: textoOuNulo(f.uf),
    municipio: textoOuNulo(f.municipio),
    bandeira: textoOuNulo(f.bandeira),
    produto: textoOuNulo(f.produto),
    com_resultado_qualidade: booleanoOuNulo(f.com_resultado_qualidade),
    com_preco_ultima_pesquisa: booleanoOuNulo(f.com_preco_ultima_pesquisa),
    com_posicao_anp: booleanoOuNulo(f.com_posicao_anp),
  };
}

export function paraPaginaPostos(bruto: unknown): PaginaPostos {
  const p = objeto(bruto, "pagina_postos");
  return semAusentes({
    itens: lista(p.itens, "pagina_postos.itens").map(resumo),
    proximo_cursor: textoOuNulo(p.proximo_cursor),
    as_of: texto(p.as_of, "pagina_postos.as_of"),
    busca: textoOuNulo(p.busca),
    filtros: filtrosPostos(p.filtros),
    ordem: p.ordem === "nome" || p.ordem === "posto_id" ? p.ordem : undefined,
  });
}

function media(bruto: unknown): MediaRegional {
  const m = objeto(bruto, "media");
  const escopo = m.escopo === "uf" ? "uf" : m.escopo === "municipio" ? "municipio" : null;
  if (!escopo) throw new RespostaForaDoContrato("media.escopo");
  return semAusentes({
    escopo,
    nome: texto(m.nome, "media.nome"),
    uf: texto(m.uf, "media.uf"),
    media: numero(m.media, "media.media"),
    amostras: numero(m.amostras, "media.amostras"),
    cobertura_suficiente: typeof m.cobertura_suficiente === "boolean" ? m.cobertura_suficiente : undefined,
  });
}

function itemContexto(bruto: unknown): ItemContextoRegional {
  const i = objeto(bruto, "contexto.item");
  return semAusentes({
    produto: texto(i.produto, "contexto.produto"),
    produto_rotulo: rotulo(i.produto_rotulo),
    preco_posto: numero(i.preco_posto, "contexto.preco_posto"),
    unidade: textoOuNulo(i.unidade),
    semana_inicio: texto(i.semana_inicio, "contexto.semana_inicio"),
    semana_fim: texto(i.semana_fim, "contexto.semana_fim"),
    fonte: texto(i.fonte, "contexto.fonte"),
    fonte_rotulo: rotulo(i.fonte_rotulo),
    medias: lista(i.medias, "contexto.medias").map(media),
  });
}

export function paraContextoRegional(bruto: unknown): ContextoRegional {
  const c = objeto(bruto, "contexto");
  return {
    posto_id: texto(c.posto_id, "contexto.posto_id"),
    as_of: texto(c.as_of, "contexto.as_of"),
    itens: lista(c.itens, "contexto.itens").map(itemContexto),
  };
}

function ponto(bruto: unknown): PontoMapa {
  const p = objeto(bruto, "ponto");
  const fonte = p.fonte as FonteGeo;
  if (fonte !== "GEO-ANP" && fonte !== "GEO-01") throw new RespostaForaDoContrato("ponto.fonte");
  return semAusentes({
    posto_id: texto(p.posto_id, "ponto.posto_id"),
    razao_social: textoOuNulo(p.razao_social),
    bandeira: textoOuNulo(p.bandeira),
    municipio: textoOuNulo(p.municipio),
    uf: textoOuNulo(p.uf),
    latitude: numero(p.latitude, "ponto.latitude"),
    longitude: numero(p.longitude, "ponto.longitude"),
    distancia_m: typeof p.distancia_m === "number" ? p.distancia_m : null,
    fonte,
    fonte_rotulo: rotulo(p.fonte_rotulo),
    coletado_em: texto(p.coletado_em, "ponto.coletado_em"),
    ...disponibilidade(p),
  });
}

export function paraMapaPostos(bruto: unknown): MapaPostos {
  const m = objeto(bruto, "mapa");
  return {
    itens: lista(m.itens, "mapa.itens").map(ponto),
    truncado: booleano(m.truncado, "mapa.truncado"),
    modo: m.modo === "raio" ? "raio" : "bbox",
    limite: numero(m.limite, "mapa.limite"),
    as_of: texto(m.as_of, "mapa.as_of"),
  };
}

export function paraSaude(bruto: unknown): Saude {
  const s = objeto(bruto, "saude");
  return {
    estado: texto(s.estado, "saude.estado"),
    versao_snapshot: texto(s.versao_snapshot, "saude.versao_snapshot"),
    cargas: lista(s.cargas, "saude.cargas").map((bruta) => {
      const c = objeto(bruta, "saude.carga");
      return semAusentes({
        fonte: texto(c.fonte, "carga.fonte"),
        fonte_rotulo: rotulo(c.fonte_rotulo),
        coletado_em: texto(c.coletado_em, "carga.coletado_em"),
        referencia_inicio: opcional(c, "referencia_inicio"),
        referencia_fim: opcional(c, "referencia_fim"),
      });
    }),
    execucoes: (Array.isArray(s.execucoes) ? s.execucoes : []).map((bruta) => {
      const e = objeto(bruta, "saude.execucao");
      return {
        fonte: texto(e.fonte, "execucao.fonte"),
        ultima_execucao: texto(e.ultima_execucao, "execucao.ultima_execucao"),
        acao: texto(e.acao, "execucao.acao"),
      };
    }),
  };
}

/* ------------------------- rotas novas do contrato ------------------------- */

function precoSemanal(bruto: unknown): PrecoSemanal {
  const i = objeto(bruto, "preco");
  const valor = i.valor_venda;
  if (valor !== null && (typeof valor !== "number" || !Number.isFinite(valor))) {
    throw new RespostaForaDoContrato("preco.valor_venda");
  }
  // `localizador`, `bandeira`, `municipio`, `uf` e `regiao` não são usados na
  // série de um posto e ficam de fora.
  return semAusentes({
    posto_id: texto(i.posto_id, "preco.posto_id"),
    produto: texto(i.produto, "preco.produto"),
    produto_rotulo: rotulo(i.produto_rotulo),
    valor_venda: valor as number | null,
    unidade: textoOuNulo(i.unidade),
    semana_inicio: texto(i.semana_inicio, "preco.semana_inicio"),
    semana_fim: texto(i.semana_fim, "preco.semana_fim"),
    fonte: texto(i.fonte, "preco.fonte"),
    fonte_rotulo: rotulo(i.fonte_rotulo),
  });
}

/** `GET /v1/precos`. O eco `filtros.posto_id` é o que prova que o recorte valeu. */
export function paraPaginaPrecos(bruto: unknown): PaginaPrecos {
  const p = objeto(bruto, "pagina_precos");
  const filtros = p.filtros !== null && typeof p.filtros === "object" ? (p.filtros as Bruto) : {};
  return {
    itens: lista(p.itens, "pagina_precos.itens").map(precoSemanal),
    proximo_cursor: textoOuNulo(p.proximo_cursor),
    as_of: texto(p.as_of, "pagina_precos.as_of"),
    posto_id_aplicado: textoOuNulo(filtros.posto_id),
  };
}

function itemHistorico(bruto: unknown): ItemHistorico | null {
  const i = objeto(bruto, "historico.item");
  const base = {
    data_validade: texto(i.data_validade, "historico.data_validade"),
    fonte: texto(i.fonte, "historico.fonte"),
  };
  // `localizador` fica de fora em todos os tipos.
  if (i.tipo === "cadastro") {
    return {
      tipo: "cadastro",
      ...base,
      razao_social: textoOuNulo(i.razao_social),
      cnpj: textoOuNulo(i.cnpj),
      bandeira: textoOuNulo(i.bandeira),
      endereco: textoOuNulo(i.endereco),
      municipio: textoOuNulo(i.municipio),
      uf: textoOuNulo(i.uf),
    };
  }
  if (i.tipo === "pmqc") {
    const conforme = i.conforme as boolean | null;
    return {
      tipo: "pmqc",
      ...base,
      data_coleta: texto(i.data_coleta, "historico.data_coleta"),
      produto: texto(i.produto, "historico.produto"),
      grupo_produto: textoOuNulo(i.grupo_produto),
      ensaio: texto(i.ensaio, "historico.ensaio"),
      resultado: textoOuNulo(i.resultado),
      unidade: textoOuNulo(i.unidade),
      conforme,
      classificacao: classificar(conforme),
    };
  }
  if (i.tipo === "preco") {
    const valor = i.valor_venda;
    if (valor !== null && (typeof valor !== "number" || !Number.isFinite(valor))) {
      throw new RespostaForaDoContrato("historico.valor_venda");
    }
    return {
      tipo: "preco",
      ...base,
      produto: texto(i.produto, "historico.produto"),
      valor_venda: valor as number | null,
      unidade: textoOuNulo(i.unidade),
      semana_inicio: texto(i.semana_inicio, "historico.semana_inicio"),
      semana_fim: texto(i.semana_fim, "historico.semana_fim"),
    };
  }
  // Tipo sem contrato público no histórico: descartado, não exibido.
  return null;
}

/** `GET /v1/postos/{posto_id}/historico`. */
export function paraPaginaHistorico(bruto: unknown): PaginaHistorico {
  const p = objeto(bruto, "historico");
  return {
    posto_id: texto(p.posto_id, "historico.posto_id"),
    as_of: texto(p.as_of, "historico.as_of"),
    itens: lista(p.itens, "historico.itens")
      .map(itemHistorico)
      .filter((item): item is ItemHistorico => item !== null),
    proximo_cursor: textoOuNulo(p.proximo_cursor),
  };
}

/** `GET /v1/municipios?uf=`. */
export function paraListaMunicipios(bruto: unknown): ListaMunicipios {
  const l = objeto(bruto, "municipios");
  return {
    uf: texto(l.uf, "municipios.uf"),
    as_of: texto(l.as_of, "municipios.as_of"),
    itens: lista(l.itens, "municipios.itens").map((bruta) => {
      const m = objeto(bruta, "municipio");
      return { nome: texto(m.nome, "municipio.nome"), uf: texto(m.uf, "municipio.uf") };
    }),
  };
}

/* ------------------------------ alertas (APP-31) ------------------------------ */

const TIPOS_ALERTA: readonly TipoAlerta[] = ["qualidade_pmqc", "preco_semanal", "cadastro"];
const ID_APARELHO = /^[A-Za-z0-9_-]{43}$/;

export function ehTipoAlerta(valor: unknown): valor is TipoAlerta {
  return TIPOS_ALERTA.includes(valor as TipoAlerta);
}

/**
 * `POST /v1/aparelhos`. Devolve a credencial (para o cofre) e o estado. O
 * segredo aparece só nesta resposta e só sai daqui para o cofre.
 */
export function paraAparelhoRegistrado(bruto: unknown): { credencial: CredencialAparelho; estado: EstadoAparelho } {
  const a = objeto(bruto, "aparelho");
  const aparelho_id = texto(a.aparelho_id, "aparelho.aparelho_id");
  if (!ID_APARELHO.test(aparelho_id)) throw new RespostaForaDoContrato("aparelho.aparelho_id");
  const segredo = texto(a.segredo, "aparelho.segredo");
  if (segredo.trim() === "" || segredo.length > 128) throw new RespostaForaDoContrato("aparelho.segredo");
  return { credencial: { aparelho_id, segredo }, estado: paraEstadoAparelho(a) };
}

export function paraEstadoAparelho(bruto: unknown): EstadoAparelho {
  const a = objeto(bruto, "aparelho");
  return {
    aparelho_id: texto(a.aparelho_id, "aparelho.aparelho_id"),
    push_registrado: booleano(a.push_registrado, "aparelho.push_registrado"),
    assinaturas: numero(a.assinaturas, "aparelho.assinaturas"),
    limite_assinaturas: numero(a.limite_assinaturas, "aparelho.limite_assinaturas"),
    inatividade_expira_dias: numero(a.inatividade_expira_dias, "aparelho.inatividade_expira_dias"),
  };
}

function assinatura(bruto: unknown): AssinaturaAlerta | null {
  const a = objeto(bruto, "assinatura");
  if (!ehTipoAlerta(a.tipo)) return null;
  return {
    posto_id: texto(a.posto_id, "assinatura.posto_id"),
    tipo: a.tipo,
    tipo_rotulo: rotulo(a.tipo_rotulo) ?? a.tipo,
    criada_em: texto(a.criada_em, "assinatura.criada_em"),
  };
}

export function paraAssinatura(bruto: unknown): AssinaturaAlerta {
  const a = assinatura(bruto);
  if (!a) throw new RespostaForaDoContrato("assinatura.tipo");
  return a;
}

/** `GET .../assinaturas`. O `aparelho_id` do eco não atravessa. */
export function paraListaAssinaturas(bruto: unknown): ListaAssinaturas {
  const l = objeto(bruto, "assinaturas");
  return {
    limite_assinaturas: numero(l.limite_assinaturas, "assinaturas.limite_assinaturas"),
    itens: lista(l.itens, "assinaturas.itens")
      .map(assinatura)
      .filter((a): a is AssinaturaAlerta => a !== null),
  };
}

/**
 * Um alerta da central. Texto que não passar pelo léxico tira o ALERTA
 * inteiro (a API já confere; esta é a segunda conferência). Tipo desconhecido
 * também sai.
 */
function alerta(bruto: unknown): Alerta | null {
  const a = objeto(bruto, "alerta");
  if (!ehTipoAlerta(a.tipo)) return null;
  const item: Alerta = {
    alerta_id: numero(a.alerta_id, "alerta.alerta_id"),
    posto_id: texto(a.posto_id, "alerta.posto_id"),
    tipo: a.tipo,
    tipo_rotulo: texto(a.tipo_rotulo, "alerta.tipo_rotulo"),
    titulo: texto(a.titulo, "alerta.titulo"),
    o_que_disparou: texto(a.o_que_disparou, "alerta.o_que_disparou"),
    cobertura: texto(a.cobertura, "alerta.cobertura"),
    o_que_fazer: texto(a.o_que_fazer, "alerta.o_que_fazer"),
    data_referencia: texto(a.data_referencia, "alerta.data_referencia"),
    fonte: texto(a.fonte, "alerta.fonte"),
    fonte_rotulo: rotulo(a.fonte_rotulo) ?? texto(a.fonte, "alerta.fonte"),
    criado_em: texto(a.criado_em, "alerta.criado_em"),
  };
  const textos = [item.tipo_rotulo, item.titulo, item.o_que_disparou, item.cobertura, item.o_que_fazer].join(" ");
  if (termosBloqueados(textos).length > 0) return null;
  if (FONTES_FORA_DA_FICHA.includes(item.fonte.trim().toUpperCase())) return null;
  return item;
}

/** `GET .../alertas`. */
export function paraPaginaAlertas(bruto: unknown): PaginaAlertas {
  const p = objeto(bruto, "alertas");
  return {
    itens: lista(p.itens, "alertas.itens")
      .map(alerta)
      .filter((a): a is Alerta => a !== null),
    proximo_cursor: textoOuNulo(p.proximo_cursor),
  };
}
