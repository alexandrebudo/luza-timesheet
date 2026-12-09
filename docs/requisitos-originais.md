Sistema de Gestão de Horas e Timesheet

1. Contexto

Quero desenvolver uma aplicação web corporativa que permita aos colaboradores registrarem suas horas trabalhadas em atividades de projetos previamente atribuídas a eles.

A aplicação será utilizada por uma empresa de consultoria e prestação de serviços de tecnologia, que possui múltiplos clientes, projetos, contratos, gestores e profissionais, incluindo colaboradores CLT e prestadores de serviços PJ.

2. Objetivos de negócio

A aplicação deverá permitir:

* Registrar as horas efetivamente trabalhadas pelos profissionais.
* Controlar a capacidade produtiva dos colaboradores.
* Acompanhar as horas planejadas versus realizadas.
* Identificar horas billable e non-billable.
* Controlar a utilização e a disponibilidade dos profissionais.
* Apoiar a gestão de custos, faturamento e rentabilidade dos projetos.
* Garantir a rastreabilidade e a confiabilidade dos apontamentos.

3. Perfis de usuários

Colaborador

* Visualizar os projetos e atividades atribuídos a ele.
* Registrar, editar e consultar suas horas trabalhadas.
* Submeter seus apontamentos para aprovação.
* Acompanhar pendências e reprovações.

Gestor de Projeto

* Gerenciar projetos e atividades sob sua responsabilidade.
* Atribuir atividades aos profissionais.
* Definir estimativas de horas.
* Aprovar ou reprovar apontamentos.
* Acompanhar horas planejadas versus realizadas.

Gestor de Delivery

* Visualizar múltiplos projetos e equipes.
* Acompanhar indicadores de capacidade, utilização, produtividade e disponibilidade.
* Identificar desvios operacionais e financeiros.

Administrador

* Gerenciar usuários, perfis e permissões.
* Cadastrar clientes, contratos, projetos e atividades.
* Configurar regras de negócio e calendários.
* Gerenciar parâmetros corporativos.

4. Modelo conceitual de informações

A aplicação deverá considerar as seguintes entidades:

* Empresa
* Unidade de negócio
* Cliente
* Contrato
* Projeto
* Atividade
* Colaborador
* Gestor
* Alocação
* Calendário de trabalho
* Apontamento de horas
* Aprovação
* Categoria de horas

A estrutura hierárquica principal deverá ser:

Cliente → Contrato → Projeto → Atividade

A atribuição de atividades aos colaboradores deverá ocorrer por meio de alocações, permitindo relacionamentos entre múltiplos profissionais, projetos e atividades.

5. Requisitos funcionais

5.1. Gestão de projetos e atividades

* Cadastrar projetos internos e externos.
* Definir datas de início e término.
* Cadastrar atividades vinculadas aos projetos.
* Definir responsáveis e estimativas de horas.
* Classificar atividades como billable ou non-billable.
* Controlar o status dos projetos e atividades.

5.2. Gestão de alocações

* Atribuir profissionais a projetos e atividades.
* Definir períodos de alocação.
* Definir capacidade planejada em horas ou percentual.
* Permitir alocações simultâneas em diferentes projetos.
* Identificar profissionais disponíveis ou sobrecarregados.

5.3. Apontamento de horas

* Disponibilizar uma interface de timesheet diário, semanal e mensal.
* Permitir o registro de horas exclusivamente em atividades autorizadas para o profissional.
* Permitir o registro de horas e minutos.
* Permitir a inclusão de comentários sobre o trabalho realizado.
* Permitir salvar apontamentos como rascunho.
* Permitir a submissão dos apontamentos para aprovação.
* Exibir o total de horas registradas por dia, semana e mês.
* Destacar visualmente pendências de apontamento.

5.4. Fluxo de aprovação

Os apontamentos deverão possuir os seguintes estados:

* Rascunho
* Aguardando aprovação
* Aprovado
* Reprovado
* Encerrado

O gestor responsável deverá poder aprovar ou reprovar apontamentos individualmente ou em lote.

Toda reprovação deverá possuir uma justificativa.

5.5. Gestão de horas non-billable

Permitir a classificação das horas não faturáveis em categorias configuráveis, tais como:

* Disponibilidade e ociosidade
* Gestão interna
* Pré-vendas
* Treinamentos
* Certificações
* Pesquisa e desenvolvimento
* Projetos internos
* Comunidades de prática
* Ausências remuneradas
* Outras atividades administrativas

5.6. Dashboards e relatórios

Disponibilizar indicadores como:

* Horas disponíveis
* Horas planejadas
* Horas realizadas
* Horas aprovadas
* Horas billable
* Horas non-billable
* Horas de disponibilidade
* Taxa de utilização
* Taxa de billability
* Desvio entre planejamento e realização
* Custo das horas trabalhadas
* Custo non-billable
* Rentabilidade por projeto

Permitir filtros por período, cliente, contrato, projeto, unidade de negócio, gestor e colaborador.

Permitir a exportação dos dados em CSV e Excel.

6. Regras de negócio

* O colaborador somente poderá registrar horas em atividades previamente atribuídas a ele.
* O apontamento deverá respeitar o período de vigência da alocação.
* Projetos e atividades encerrados não deverão aceitar novos apontamentos, salvo autorização excepcional.
* Apontamentos aprovados não poderão ser alterados sem reabertura formal.
* Períodos encerrados deverão permanecer bloqueados para edição.
* Limites de horas diárias deverão ser configuráveis.
* A capacidade disponível deverá considerar calendários, feriados, jornadas e ausências.
* A classificação billable ou non-billable deverá ser determinada pelas regras do projeto, contrato ou atividade.
* Todas as alterações relevantes deverão possuir registro de auditoria.
* As regras deverão considerar as diferenças contratuais entre profissionais CLT e PJ.

7. Experiência do usuário

A aplicação deverá possuir uma interface moderna, intuitiva, responsiva e adequada ao ambiente corporativo.

O registro de horas deverá ser uma atividade de baixa fricção, exigindo o menor número possível de interações.

A interface principal do colaborador deverá apresentar uma visão semanal em formato matricial, contendo:

* Projetos e atividades nas linhas.
* Dias da semana nas colunas.
* Campos de apontamento nas células.
* Totalizadores por atividade e por dia.
* Indicadores visuais de preenchimento e aprovação.

8. Requisitos não funcionais

* Arquitetura modular.
* Controle de acesso baseado em papéis e permissões (RBAC).
* Autenticação corporativa e possibilidade de integração com SSO.
* Segurança e privacidade de dados em conformidade com a LGPD.
* Trilha de auditoria.
* APIs documentadas.
* Testes automatizados.
* Observabilidade.
* Escalabilidade.
* Acessibilidade.
* Integração futura com sistemas ERP, financeiros, de gestão de projetos e recursos humanos.

9. Diretrizes para o desenvolvimento

Atue como um time multidisciplinar composto por Product Manager, Product Owner, Business Analyst, UX Designer, Software Architect, Software Engineer e QA Engineer.

Antes de iniciar a implementação:

1. Avalie criticamente os requisitos apresentados.
2. Identifique ambiguidades, inconsistências e lacunas.
3. Apresente perguntas para esclarecimento das regras de negócio.
4. Defina a visão do produto e sua proposta de valor.
5. Proponha a delimitação do MVP.
6. Identifique os módulos funcionais e suas responsabilidades.
7. Elabore o modelo conceitual de dados.
8. Defina as jornadas dos usuários.
9. Estruture os épicos, funcionalidades e histórias de usuário.
10. Defina critérios de aceitação utilizando Gherkin.
11. Proponha uma arquitetura técnica e justifique suas decisões.
12. Apresente um plano incremental de implementação.

Garanta a rastreabilidade entre requisitos de negócio, requisitos funcionais, histórias de usuário, implementação e testes.

Não inicie a implementação antes da validação dos requisitos, das regras de negócio e do escopo do MVP.

Não assuma regras de negócio que não tenham sido explicitamente definidas. Registre as hipóteses e submeta-as à validação.