# 2. Ambiente

O gateway atual pede Node.js 24.16.0 ou superior na linha 24, ou Node.js 26.1.0 ou superior. A documentação recomenda 24.22.1+ ou 26.12.1+ por correções de segurança. Também é necessário um acesso de modelo: login já existente do Claude Code ou do Codex CLI, ou uma chave de provedor. Sem isso o OpenClaw instala, mas o agente não completa uma resposta.

Nesta máquina, antes de criar o repositório, o Node encontrado foi **v26.13.1** e o npm **11.20.0**. O diretório `%USERPROFILE%\.openclaw` ainda não existia.

## Medir de novo

Na raiz do repositório:

```powershell
node --version
npm --version
npm run check-env
```

A saída esperada nesta máquina tem `Node: v26.13.1 compativel` e `OpenClaw: ausente`. Ausente é o estado correto desta etapa. O modo estrito, que exige a CLI, fica para depois da instalação:

```powershell
npm run check-env -- --strict
```

Esse comando deve falhar agora e passar na etapa 3.

## O que o script confere

`scripts/check-env.mjs` aceita Node 24.16+ na linha 24, Node 26.1+ na linha 26, e versões maiores. Outras linhas principais são incompatíveis com o requisito publicado. Se a versão for compatível mas anterior a 24.22.1 ou 26.12.1, ele imprime um aviso e continua. Também imprime o caminho do workspace com barras `/`, que é o valor a copiar para a configuração.

## Pronto quando

`npm run check-env` termina sem erro e mostra Node compatível. Anote o caminho do workspace. A instalação usa esse mesmo terminal.
