# marafon

Caderno digital 3D em formato de folha física (monólito estático em React + TypeScript + Vite), pronto para deploy gratuito na Vercel e **100% sem banco em nuvem**.

## O que foi construído

- **Folha em tela cheia:** visual plano, limpo e sem furos laterais, ocupando toda a área principal da página com textura sutil de papel algodão, margem dupla rosa/vermelha e linhas azuis pautadas.
- **Identidade `MARAFON` estilo Tilibra:** marca em negrito e caixa alta no canto superior direito, e navegação de meses escrita **de caneta** no topo (ex.: `novembro 26` à esquerda e `janeiro 27` à direita).
- **Caneta azul Bic em 1 linha por dia:** cada folha representa 1 mês (1 linha por dia). A data só aparece à esquerda quando a linha tem anotação ou tag — linhas vazias permanecem em branco (com prévia suave ao passar o mouse).
- **Lupa para expandir a linha:** ao passar o mouse sobre qualquer linha, um ícone de lupa abre uma **folha em modal** para ler e escrever textos longos (com múltiplas linhas), navegar entre dias e gerenciar tags.
- **Tags manuscritas para Clientes e Demandas:** clique no `+` da linha (ou digite `#` no final da frase) para escolher **Demanda** (com contador de tempo) ou **Cliente** (sem contador, estilo tracejado com ícone). Passar o mouse sobre uma tag destaca todas as outras linhas/dias relacionadas.
- **Post-its (modais) em tons pastel:** clique em qualquer tag para abrir seu post-it na cor pastel equivalente à caneta. Tags de **Demanda** têm cronômetro ao vivo (*Iniciar / Pausar / Concluir / Reabrir demanda*), edição manual de horários e redirecionamento para o Azure ao concluir. Tags de **Cliente** têm apenas observações e lista de linhas vinculadas.
- **Menu lateral direito (fora da folha):** acesso rápido aos meses, botão *Hoje*, abas pesquisáveis de **Tags** (agrupadas em *Clientes* e *Demandas*) e **Anotações**, destaque de tags na folha, escolha de tema do painel (*Estúdio*, *Madeira*, *Grafite*), **Exportar JSON**, **Exportar PDF** (relatório de horas por demanda + índice de linhas clicável que leva ao conteúdo completo de cada dia) e **Importar backup JSON**.

## Como rodar localmente

```bash
pnpm install
pnpm dev
```

## Build e deploy na Vercel

```bash
pnpm build
```

Na Vercel, basta importar o repositório: o projeto já inclui `vercel.json` configurado como SPA estática (e a Vercel detecta o `pnpm` automaticamente pelo `pnpm-lock.yaml` gerado no `pnpm install`).
