# Canvas JS Experiments

Little projects I made while exploring the JavaScript canvas, without any library.

**[See them all](https://swan-maillard.github.io/canvas-js/)**

- [Cloth](https://swan-maillard.github.io/canvas-js/nappe.html): A grid of points linked together, with gravity. Dragging the mouse cuts the links.
- [Robot arm](https://swan-maillard.github.io/canvas-js/robot.html): I made it for a course presentation, to have a visual representation of the DH table of a robot.
- [Strabulin](https://swan-maillard.github.io/canvas-js/strabulin.html): His eyes follow the mouse, and his face changes at every refresh.
- [Slime](https://swan-maillard.github.io/canvas-js/liquid.html): Circles that merge when they are close to each other.
- [Magnet](https://swan-maillard.github.io/canvas-js/magnet.html): Dots that move away from the mouse, then go back to their place.
- [Wave Function Collapse](https://swan-maillard.github.io/canvas-js/waveFunctionCollapse.html): An algorithm that generates a map. Each square chosen limits what its neighbours can be.
- [Slider-Crank](https://swan-maillard.github.io/canvas-js/bielle.html): I made it while preparing for a mechanics exam at INSA, because I wanted a break from studying and I found it fun.

The repository also contains a [voting simulator](https://swan-maillard.github.io/canvas-js/voting.html).

## Code

- `src/Stage.js` handles the canvas of a sketch: its size, the mouse and the animation loop.
- `src/sketches/` contains one class per sketch. `update()` moves things and `draw()` draws them.
- `src/home.js` shows the same sketches in the menu, where `demo()` moves the mouse by itself.

The pages use JavaScript modules, so they need a local server, for example `python -m http.server`.

## License

MIT. The font is [Hanken Grotesk](https://github.com/marcologous/hanken-grotesk) (SIL Open Font License). The icon is [Erlenmeyer Flask](https://loading.io/icon/vjaihi) by Loading.io (Loading.io BY License).
