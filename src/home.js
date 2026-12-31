import {Stage} from "./Stage.js";
import {Cloth} from "./sketches/Cloth.js";
import {Magnet} from "./sketches/Magnet.js";
import {RobotArm} from "./sketches/RobotArm.js";
import {SliderCrank} from "./sketches/SliderCrank.js";
import {Slime} from "./sketches/Slime.js";
import {Strabulin} from "./sketches/Strabulin.js";
import {WaveFunctionCollapse} from "./sketches/WaveFunctionCollapse.js";

/** The previews are the real sketches. Each one only runs while it is on the screen. */
const sketches = {Cloth, Magnet, RobotArm, SliderCrank, Slime, Strabulin, WaveFunctionCollapse};
for (const canvas of document.querySelectorAll("canvas[data-sketch]"))
    new Stage(canvas, sketches[canvas.dataset.sketch], {demo: true});
