import {TAU} from "../maths.js";

const BALLS = 18;
const EDGE = 0.32; // there is slime where the sum of the balls is above this
const REACH = 2; // how far a ball counts, in radiuses

/** A blob of slime made of balls that melt into each other. It is pulled by the pointer. */
export class Slime {
    constructor(stage) {
        this.stage = stage;
        this.balls = Array.from({length: BALLS}, (_, i) => ({
            size: 0.75 + Math.random() * 0.6,
            phase: Math.random() * TAU,
            pace: 0.35 + Math.random() * 0.5,
            // Some balls are heavier: they follow the pointer less, so the slime stretches.
            weight: 0.4 + (i / BALLS) * 1.6,
            x: stage.width / 2,
            y: stage.height / 2,
            vx: 0,
            vy: 0,
        }));
        this.resize();
    }

    /** The slime is computed on a grid of points, a few pixels apart. */
    resize() {
        const {width, height} = this.stage;
        this.unit = Math.min(width, height) * 0.115;
        this.gap = Math.max(3, this.unit / 14);
        this.columns = Math.ceil(width / this.gap) + 1;
        this.rows = Math.ceil(height / this.gap) + 1;
        this.grid = new Float32Array(this.columns * this.rows);
    }

    demo(time) {
        const {pointer, width, height} = this.stage;
        pointer.x = width * (0.5 + 0.18 * Math.sin(time * 0.8));
        pointer.y = height * (0.5 + 0.1 * Math.sin(time * 1.3));
    }

    update(time) {
        const {pointer, width, height, isDemo} = this.stage;
        const attracted = pointer.inside || isDemo;
        const [centreX, centreY] = attracted ? [pointer.x, pointer.y] : [width / 2, height / 2];
        const hold = pointer.down ? 2.6 : 1;
        for (const ball of this.balls) {
            // Each ball turns around the centre of the blob, on its own path.
            const turn = time * ball.pace + ball.phase;
            const spread = this.unit * (pointer.down ? 0.7 : 1.7);
            const goalX = centreX + Math.cos(turn) * spread * Math.sin(turn * 0.6 + ball.phase);
            const goalY = centreY + Math.sin(turn * 1.2) * spread;
            ball.vx += ((goalX - ball.x) * 0.0032 * hold) / ball.weight;
            ball.vy += ((goalY - ball.y) * 0.0032 * hold) / ball.weight;
            ball.x += ball.vx *= 0.93;
            ball.y += ball.vy *= 0.93;
        }
    }

    /** Each ball adds a value to the points around it: 1 in its centre, less and less further away. */
    fillGrid() {
        const {grid, gap, columns, rows, unit} = this;
        grid.fill(0);
        for (const {x, y, size} of this.balls) {
            const reach = size * unit * REACH;
            const [left, right] = [Math.max(0, Math.ceil((x - reach) / gap)), Math.min(columns - 1, (x + reach) / gap)];
            const [top, bottom] = [Math.max(0, Math.ceil((y - reach) / gap)), Math.min(rows - 1, (y + reach) / gap)];
            for (let row = top; row <= bottom; row++)
                for (let column = left; column <= right; column++) {
                    const far = ((column * gap - x) ** 2 + (row * gap - y) ** 2) / reach ** 2;
                    if (far < 1) grid[row * columns + column] += (1 - far) ** 2;
                }
        }
    }

    /** The shape made by the points above a level: whole squares inside, and cut squares along the edge. */
    shapeAbove(level) {
        const {grid, gap, columns, rows} = this;
        const shape = new Path2D();
        for (let row = 0; row < rows - 1; row++) {
            let start = -1; // where the current line of whole squares begins
            for (let column = 0; column < columns; column++) {
                const at = row * columns + column;
                const corners = [grid[at], grid[at + 1], grid[at + columns + 1], grid[at + columns]];
                const inside = column < columns - 1 ? corners.filter((value) => value > level).length : 0;
                if (inside === 4) {
                    if (start < 0) start = column;
                    continue;
                }
                if (start >= 0) shape.rect(start * gap, row * gap, (column - start) * gap, gap);
                start = -1;
                if (inside) this.cutSquare(shape, column, row, corners, level);
            }
        }
        return shape;
    }

    /** Goes around a square, and stops on each side at the exact place where the level is crossed. */
    cutSquare(shape, column, row, corners, level) {
        const places = [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
        ];
        let first = true;
        const add = (x, y) => {
            shape[first ? "moveTo" : "lineTo"]((column + x) * this.gap, (row + y) * this.gap);
            first = false;
        };
        corners.forEach((value, i) => {
            const next = corners[(i + 1) % 4];
            const [[x, y], [nextX, nextY]] = [places[i], places[(i + 1) % 4]];
            if (value > level) add(x, y);
            if (value > level !== next > level) {
                const part = (level - value) / (next - value);
                add(x + (nextX - x) * part, y + (nextY - y) * part);
            }
        });
        shape.closePath();
    }

    /** The same shape several times: its shadow, its dark side, then lighter and lighter towards the light. */
    draw(ctx) {
        const {unit} = this;
        const {width, height} = this.stage;
        ctx.fillStyle = "#cabfed";
        ctx.fillRect(0, 0, width, height);
        this.fillGrid();
        const slime = this.shapeAbove(EDGE);
        const fill = (shape, colour, x = 0, y = 0) => {
            ctx.save();
            ctx.translate(x * unit, y * unit);
            ctx.fillStyle = colour;
            ctx.fill(shape);
            ctx.restore();
        };
        fill(slime, "#ab9edb", 0.14, 0.3);
        fill(slime, "#4f9a34");
        ctx.save();
        ctx.clip(slime);
        fill(slime, "#86c83a", -0.07, -0.16);
        fill(this.shapeAbove(EDGE * 2.6), "#9bd84b", -0.1, -0.2);
        ctx.restore();
        this.drawBubbles(ctx);
    }

    /** A few bubbles, that follow the biggest balls. */
    drawBubbles(ctx) {
        const {unit} = this;
        for (const {x, y, size} of this.balls) {
            if (size < 1.05) continue;
            const radius = unit * (size - 0.9) * 0.55;
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, TAU);
            ctx.fillStyle = "#c4ee7c";
            ctx.fill();
            ctx.beginPath();
            ctx.arc(x - radius * 0.32, y - radius * 0.36, radius * 0.3, 0, TAU);
            ctx.fillStyle = "#ffffff";
            ctx.fill();
        }
    }
}
