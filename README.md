# Wizard Crawler — 0.2.2

Roguelike deckbuilder em português. Projeto de código aberto para edição local, sem dependências de execução, sem backend e sem chamadas de rede. Baseado no JSON fornecido (`specification.json`); o grimório complementa a especificação.

## Jogar

Abra `index.html` no navegador. Para manter o progresso entre sessões, use `npm start` na pasta do projeto e visite `http://127.0.0.1:8000`. O jogo funciona com HTML, CSS e JavaScript nativo. O Node.js é usado nas ferramentas de desenvolvimento.

`npm run build` gera `Wizard_Crawler_v022.html` na pasta acima do projeto. O arquivo reúne o jogo inteiro em um único HTML para abrir no navegador.

## Testes

- `npm test` roda os testes do motor e compara a prévia de dano com o resultado real da carta.
- Para testar no Chromium, execute `npm ci`, `npx playwright install chromium` e `npm run test:browser`. A suíte usa um servidor local para verificar os fluxos do jogo, o glossário, os efeitos e a retomada após recarregar.

## Implementação

- HTML semântico, CSS responsivo, JS ES6+ vanilla, Canvas 2D para cenário geométrico, SVGs funcionais, Web Audio API para sinal simples opcional.
- `js/data.js` reúne os 126 modelos originais. `js/engine.js` resolve regras, mapa, instâncias, combate e economia. `js/main.js` monta as telas e controla navegação, teclado e persistência.
- `js/combat-ui.js` apresenta a prévia e os eventos do combate. `js/hand-controls.js` gerencia o arraste, e `js/motion.js` anima a arena. `css/` contém estilos e efeitos visuais. `tests/` contém os testes do motor e do navegador.
- Tesla inicialmente disponível; Hefesto e Netuno desbloqueiam por vitória em ordem. Mapa com 12 camadas + boss, cada caminho garante descanso e tesouro; uma rota sem elite. Sala resolvida uma vez; checkpoints locais após ações. Nenhum ouro/cartas adquiridas passa para outra run.
- Compra, descarte, exaustão, retenção, poderes, cartas copiadas, custo X, aprimoramentos e escolhas de cartas/alvos. Loja de seis ofertas e serviço de aprimoramento; descanso integral; tesouro de três modelos distintos. Bestiário e boss conforme propostas.

## Decisões provisórias e limitações

- Sem alterações intencionais de dano, custo ou vida do bestiário. A configuração inclui `chama_ignora_barreira` e `recusar_tesouro`; ambas ligadas, conforme propostas do JSON. Para garantir tesouro/descanso sem gerar mapas inválidos, duas camadas completas são reservadas para essas salas. Isso altera a frequência observada dos pesos, não a estrutura das rotas. A primeira camada só contém combate; elites foram evitadas nas quatro iniciais.
- Força e Espinhos explícitos de combate permanecem; outros stacks decaem. Poderes recorrentes persistem; efeitos imediatos que concedem buff permanente foram classificados como Poder (Núcleo Superaquecido, Aço Incandescente, Manto de Brasas), uma interpretação provisória. Dano de Tridente Reverso usa a Vida efetivamente perdida. Cúpula de Pressão retém até seu limite do total de Barreira residual, não rastreia a origem de cada ponto individualmente. Multiplicadores de Chama aplicam a diferença por meio da função de aplicação, interagindo com gatilhos. Descontrole Automático joga gratuitamente e usa o Elixir atual para X sem débito adicional. Fornalha Viva reage a Poderes subsequentes, não à própria instalação. Bússola e Passo contam Habilidades anteriores à carta atual. Essas interações específicas devem ser revisadas com o criador. Gatilhos são resolvidos em sequência síncrona, não em uma fila de eventos independente; há limite de profundidade para autojogo. Não há verificação exaustiva de todas as combinações.
- A direção de arte usa cenários geométricos, ícones do Supericons e elementos desenhados no navegador. As imagens conceituais de Higgsfield estão registradas em `ASSETS.md`.

## Atualização 0.2.2 — cartas e combate

- As cartas jogáveis são blocos com relevo, movimento de repouso, inclinação 3D e brilho holográfico que segue o mouse. Uma carta agarrada acompanha o ponteiro e volta à mão se for solta fora de um alvo válido.
- Arraste ataques e cartas com alvo até um inimigo vivo, mesmo quando há um só. Ataques em área e aleatórios conservam seu efeito ao serem soltos sobre qualquer inimigo vivo. Solte as outras cartas sobre seu mago. No toque, deslize para o lado para percorrer a mão. Para jogar por teclado, escolha a carta com Enter ou 1–9/0 e confirme um eventual alvo com Enter.
- Dano, Barreira, cura, poderes e estados recebem efeitos próprios no mago ou inimigo afetado. A arena tem partículas e luz em movimento no Canvas 2D com `requestAnimationFrame`. O ícone do menu, os retratos e as rotas disponíveis têm animações discretas.
- Em **Configurações → Animações**, **Seguir o sistema** usa a preferência do navegador, **Completas** ativa o balanço e os efeitos, e **Reduzidas** limita o movimento. Vida, estados, arraste e registro do combate continuam disponíveis em todos os modos.
- Referências de movimento [balatro-cards-effect-css](https://github.com/suniimartens/balatro-cards-effect-css) e [Balatro Feel](https://github.com/mixandjam/balatro-feel).

## Atualização 0.2
Descrições normal e aprimorada separadas, glossário com hover, foco e toque. Consulte `ASSETS.md` para ver as imagens conceituais da versão.

## Atualização 0.2.1 — ritmo e dano previsto
Restaurada a base exata do projeto 0.2, sem as mudanças visuais da versão 0.3. `js/combat-ui.js` contém a camada de apresentação, que observa eventos do motor sem persistir a fila de animações. As ações reais continuam a ser resolvidas pelo motor original; a interface reproduz os instantâneos dos eventos em sequência, bloqueando novas jogadas até concluir.

- Cartas elevam, aumentam ligeiramente, ganham brilho e sombra em hover/foco; animações de jogar, descartar e comprar.
- Investidas, tremor ao perder Vida, defesa azul, números flutuantes de dano e ganhos de status nas cores do glossário. Transições de turno e derrota. Modo Reduzir animações e preferência do sistema continuam disponíveis. Sequências longas aceleram automaticamente.
- Ao passar o mouse, focar ou tocar outro inimigo, a prévia de cada Ataque na mão calcula o dano direto usando uma cópia do estado e a mesma função de resolução. Não modifica RNG, Elixir, cartas, ou Vida da partida. Valores simples de dano são atualizados no texto; fórmulas e textos de área mantêm a descrição base e exibem o valor calculado no painel. Barreira é discriminada da perda de Vida. Ataques aleatórios mostram faixa por golpe, sem revelar sorteios. A Chama futura continua como status com tooltip; dano indireto futuro e poderes não entram na prévia de Ataque. O grimório e as descrições fora de combate continuam com os valores base.
