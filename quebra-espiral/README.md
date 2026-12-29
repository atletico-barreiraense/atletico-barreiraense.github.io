# Quebra Espiral

Jogo 3D de navegador: a bola quica no alto de uma torre em espiral. **Segure** para despencar quebrando os pisos
coloridos e **solte** antes dos pretos. Quebrar muitos em sequência acende o fogo, que atravessa até os pretos.

Jogue em https://atletico-barreiraense.github.io/quebra-espiral/. No computador: espaço, seta para baixo ou mouse.

- Sem build: é só editar os arquivos. Ao mudar algo, aumente a versão do `CACHE` em `sw.js`.
- `js/tower.js` gera as fases (sem 3D), `js/models.js` as peças e as bolas, `js/world.js` os cenários,
  `js/audio.js` o som e `js/game.js` o jogo, as telas e a loja.
- O progresso fica salvo só no aparelho de quem joga.
- Usa [three.js](https://threejs.org) r159 (MIT) e a fonte Lilita One (SIL OFL 1.1).
