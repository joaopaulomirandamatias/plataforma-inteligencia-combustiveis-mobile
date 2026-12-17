/**
 * Toda a cópia do app que não é rótulo de um controle específico.
 *
 * Centralizada pelo mesmo motivo do portal: texto fora do alcance do teste de
 * léxico é exatamente onde a política de linguagem vaza. `lexico.test.ts`
 * varre este arquivo inteiro.
 */
import type { MotivoFalha } from "@/api/cliente";

export const MENSAGENS = {
  carregando: "Consultando os dados públicos…",

  buscaCurta: (minimo: number) => `Digite ao menos ${minimo} caracteres do nome ou do CNPJ.`,
  buscaSemRecorte: "Digite um nome ou CNPJ, ou escolha ao menos o estado.",

  semResultados: {
    titulo: "Nenhum posto encontrado",
    corpo: "Confira a grafia do nome ou do CNPJ, ou tente buscar apenas por estado e cidade.",
    detalhe:
      "O cadastro usado é o de revendedores autorizados publicado pela ANP. Um posto que " +
      "não aparece aqui pode ter outro nome no cadastro.",
  },

  buscaNaoAplicada: {
    titulo: "Busca por nome indisponível agora",
    corpo:
      "A consulta não confirmou que pesquisou pelo termo digitado. Para não mostrar uma " +
      "lista sem relação com o que você escreveu, preferimos avisar. Tente de novo ou " +
      "busque por estado e cidade.",
  },

  indisponivel: {
    titulo: "Consulta indisponível no momento",
    corpo:
      "Não conseguimos consultar a base agora. Isso costuma ser temporário — tente " +
      "novamente em alguns minutos.",
  },

  semConexao: {
    titulo: "Sem conexão",
    corpo: "O aparelho está sem internet. As fichas dos seus favoritos continuam disponíveis.",
  },

  postoNaoEncontrado: {
    titulo: "Posto não encontrado",
    corpo:
      "Não há cadastro vigente para este endereço na relação de revendedores autorizados " +
      "da ANP. O link pode estar desatualizado, ou o cadastro pode ter deixado de constar " +
      "na publicação mais recente.",
  },

  copiaGuardada: (quando: string) => `Cópia salva em ${quando} · pode estar desatualizada`,

  semQualidade: {
    etiqueta: "Sem resultado público vinculado neste período",
    titulo: "Não há ensaios de qualidade publicados e ligados a este posto.",
    corpo:
      "Isso não significa que o posto foi aprovado nem que não houve coleta fora da " +
      "cobertura exibida.",
    motivos: [
      "O programa da ANP coleta amostras em parte dos postos a cada período.",
      "Uma coleta antiga pode estar ligada a outro CNPJ que operava no mesmo endereço.",
      "A publicação mais recente pode ainda não ter sido lida pela plataforma.",
    ],
  },

  avisoAmostragem:
    "O PMQC usa amostragem dirigida: estes resultados descrevem ensaios publicados e não " +
    "medem, sozinhos, a prevalência de problemas no estabelecimento. Um resultado conforme " +
    "não assegura a qualidade futura ou de todo o estoque.",

  avisoAgrupamento:
    "Cada grupo reúne ensaios publicados com a mesma data, produto e ponto de coleta. A " +
    "fonte não identifica a amostra física, então um grupo não prova que todos os ensaios " +
    "vieram da mesma amostra.",

  recorteTruncado: (limite: number) =>
    `Há grupos mais antigos fora desta ficha (limite de ${limite}).`,
  recorteCompleto: "Todos os grupos publicados e vinculados estão nesta ficha.",

  precos: {
    explicacao:
      "Valor visto pelo pesquisador da ANP no dia da coleta. Não é o preço de agora na bomba.",
    semPreco: {
      etiqueta: "Sem preço observado",
      corpo:
        "A pesquisa semanal da ANP cobre só parte dos postos. Não ter preço aqui não quer " +
        "dizer que o posto não vendeu: quer dizer que ele não foi pesquisado.",
    },
    avisoRegional:
      "A média da região é uma referência, não uma recomendação. Preços variam por " +
      "serviço, forma de pagamento e dia.",
    amostraPequena: (postos: number) =>
      `Média com base em ${postos} ${postos === 1 ? "posto" : "postos"}: comparação apenas indicativa.`,
  },

  semAtos: {
    titulo: "Sem dado público vinculado no período",
    detalhe: "Não significa ausência de fiscalização",
  },

  semHistorico:
    "Não há outros registros públicos nesta ficha. Ausência de registro não significa " +
    "ausência de atividade: as pesquisas da ANP têm cobertura parcial.",

  frescor:
    "“Lido pela plataforma” é quando soubemos do dado. “Data do dado” é o período a que " +
    "ele se refere, como a própria fonte declara. Uma fonte lida ontem pode trazer dado " +
    "de meses atrás.",

  fontes: {
    dataDoDado: "Data do dado",
    lido: "Lido pela plataforma",
    publicado: "Publicado pela fonte",
    naoInformada: "não informada",
  },

  cartao: {
    qualidadeEm: (data: string) => `Qualidade · coleta em ${data}`,
    semQualidade: "Sem coleta de qualidade vinculada",
    precoEm: (data: string) => `Preço · pesquisa da semana de ${data}`,
    semPreco: "Sem preço na pesquisa",
  },

  municipios: {
    escolhaUf: "Escolha o estado primeiro",
    todas: "Todas as cidades",
    vazio:
      "Nenhuma cidade com posto no cadastro vigente para este estado. Isso descreve a " +
      "base consultada, não o estado.",
    filtrar: "Filtrar cidades",
    nenhumaNoFiltro: "Nenhuma cidade com esse nome na lista.",
    livre: "Lista de cidades indisponível agora. Digite como no cadastro da ANP.",
  },

  filtros: {
    explicacao:
      "Os filtros dizem se há dado público ligado ao posto, nunca o conteúdo dele. Não há " +
      "filtro nem ordem por preço ou por resultado de ensaio.",
    naoAplicados: {
      titulo: "Filtros indisponíveis agora",
      corpo:
        "A consulta não confirmou que aplicou os filtros escolhidos. Para não mostrar uma " +
        "lista sem o recorte pedido, preferimos avisar. Tente de novo ou veja a lista sem " +
        "filtros.",
    },
    produtoAjuda: "Como a ANP publica, ex.: ETANOL.",
    bandeiraAjuda: "Como no cadastro da ANP, ex.: BANDEIRA BRANCA.",
    aplicados: "Filtros confirmados pela consulta",
  },

  serie: {
    titulo: "Últimas 8 semanas neste posto",
    explicacao:
      "Cada ponto é um preço visto pela pesquisa da ANP naquela semana. Semana sem ponto " +
      "não foi pesquisada ou saiu sem preço: o gráfico não preenche lacunas.",
    semPesquisa: "não pesquisado",
    semPreco: "publicado sem preço",
    vazia:
      "Nenhum preço deste posto nas últimas 8 semanas. A pesquisa semanal cobre só parte " +
      "dos postos.",
    indisponivel: "A série semanal de preços deste posto ainda não está disponível na consulta.",
  },

  historico: {
    titulo: "Linha do tempo",
    explicacao:
      "Registros públicos do posto, do mais recente ao mais antigo, cada um com fonte e " +
      "data. Ausência de registro não é atestado.",
    vazio: "Nenhum registro público neste recorte. Isso não é atestado sobre o posto.",
    indisponivel: "A linha do tempo completa ainda não está disponível na consulta.",
    versaoCadastro: (data: string) => `Versão do cadastro coletada em ${data}`,
    primeiraVersao: "Primeira versão neste histórico",
    semMudanca: "Sem mudança nos campos exibidos",
    ensaio: "Ensaio de qualidade",
    ensaioAviso: "A classificação vale para o ensaio, naquela coleta. Não descreve o posto hoje.",
    precoSemValor: "publicado sem preço",
  },

  localizacaoDoPosto: {
    semPosicao: "Sem posição registrada para este posto",
    semPosicaoCorpo:
      "A plataforma não tem coordenada viva para este posto na data da visão. A rota usa o " +
      "endereço do cadastro.",
    evidencia:
      "Posição escolhida entre as evidências disponíveis. Não é coordenada oficial do " +
      "estabelecimento.",
    rotaPorPosicao: "A rota usa a posição mostrada acima. Só o destino é enviado ao app de mapas.",
  },

  situacao: {
    rotulo: "Situação no cadastro",
    aviso: "Não é atestado de funcionamento nem de qualidade.",
  },

  doPosto: {
    aviso:
      "Tudo nesta aba é informado pelo próprio posto. Não vem de órgão público e não é " +
      "verificado pela plataforma.",
    emBreve:
      "Horário, serviços, formas de pagamento e preço informado pelo posto aparecerão aqui " +
      "quando a publicação governada da plataforma de gestão estiver ligada à API pública.",
    nadaPublicado: "Nada publicado pelo posto",
    nadaPublicadoCorpo:
      "Não há informação do posto disponível agora. Isso não diz nada sobre o posto: muitos " +
      "estabelecimentos não publicam informações aqui.",
    nadaNaVisaoHistorica:
      "O que o posto informa não tem versão histórica: a visão em outra data mostra só os " +
      "dados oficiais. Volte para a visão atual para ver o que o posto publicou.",
    publicadoEm: (data: string) => `Publicado pelo posto em ${data}`,
    declaradoEm: (data: string) => `Informado pelo posto em ${data}`,
    horario: "Horário de funcionamento",
    servicos: "Serviços",
    pagamento: "Formas de pagamento",
    precos: "Preço informado pelo posto",
    precosAviso:
      "Preço que o próprio posto informou. Não é o preço observado pela ANP e não entra em " +
      "médias nem no gráfico. Diferença entre os dois é mostrada lado a lado, sem juízo.",
    precoAnp: "Para comparar: preço observado pela ANP",
    precoAnpAviso: "Fonte oficial, na semana da pesquisa. Pode ser de outra data e de outro produto.",
    semPrecoAnp: "A pesquisa da ANP não tem preço deste posto na semana mais recente.",
    promocoes: "Promoções do posto",
    validoAte: (data: string) => `Válida até ${data}`,
    vigencia: (inicio: string, fim: string | null) => (fim ? `Vale de ${inicio} a ${fim}` : `Vale desde ${inicio}`),
    formaDoPreco: (forma: string) => `No pagamento: ${forma}`,
    excecoes: "Exceções informadas",
    copiaGuardada:
      "Sem conexão, esta aba mostra a cópia guardada: a data de publicação acima é a da cópia.",
  },

  manifestacao: {
    secao: "Manifestações do posto",
    secaoCorpo:
      "Respostas do posto sobre dados desta ficha. O dado oficial continua exibido como a " +
      "fonte publicou: a manifestação não o altera.",
    emRevisao: "Revisão pedida pelo posto",
    emRevisaoPadrao:
      "O posto pediu revisão deste item e a plataforma aceitou analisar. Isso não indica que " +
      "o dado esteja errado.",
    respondidoPadrao: "Texto do posto. Não altera o dado oficial.",
    desde: (data: string) => `Exibida desde ${data}`,
    sobre: (alvo: string) => `Sobre: ${alvo}`,
  },

  localizacao: {
    titulo: "Mostrar os postos perto de você?",
    corpo: "Sua localização serve só para centralizar o mapa e ordenar a lista por distância.",
    pontos: [
      "Usada apenas enquanto o app está aberto.",
      "Não é guardada nem ligada a uma conta.",
      "Você pode desligar quando quiser nos ajustes do aparelho.",
    ],
    antes: "Ao continuar, o aparelho pede a sua confirmação.",
    negada:
      "A localização está desligada para este app. Você pode ligar nos ajustes do aparelho " +
      "ou buscar por estado e cidade.",
    falhou: "Não foi possível obter a localização agora. Tente de novo ou busque por cidade.",
  },

  proximos: {
    truncado:
      "Há mais postos nesta área do que cabem na lista. Diminua a distância para ver todos.",
    vazio: {
      titulo: "Nenhum posto com posição conhecida por perto",
      corpo:
        "Não há postos com coordenada disponível neste raio. Tente aumentar a distância ou " +
        "buscar por cidade.",
    },
    posicaoEstimada: "Posição estimada pelo endereço",
    posicaoAnp: "Posição publicada pela ANP",
  },

  favoritos: {
    vazio: {
      titulo: "Nenhum favorito ainda",
      corpo:
        "Toque na estrela de uma ficha para guardá-la aqui. Os favoritos ficam neste " +
        "aparelho e abrem mesmo sem internet.",
    },
    rodape: "Favoritos ficam só neste aparelho. Sem conta, nada é enviado.",
  },

  alertas: {
    explicacao:
      "Um alerta avisa que uma fonte publicou algo novo sobre um posto que você escolheu " +
      "acompanhar. Ele não indica problema, e a falta de alerta não atesta nada.",
    consentimento: "Receber alertas neste aparelho",
    consentimentoCorpo:
      "Desligado até você escolher. Ao ligar, o app registra este aparelho na plataforma " +
      "com um código aleatório, sem nome, e-mail, telefone ou localização.",
    registrando: "Registrando este aparelho…",
    indisponivel: "Alertas indisponíveis no momento",
    indisponivelCorpo:
      "O serviço de alertas não está ligado agora. Nada foi registrado. Tente de novo mais tarde.",
    expirou:
      "Este aparelho deixou de estar registrado (por exemplo, depois de muito tempo sem uso). " +
      "Ligue de novo para voltar a receber alertas.",
    semPush:
      "Por enquanto os alertas aparecem só aqui, na central. O aviso na tela do celular " +
      "depende de uma próxima versão do app, e o app não pede permissão de notificação.",
    acompanhados: "Postos acompanhados",
    nenhumAcompanhado:
      "Nenhum posto acompanhado. Abra a ficha de um posto e escolha o que acompanhar.",
    central: "Central de alertas",
    centralVazia:
      "Nenhum alerta por enquanto. A falta de alerta não diz nada sobre o posto: só que " +
      "nenhuma fonte publicou novidade depois que você passou a acompanhar.",
    apagar: "Desligar e apagar tudo",
    apagarConfirmacao:
      "Isso apaga o registro deste aparelho, os postos acompanhados e a central de alertas, " +
      "aqui e no servidor. Não dá para desfazer.",
    apagado: "Alertas desligados. O registro deste aparelho foi apagado.",
    falhaAoApagar:
      "Não foi possível apagar agora. O registro continua guardado para você tentar de novo.",
    naFicha: {
      titulo: "Alertas deste posto",
      ligar: "Receber alertas deste posto",
      ligarCorpo: "Ligue os alertas na aba Alertas para escolher o que acompanhar",
      corpo: "Você recebe aviso quando a fonte publicar algo novo. Não indica problema.",
      limite: "Limite de postos acompanhados atingido. Desligue algum na aba Alertas.",
    },
    oQueFazer: "Abrir a ficha",
    carregarMais: "Carregar alertas anteriores",
  },

  conta: {
    semConta: "Você está usando sem conta",
    semContaCorpo:
      "Consultar não exige cadastro. Quando existir, a conta servirá só para levar " +
      "favoritos e avisos para outro aparelho.",
    apagar: "Apagar favoritos, consultas recentes e fichas guardadas",
    apagado: "Dados deste aparelho apagados.",
  },

  outraData: {
    explicacao:
      "Mostra somente o que a plataforma já conhecia na data escolhida. Nada publicado " +
      "depois aparece.",
    invalida: "Digite uma data válida, no formato dia/mês/ano.",
    futura: "Escolha hoje ou uma data passada.",
    aviso: "O link compartilhado a partir da visão histórica abre sempre esta mesma data.",
    semDados: {
      titulo: "Sem dados nessa data",
      corpo:
        "Na data escolhida a plataforma ainda não tinha registro deste posto. Isso não quer " +
        "dizer que ele não existia: quer dizer que a base ainda não o conhecia.",
    },
  },

  compartilhar: {
    privacidade:
      "O link leva só a dados públicos do posto. Nada sobre você, sua busca ou sua " +
      "localização vai junto.",
  },

  canais: {
    intro:
      "Reclamações e pedidos de fiscalização são recebidos pelos órgãos, não pelo app. Cada " +
      "contato abre fora daqui.",
    itens: [
      {
        orgao: "ANP · Fale Conosco",
        assunto: "Qualidade, quantidade e preço de combustíveis",
        telefone: "0800 970 0267",
      },
      {
        orgao: "Procon do seu estado ou município",
        assunto: "Relação de consumo, cobrança e informação ao cliente",
        telefone: null,
      },
      {
        orgao: "IPEM do seu estado",
        assunto: "Volume entregue pela bomba e lacres do Inmetro",
        telefone: null,
      },
    ],
    tenhaEmMaos: "CNPJ e endereço do posto, combustível, preço, data e a nota fiscal.",
    copia: "O botão copia só os dados públicos do posto. Nada seu é enviado.",
    pendente:
      "Telefones e endereços de cada estado entrarão aqui quando esse conteúdo for servido " +
      "pela plataforma.",
  },

  entenda: {
    titulo: "Como ler um resultado de ensaio",
    pmqc:
      "O PMQC é o programa da ANP que coleta amostras em postos e testa cada uma em " +
      "laboratório. Cada característica testada é um ensaio, com seu próprio resultado.",
    leitura: [
      {
        classificacao: "não conforme",
        texto: "Vale para aquele ensaio, naquela coleta. Não descreve o posto hoje.",
      },
      {
        classificacao: "conforme",
        texto: "Não assegura a qualidade futura nem de todo o estoque.",
      },
      {
        classificacao: "não classificado",
        texto: "A fonte publicou o resultado sem dizer se ele atende à especificação.",
      },
    ],
    ausencia:
      "Ficha sem ensaio não é ficha aprovada: o programa coleta em parte dos postos a cada " +
      "período.",
    numeros:
      "O app mostra três contagens separadas e não calcula percentual. A coleta é dirigida " +
      "e a ficha traz só os grupos mais recentes, então uma taxa não descreveria o posto.",
  },

  naoFaz: [
    "Não dá nota, selo ou posição em ranking a nenhum posto.",
    "Não trata ausência de registro como aprovação.",
    "Não recebe reclamações. Para isso, use os canais oficiais.",
  ],

  boasVindas: {
    titulo: "O que os dados oficiais registram sobre o posto",
    pontos: [
      {
        titulo: "Fato, fonte e data",
        corpo: "Cada informação mostra de onde veio e quando foi registrada.",
      },
      {
        titulo: "Oficial e declarado, sempre separados",
        corpo: "O que um órgão publicou não se mistura com o que o posto informou.",
      },
      {
        titulo: "Sem nota e sem ranking",
        corpo: "O app não avalia nem classifica postos. A apuração é dos órgãos reguladores.",
      },
    ],
    rodape: "Não é preciso criar conta para consultar.",
  },
} as const;

/** Fontes exibidas em "Sobre os dados" — mesma redação da home do portal. */
export const FONTES_DO_APP = [
  { sigla: "ANP · cadastro", descricao: "Revendedores autorizados, razão social, CNPJ, bandeira e endereço.", status: "fonte oficial" },
  { sigla: "ANP · PMQC", descricao: "Amostras e ensaios do monitoramento da qualidade dos combustíveis.", status: "dados datados" },
  { sigla: "ANP · preços", descricao: "Valores observados na pesquisa semanal, quando houver coleta.", status: "cobertura parcial" },
  { sigla: "ANP · GEO", descricao: "Coordenadas publicadas para localizar os postos no mapa.", status: "origem visível" },
] as const;

/** Tipos de aviso do contrato (APP-31), na ordem exibida. */
export const TIPOS_DE_ALERTA = [
  { tipo: "qualidade_pmqc", rotulo: "Nova coleta de qualidade", descricao: "Quando a ANP publicar no PMQC uma coleta deste posto" },
  { tipo: "preco_semanal", rotulo: "Novo preço na pesquisa", descricao: "Quando a pesquisa semanal da ANP passar pelo posto" },
  { tipo: "cadastro", rotulo: "Mudança no cadastro", descricao: "Razão social, CNPJ, bandeira, endereço ou autorização na ANP" },
] as const;

export function mensagemDeFalha(motivo: MotivoFalha): { titulo: string; corpo: string } {
  if (motivo === "sem_conexao") return MENSAGENS.semConexao;
  if (motivo === "nao_encontrado") return MENSAGENS.postoNaoEncontrado;
  return MENSAGENS.indisponivel;
}

/** Todo texto deste arquivo, achatado — é o que o teste de léxico varre. */
export function todosOsTextos(): string[] {
  const saida: string[] = [];
  const visitar = (valor: unknown): void => {
    if (typeof valor === "string") saida.push(valor);
    else if (typeof valor === "function") saida.push(String((valor as (n: never) => string)(3 as never)));
    else if (Array.isArray(valor)) valor.forEach(visitar);
    else if (valor && typeof valor === "object") Object.values(valor).forEach(visitar);
  };
  visitar(MENSAGENS);
  visitar(FONTES_DO_APP);
  visitar(TIPOS_DE_ALERTA);
  return saida;
}
