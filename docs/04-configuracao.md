# 4. Configuração

O OpenClaw lê `%USERPROFILE%\.openclaw\openclaw.json`. Este repositório só versiona um fragmento, em `config/openclaw.example.json5`, para o workspace não ser recriado por cima dos arquivos da Garra.

## Apontar o workspace

Rode `npm run check-env` e copie a linha `Workspace:`. No `openclaw.json`, o trecho correspondente fica assim, com o seu caminho no lugar de `WORKSPACE`:

```json5
{
  agents: {
    defaults: {
      workspace: "J:/AREA DE TRABALHO/Fron_End/Projetos/Projeto-OpenClawSource",
      skipBootstrap: true,
    },
  },
  gateway: {
    mode: "local",
  },
}
```

`skipBootstrap: true` impede que o gateway recrie `AGENTS.md`, `SOUL.md`, `IDENTITY.md`, `USER.md` e `BOOTSTRAP.md`. Os arquivos da formação permanecem os que estão no git. O caminho usa barras `/` para não precisar escapar `\` dentro do JSON.

Mescle com o que o onboarding já tiver escrito. Não apague o bloco do provedor de modelo. Não copie chave para o exemplo versionado.

Confirme o vínculo antes de subir o serviço:

```powershell
openclaw agents list
```

A entrada do agente precisa mostrar este repositório como workspace.

## Subir o gateway

Se o onboarding não tiver instalado o serviço em segundo plano:

```powershell
openclaw gateway install
openclaw gateway start
openclaw gateway status
```

No Windows o serviço é uma tarefa agendada. Se a criação da tarefa for negada, o OpenClaw usa um atalho na pasta de Inicialização do usuário. `gateway start` espera o processo passar na checagem de saúde. A escuta esperada é a porta **18789**.

Abra a interface:

```powershell
openclaw dashboard
```

Uma mensagem simples no chat confirma que o modelo responde. Ainda não prova a Garra. A prova operacional está na etapa 7.

## Segurança mínima nesta etapa

O gateway local não deve ficar aberto para a rede. Mensagens que chegam de um canal são entrada não confiável. Quando um canal de DM for ligado mais tarde, desconhecidos ficam em pareamento até um `openclaw pairing approve`. Ferramentas da sessão principal rodam no host, a menos que você configure sandbox. Para esta formação, o agente só precisa do workspace e da CLI da mesa.

## O que foi configurado nesta máquina

Não havia credencial de provedor. A máquina tem cerca de 14 GB de RAM, então o modelo local escolhido foi o menor da lista atual do Ollama com uso de ferramentas: `qwen3.5:4b`. O Ollama 0.40.19 escuta só em `127.0.0.1:11434`.

O onboarding gravou o agente `garra`, o workspace deste repositório, `skipBootstrap: true` e o gateway em loopback na porta 18789. O serviço no Windows ficou como item de Inicialização do usuário (`OpenClaw Gateway.vbs`), não como tarefa agendada. O segredo do gateway ficou em `%USERPROFILE%\.openclaw\openclaw.json` e não entra no git.

A identidade exibida foi sincronizada com `IDENTITY.md`:

```powershell
openclaw agents set-identity --agent garra --from-identity
```

Para repetir o mesmo desenho em outra máquina, com o Ollama já servindo o modelo:

```powershell
openclaw onboard --non-interactive --accept-risk --mode local --agent-name Garra --workspace "J:/AREA DE TRABALHO/Fron_End/Projetos/Projeto-OpenClawSource" --auth-choice ollama --custom-base-url "http://127.0.0.1:11434" --custom-model-id "qwen3.5:4b" --gateway-bind loopback --install-daemon --daemon-runtime node --skip-bootstrap --skip-skills --skip-channels --skip-search --skip-hooks --skip-ui
```

O perfil de ferramentas ficou em `coding`, não em `full`. Neste hardware o catálogo completo passou de 60 ferramentas e o modelo de 4B estourou o tempo só para ler o prompt. `coding` mantém leitura, escrita e `exec`, que é o que a mesa Garra usa. O pensamento padrão ficou desligado e o tempo de uma tentativa subiu para 900 segundos, porque a primeira carga do modelo em CPU e GPU compartilhada passou de cinco minutos sem emitir texto.

A troca operacional para nuvem está na **etapa 8**: [08-provedor-nuvem.md](08-provedor-nuvem.md), com o script `scripts/switch-cloud-provider.ps1` e a prova `npm run verify:agent`.

## Pronto quando

`openclaw gateway status` mostra o gateway no ar, `openclaw agents list` aponta para este repositório e o modelo é `ollama/qwen3.5:4b`. Se o dashboard pedir o segredo, use o valor que o onboarding gravou em `gateway.auth`, sem colar esse valor no git.
