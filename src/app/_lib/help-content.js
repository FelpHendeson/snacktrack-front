export const HELP_CONTENT = {
  auth: {
    title: "Acesso ao SnackTrack",
    objective: "Entrar no painel ou criar uma conta para iniciar a operacao.",
    steps: [
      "Use Entrar quando ja tiver cadastro.",
      "Use Criar conta para registrar nome, sobrenome, email e senha.",
      "Depois do login, escolha ou crie um workspace.",
    ],
    tips: [
      "A senha precisa ter pelo menos 6 caracteres.",
      "Se a sessao expirar, o sistema volta para esta tela e pede novo login.",
    ],
    commonErrors: [
      "Email ou senha incorretos.",
      "API fora do ar ou URL publica configurada para a porta errada.",
    ],
  },
  workspaces: {
    title: "Workspaces",
    objective: "Separar a operacao financeira por negocio, loja ou contexto.",
    steps: [
      "Crie um workspace com um nome claro.",
      "Selecione o workspace ativo antes de abrir caixa ou lancar valores.",
      "Use Configuracoes para ajustar nome e origens da operacao.",
    ],
    tips: [
      "Cada caixa, movimentacao, reforco e origem fica associado ao workspace selecionado.",
      "Em ambiente limpo, a API cria a role Owner automaticamente ao criar o workspace.",
    ],
    commonErrors: [
      "Token invalido: faca login novamente.",
      "Nome com menos de 3 caracteres.",
    ],
  },
  dashboard: {
    title: "Dashboard do workspace",
    objective: "Mostrar o estado atual do caixa e os indicadores principais do workspace.",
    steps: [
      "Confira se existe um workspace ativo.",
      "Veja o status do caixa e o saldo atual.",
      "Siga o proximo passo sugerido pela tela.",
    ],
    tips: [
      "Dashboard e visao geral; formularios transacionais ficam em paginas especificas.",
      "O saldo do caixa vem do caixa atual calculado pela API.",
    ],
    commonErrors: [
      "Sem workspace: crie ou selecione um workspace.",
      "Sem caixa aberto: abra um caixa antes de operar o dia.",
    ],
  },
  opening: {
    title: "Abertura de caixa",
    objective: "Criar o caixa do periodo com valor inicial e descricao.",
    steps: [
      "Informe o valor inicial.",
      "Adicione uma descricao simples, como Caixa da manha.",
      "Abra o caixa para iniciar a operacao.",
    ],
    tips: [
      "A API pode vincular automaticamente lancamentos do mesmo dia ao abrir o caixa.",
      "Se ja houver caixa aberto, a tela mostra o resumo em vez do formulario.",
    ],
    commonErrors: [
      "Valor inicial negativo.",
      "Workspace nao selecionado.",
    ],
  },
  movements: {
    title: "Lancamentos",
    objective: "Registrar entradas, saidas e reforcos de caixa.",
    steps: [
      "Escolha Movimento ou Reforco.",
      "Em Movimento, selecione uma origem ja cadastrada.",
      "Preencha valor, data e descricao.",
      "Registre o lancamento e confira o feedback.",
    ],
    tips: [
      "O tipo da movimentacao vem da origem: origem de entrada soma, origem de saida subtrai.",
      "Se nao houver origem cadastrada, crie uma em Mais antes de lancar.",
      "Com caixa aberto, o painel tenta auto-vincular o lancamento ao caixa atual.",
    ],
    commonErrors: [
      "Valor menor ou igual a zero.",
      "Origem ou workspace ausente.",
      "Caixa fechado nao impede criar historico, mas o saldo do caixa fechado nao deve ser tratado como operacao ativa.",
    ],
  },
  statement: {
    title: "Historico e extrato",
    objective: "Consultar entradas, saidas e reforcos registrados no workspace.",
    steps: [
      "Use os filtros para reduzir a lista por tipo.",
      "Compare data, origem, descricao e valor.",
      "Volte ao dashboard para ver o efeito no resumo.",
    ],
    tips: [
      "A lista junta movimentacoes e reforcos para dar leitura operacional.",
      "Reforcos aparecem como credito separado de entrada comercial.",
    ],
    commonErrors: [
      "Lista vazia quando ainda nao ha lancamentos.",
      "Origem ausente em registros antigos ou criados automaticamente.",
    ],
  },
  closing: {
    title: "Fechamento de caixa",
    objective: "Encerrar o caixa aberto e consolidar o saldo final.",
    steps: [
      "Confira saldo, entradas, saidas e reforcos vinculados.",
      "Use auto-link antes de fechar para buscar lancamentos do dia.",
      "Feche o caixa quando a conferencia estiver concluida.",
    ],
    tips: [
      "Depois de fechado, o caixa deixa de receber novos vinculos automaticamente.",
      "A API tambem permite reabrir um caixa fechado quando for necessario corrigir algo.",
    ],
    commonErrors: [
      "Caixa ja fechado.",
      "Tentativa de fechar sem caixa aberto.",
    ],
  },
  settings: {
    title: "Configuracoes do workspace",
    objective: "Ajustar nome do workspace e origens de lancamentos.",
    steps: [
      "Altere o nome do workspace quando necessario.",
      "Crie origens e escolha se cada uma e de entrada ou saida.",
      "Use nomes curtos para facilitar o lancamento.",
    ],
    tips: [
      "Pix, Cartao e Dinheiro costumam ser entradas; Compra de Mercadoria e Pagamento de Funcionario costumam ser saidas.",
      "Origens melhoram o historico e evitam lancamentos genericos.",
      "Configuracoes afetam apenas o workspace selecionado.",
    ],
    commonErrors: [
      "Nome de workspace com menos de 3 caracteres.",
      "Origem sem nome ou tipo.",
    ],
  },
  profile: {
    title: "Perfil do usuario",
    objective: "Conferir os dados da sessao e atualizar dados basicos.",
    steps: [
      "Revise nome, email e telefone.",
      "Salve ajustes simples de cadastro.",
      "Use Sair para encerrar a sessao local.",
    ],
    tips: [
      "O MVP usa token em localStorage; para producao, cookies HttpOnly seriam mais seguros.",
      "Depois de alterar email ou nome, um novo login pode ser necessario para renovar o token.",
    ],
    commonErrors: [
      "Token expirado.",
      "Email invalido ou campos obrigatorios vazios.",
    ],
  },
};

export function getHelpContent(key) {
  return HELP_CONTENT[key] || HELP_CONTENT.dashboard;
}
