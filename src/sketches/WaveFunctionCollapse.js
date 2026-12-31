import {TAU, smooth} from "../maths.js";

/** What a square can be. A type can only touch itself and the ones next to it in this list. */
const TYPES = [
    {name: "water", colour: "#4d93c4", detail: "#7fb6db"},
    {name: "sand", colour: "#ecd49a", detail: "#d3b572"},
    {name: "grass", colour: "#9ccb6b", detail: "#79ad4c"},
    {name: "forest", colour: "#6da55a", detail: "#2f6b41"},
];
const ALL = 0b1111; // one bit per type that is still possible
const UNKNOWN = "#eef1f2";

const typesIn = (options) => TYPES.map((_, i) => i).filter((i) => options & (1 << i));
const howMany = Array.from({length: ALL + 1}, (_, options) => typesIn(options).length);
/** What the neighbours can be, when a square can only be one of these options. */
const allowedAround = (options) => (options | (options << 1) | (options >> 1)) & ALL;

/**
 * Generates a map. At first every square can be anything. One is chosen, which removes options
 * around it, and so on until each square has only one option left.
 */
export class WaveFunctionCollapse {
    constructor(stage) {
        this.stage = stage;
        this.paused = false;
        this.resize();
    }

    resize() {
        const {width, height, isDemo} = this.stage;
        this.size = isDemo ? Math.max(14, width / 32) : Math.max(20, Math.min(30, width / 40));
        this.columns = Math.ceil(width / this.size);
        this.rows = Math.ceil(height / this.size);
        this.reset();
    }

    reset() {
        const count = this.columns * this.rows;
        this.ground = this.makeLayer();
        this.trees = this.makeLayer();
        /** The squares to paint again, and the ones that are still growing. */
        this.changed = new Set(Array(count).keys());
        this.growing = new Set();
        this.options = new Uint8Array(count).fill(ALL);
        this.type = new Int8Array(count).fill(-1);
        this.chosenAt = new Float32Array(count);
        this.left = count;
        this.finishedAt = 0;
        this.starts = Math.ceil(count / 45);
        this.perStep = count / 420; // a map takes about seven seconds
        this.waiting = 0;
    }

    neighbours(i) {
        const column = i % this.columns;
        const around = [];
        if (column > 0) around.push(i - 1);
        if (column < this.columns - 1) around.push(i + 1);
        if (i >= this.columns) around.push(i - this.columns);
        if (i + this.columns < this.options.length) around.push(i + this.columns);
        return around;
    }

    demo(time) {
        if (this.finishedAt && time > this.finishedAt + 5) this.reset();
    }

    update(time) {
        if (this.paused) return;
        this.waiting += this.perStep;
        for (; this.waiting >= 1; this.waiting--) this.chooseOne(time);
    }

    /** Chooses the type of one square: the one with the fewest options left. */
    chooseOne(time = this.stage.time) {
        // The first squares are chosen anywhere, so the map gets several regions instead of one big forest.
        const isStart = this.left > this.type.length - this.starts;
        const i = isStart ? this.anywhere() : this.mostCertain();
        if (i < 0) return;
        const around = this.neighbours(i).map((n) => this.type[n]);
        // A type is more likely when there is already some around. It makes lakes and forests instead of noise.
        const chances = typesIn(this.options[i]).map((type) => [
            type,
            1 + 1.5 * around.filter((n) => n === type).length,
        ]);
        let draw = Math.random() * chances.reduce((sum, [, chance]) => sum + chance, 0);
        const [type] = chances.find(([, chance]) => (draw -= chance) <= 0) ?? chances[0];
        this.type[i] = type;
        this.chosenAt[i] = time;
        this.options[i] = 1 << type;
        this.growing.add(i);
        this.spread(i);
        if (--this.left === 0) this.finishedAt = time;
    }

    anywhere() {
        let i;
        do i = Math.floor(Math.random() * this.type.length);
        while (this.type[i] >= 0);
        return i;
    }

    mostCertain() {
        let best = [];
        let fewest = Infinity;
        for (let i = 0; i < this.type.length; i++) {
            if (this.type[i] >= 0) continue;
            const count = howMany[this.options[i]];
            if (count < fewest) [best, fewest] = [[i], count];
            else if (count === fewest) best.push(i);
        }
        return best.length ? best[Math.floor(Math.random() * best.length)] : -1;
    }

    /** Rules out what has become impossible, from one square to the next, until nothing changes. */
    spread(start) {
        const queue = [start];
        while (queue.length) {
            const i = queue.pop();
            const allowed = allowedAround(this.options[i]);
            for (const n of this.neighbours(i)) {
                const left = this.options[n] & allowed;
                if (left === this.options[n]) continue;
                this.options[n] = left;
                this.changed.add(n);
                queue.push(n);
            }
        }
    }

    /** The square under the mouse, and what it can still be. */
    underPointer() {
        const {x, y, inside} = this.stage.pointer;
        if (!inside) return null;
        const i = Math.floor(y / this.size) * this.columns + Math.floor(x / this.size);
        if (i < 0 || i >= this.options.length) return null;
        return {i, names: typesIn(this.options[i]).map((type) => TYPES[type].name)};
    }

    /* ---------- The drawing ---------- */

    /** A sheet the size of the screen, where a finished square stays painted. */
    makeLayer() {
        const {canvas, ratio} = this.stage;
        const sheet = document.createElement("canvas");
        sheet.width = canvas.width;
        sheet.height = canvas.height;
        const ctx = sheet.getContext("2d");
        ctx.scale(ratio, ratio);
        return ctx;
    }

    corner(i) {
        return [(i % this.columns) * this.size, Math.floor(i / this.columns) * this.size];
    }

    draw(ctx) {
        const {size} = this;
        const {time, width, height, isDemo} = this.stage;
        for (const i of this.changed) if (this.type[i] < 0) this.paintUnknown(i);
        this.changed.clear();
        ctx.drawImage(this.ground.canvas, 0, 0, width, height);

        for (const i of this.growing) {
            const grown = smooth(0, 0.25, time - this.chosenAt[i]);
            const [x, y] = this.corner(i);
            const margin = (1 - grown) * size * 0.5;
            ctx.fillStyle = UNKNOWN;
            ctx.fillRect(x, y, size, size);
            ctx.fillStyle = TYPES[this.type[i]].colour;
            ctx.fillRect(x + margin, y + margin, size - margin * 2, size - margin * 2);
            if (grown === 1) this.paintFinished(i);
        }
        ctx.drawImage(this.trees.canvas, 0, 0, width, height);

        const under = isDemo ? null : this.underPointer();
        if (!under) return;
        ctx.strokeStyle = "#20303a";
        ctx.lineWidth = 2;
        ctx.strokeRect(...this.corner(under.i), size, size);
    }

    paintUnknown(i) {
        const [x, y] = this.corner(i);
        this.ground.fillStyle = UNKNOWN;
        this.ground.fillRect(x, y, this.size + 0.5, this.size + 0.5);
        this.drawOptions(this.ground, i, x, y);
    }

    paintFinished(i) {
        this.growing.delete(i);
        const [x, y] = this.corner(i);
        const type = this.type[i];
        this.ground.fillStyle = TYPES[type].colour;
        this.ground.fillRect(x, y, this.size + 0.5, this.size + 0.5);
        if (type === 3) this.drawTree(this.trees, x, y, i);
        else this.drawDetail(this.ground, type, x, y, i);
    }

    /** One small dot for each type that is still possible. */
    drawOptions(ctx, i, x, y) {
        const {size} = this;
        TYPES.forEach(({colour}, type) => {
            if (!(this.options[i] & (1 << type))) return;
            ctx.fillStyle = colour;
            ctx.beginPath();
            ctx.arc(x + size * (type % 2 ? 0.68 : 0.32), y + size * (type > 1 ? 0.68 : 0.32), size * 0.09, 0, TAU);
            ctx.fill();
        });
    }

    /** A few marks so the map isn't flat. The number of the square decides which ones get a mark. */
    drawDetail(ctx, type, x, y, i) {
        const {size} = this;
        const pick = (i * 7919) % 11;
        ctx.strokeStyle = ctx.fillStyle = TYPES[type].detail;
        ctx.lineWidth = Math.max(1, size * 0.07);
        ctx.lineCap = "round";
        ctx.beginPath();
        if (type === 0 && pick < 3) {
            ctx.moveTo(x + size * 0.2, y + size * 0.5);
            ctx.quadraticCurveTo(x + size * 0.35, y + size * 0.35, x + size * 0.5, y + size * 0.5);
            ctx.quadraticCurveTo(x + size * 0.65, y + size * 0.65, x + size * 0.8, y + size * 0.5);
            ctx.stroke();
        } else if (type === 1 && pick < 5) {
            ctx.arc(x + size * (0.25 + pick * 0.12), y + size * (0.3 + (pick % 3) * 0.2), size * 0.05, 0, TAU);
            ctx.fill();
        } else if (type === 2 && pick < 4) {
            for (const dx of [-0.12, 0, 0.12]) {
                ctx.moveTo(x + size * (0.5 + dx * 0.4), y + size * 0.65);
                ctx.lineTo(x + size * (0.5 + dx), y + size * 0.4);
            }
            ctx.stroke();
        }
    }

    drawTree(ctx, x, y, i) {
        const {size} = this;
        const shift = (((i * 7919) % 7) / 7 - 0.5) * 0.3;
        const [cx, cy, radius] = [x + size * (0.5 + shift), y + size * (0.45 - shift * 0.5), size * 0.42];
        ctx.fillStyle = "rgb(24 62 41 / 0.35)";
        ctx.beginPath();
        ctx.arc(cx + size * 0.08, cy + size * 0.16, radius, 0, TAU);
        ctx.fill();
        ctx.fillStyle = TYPES[3].detail;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "#4a8a55";
        ctx.beginPath();
        ctx.arc(cx - size * 0.1, cy - size * 0.1, radius * 0.5, 0, TAU);
        ctx.fill();
    }
}
