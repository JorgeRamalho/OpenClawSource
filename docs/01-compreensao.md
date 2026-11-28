# 1. Compreensão

O OpenClaw é um assistente de código aberto (licença MIT) que roda na sua máquina. Ele não é o modelo de linguagem. Ele é o plano de controle que liga três peças: um modelo que você escolhe, ferramentas que executam ações e canais onde a conversa acontece.

Um chatbot devolve texto. Um agente neste desenho também pode ler o workspace, gravar um registro, consultar a base e devolver o que a ferramenta produziu. O modelo decide o próximo passo. O OpenClaw aplica a política, chama a ferramenta e guarda a sessão.

```mermaid
flowchart LR
    Voce["Você no dashboard, CLI ou canal"] --> Gateway["Gateway local :18789"]
    Gateway --> Runtime["Runtime do agente"]
    Runtime --> Modelo["Modelo configurado"]
    Runtime --> Workspace["Este repositório"]
    Runtime --> Garra["CLI da mesa Garra"]
    Workspace --> Arquivos["AGENTS, SOUL, IDENTITY, USER, MEMORY, skills"]
```

## Peças que vão aparecer no resto da formação

- **Gateway.** Processo local que segura sessões, ferramentas, eventos e canais. O padrão escuta em `127.0.0.1:18789`.
- **Workspace.** Diretório de trabalho do agente. Aqui ele é a raiz deste repositório. Os arquivos da raiz entram no contexto da sessão.
- **Skills.** Pastas com `SKILL.md`. Ensinam quando e como usar uma ferramenta. Não são o modelo e não substituem o código.
- **Mesa Garra.** Aplicação Node em `app/`. É a fonte dos fatos operacionais. O agente só "sabe" de uma tarefa depois que a CLI grava.
- **Estado privado.** `%USERPROFILE%\.openclaw\` guarda configuração, credenciais e sessões. Isso não é o workspace e não deve ir para o git.

## O que esta formação constrói

A aplicação é uma mesa de tarefas e notas. O agente, quando o gateway e um modelo estiverem ligados, recebe pedidos como "registre a instalação" ou "o que está aberto?" e responde executando `node app/src/cli.js`. Os testes em `app/test/` garantem o comportamento da mesa mesmo com o modelo desligado.

## Pronto quando

Você consegue apontar, sem consultar este arquivo, quem fala com quem: você, gateway, modelo, workspace e CLI. A etapa seguinte mede a máquina com `npm run check-env`.
