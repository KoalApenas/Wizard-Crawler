# Wizard Crawler — 0.3.3

Roguelike deckbuilder em português. Projeto estático, sem dependências de execução ou backend. O grimório complementa a especificação em `specification.json`.

## Jogar

Jogue no [GitHub Pages](https://koalapenas.github.io/Wizard-Crawler/) ou abra `index.html` no navegador. Para manter o progresso local entre sessões, use `npm start` na pasta do projeto e visite `http://127.0.0.1:8000`. O jogo funciona com HTML, CSS e JavaScript nativo. O Node.js é usado nas ferramentas de desenvolvimento.

`npm run build` gera `Wizard_Crawler_v033.html` na pasta acima do projeto. O arquivo reúne o jogo e os áudios em um único HTML que funciona offline.

## Testes

- `npm test` roda os testes do motor e compara a prévia de dano com o resultado real da carta.
- Para testar no Chromium, execute `npm ci`, `npx playwright install chromium` e `npm run test:browser`. A suíte verifica a interface em diferentes tamanhos, o áudio, os efeitos, a loja, os tesouros e a retomada após recarregar.

## Implementação

- HTML semântico, CSS responsivo, JavaScript nativo, Canvas 2D para o cenário e Web Audio API para os efeitos sonoros locais.
- `js/data.js` reúne os 126 modelos originais. `js/engine.js` resolve regras, mapa, instâncias, combate e economia. `js/main.js` monta as telas e controla navegação, teclado e persistência.
- `js/combat-ui.js` apresenta a prévia e os eventos do combate. `js/hand-controls.js` gerencia o arraste, `js/motion.js` anima a arena e `js/audio.js` reproduz os arquivos de `audios/`. `css/` contém estilos e efeitos visuais. `tests/` contém os testes do motor e do navegador.
- Tesla começa disponível. As vitórias desbloqueiam Hefesto e Netuno em ordem. Cada mapa novo tem 20 andares incluindo o boss, com ao menos um descanso e um tesouro em cada rota e uma rota sem elite. O navegador salva o andamento da expedição.

## Atualização 0.3.3

- O mago ocupa o lado esquerdo da arena e os inimigos se agrupam à direita. Cada ataque atravessa o cenário até o alvo com os raios de Tesla, as chamas de Hefesto ou a água de Netuno. Feitiços ofensivos como Brasa Viva também mostram o elemento da escola.
- Quem recebe um estado brilha na cor correspondente. Quando o jogador perde Vida, o fundo do combate fica vermelho por um instante. Um golpe totalmente absorvido pela Barreira mantém o efeito de escudo.

## Atualização 0.3.2

- Descrições que excedem a área da carta rolam na vertical enquanto o mouse está sobre ela e param quando ele sai. Arraste a alça **↕** para ler no seu ritmo. A rolagem automática espera 800 ms após soltar a alça e retoma se o mouse estiver sobre a carta. A alça também responde ao teclado e funciona no modo Reduzidas. A pausa foi inspirada no [scrubbing do marquee6k](https://github.com/SPACESODA/marquee6k#scrubbing).

## Atualização 0.3.1

- Escolha de escola e arena mais compactas, com retratos de combate mais destacados.
- Loja e tesouro em duas fileiras de cinco cartas, com relevo, balanço, inclinação e brilho. O botão de detalhes de cada oferta abre a descrição inteira. Oficina e Caldeirão usam o mesmo balão do glossário.
- A compra na loja tem seu próprio som. A entrada e a compra de cartas no combate usam som de manuseio, e os golpes que tiram Vida usam som de espada. Chama e Barreira conservam seus sons próprios.

## Atualização 0.3.0

- Dez efeitos sonoros da pasta `audios/`, som discreto nos botões e controles de silêncio e volume em Configurações. Animações completas por padrão, com metade do balanço da mão em repouso.
- Expedições novas começam com cinco cartas. Tesla, Hefesto e Netuno têm 100, 90 e 80 de Vida máxima, respectivamente. Dano de cartas e poderes diretos de Netuno recebe 50% de bônus. Chama causa dois de dano por carga e perde uma carga no turno do afetado, salvo efeitos que preservem as cargas.
- Loja e tesouro geram dez ofertas. O tesouro permite levar até duas cartas. Na loja, o Caldeirão retira uma carta do deck por 20 de ouro e mantém pelo menos uma carta. A recompensa de salas de combate dobra o valor anterior por inimigo normal ou elite derrotado.
- Depois de loja, descanso ou tesouro, toda saída leva a um combate normal ou elite. A página ocupa a janela. A mão e as seleções de cartas usam páginas. Labirinto, Grimório, Deck e Regras têm rolagem interna.
- Expedições já salvas preservam o mapa, o deck, a Vida máxima e as ofertas que já estavam abertas. Inicie uma nova expedição para jogar a versão com 20 andares e o novo baralho inicial.

## Decisões provisórias e limitações

- Os atributos do bestiário seguem a base anterior. A Chama ignora Barreira e o tesouro pode ser recusado. Duas camadas completas garantem tesouro e descanso em qualquer rota. A primeira camada contém apenas combate e as quatro iniciais ficam sem elites.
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
