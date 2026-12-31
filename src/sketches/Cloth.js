import {blend, clamp} from "../maths.js";

const BACKGROUND = "#cfe0e6";
const CLOTH = "#e2614f";
const SHADOW = "#8c2f38";
const TIGHTENING = 14; // times per step: the more, the less the cloth stretches

// From the darkest fold to full light.
const SHADES = Array.from({length: 32}, (_, i) => blend(SHADOW, CLOTH, i / 31));

class Knot {
    constructor(x, y, z, pinned) {
        Object.assign(this, {x, y, z, pinned});
        this.oldX = x;
        this.oldY = y;
        this.oldZ = z;
    }

    /** The speed is the distance made since the last step. Gravity and wind are added to it. */
    fall(gravity, wind) {
        if (this.pinned) return;
        const {x, y, z} = this;
        this.x += (x - this.oldX) * 0.985 + wind * 0.2;
        this.y += (y - this.oldY) * 0.985 + gravity;
        this.z += (z - this.oldZ) * 0.97 + wind;
        this.oldX = x;
        this.oldY = y;
        this.oldZ = z;
    }

    distanceTo({x, y}) {
        return Math.hypot(this.x - x, this.y - y);
    }
}

class Thread {
    constructor(from, to, length) {
        Object.assign(this, {from, to, length, cut: false});
    }

    /** Moves both knots so they are at the right distance again. A pinned knot doesn't move. */
    tighten() {
        const {from, to, cut, length} = this;
        if (cut || (from.pinned && to.pinned)) return;
        const [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z];
        const distance = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
        const pull = (1 - length / distance) / (from.pinned || to.pinned ? 1 : 2);
        if (!from.pinned) {
            from.x += dx * pull;
            from.y += dy * pull;
            from.z += dz * pull;
        }
        if (!to.pinned) {
            to.x -= dx * pull;
            to.y -= dy * pull;
            to.z -= dz * pull;
        }
    }

    /** Does the line from a to b cross this thread? */
    isCrossedBy(a, b) {
        const {from, to} = this;
        const side = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
        return side(a, b, from) * side(a, b, to) <= 0 && side(from, to, a) * side(from, to, b) <= 0;
    }
}

/** A grid of knots held together by threads. */
export class Cloth {
    constructor(stage) {
        this.stage = stage;
        this.editing = false;
        this.reset();
    }

    resize() {
        this.reset();
    }

    reset() {
        const {width, height, time} = this.stage;
        const columns = width < 600 ? 30 : 46;
        this.gap = Math.min(width * 0.8, height * 1.3) / columns;
        const rows = Math.floor((height * 0.62) / this.gap);
        this.threads = [];
        this.squares = [];
        this.ties = []; // the threads added by hand
        this.firstKnot = null;
        this.startedAt = time;
        this.demoCut = false;

        const grid = [];
        for (let row = 0; row <= rows; row++) {
            grid[row] = [];
            for (let column = 0; column <= columns; column++) grid[row][column] = this.makeKnot(row, column, columns);
        }
        const across = grid.map((knots) => knots.slice(1).map((knot, i) => this.link(knots[i], knot)));
        const down = grid.slice(1).map((knots, i) => knots.map((knot, column) => this.link(grid[i][column], knot)));
        for (let row = 0; row < rows; row++)
            for (let column = 0; column < columns; column++)
                this.squares.push({
                    corners: [
                        grid[row][column],
                        grid[row][column + 1],
                        grid[row + 1][column + 1],
                        grid[row + 1][column],
                    ],
                    sides: [across[row][column], down[row][column + 1], across[row + 1][column], down[row][column]],
                });
        this.knots = grid.flat();
    }

    /** The top row is pinned, a bit too tight and in a wave, which makes the folds. */
    makeKnot(row, column, columns) {
        const {width, height} = this.stage;
        const x = width / 2 + (column - columns / 2) * this.gap * 0.86;
        const y = height * 0.17 + row * this.gap;
        return new Knot(x, y, Math.sin(column * 0.52) * this.gap * 1.4, row === 0);
    }

    link(from, to) {
        const thread = new Thread(from, to, this.gap);
        this.threads.push(thread);
        return thread;
    }

    /* ---------- Mouse ---------- */

    press() {
        if (this.editing) this.firstKnot = this.knotUnderMouse();
    }

    /** A click on a knot pins it. A drag to another one ties them. */
    release() {
        const [first, second] = [this.firstKnot, this.knotUnderMouse()];
        this.firstKnot = null;
        if (!this.editing || !first || !second) return;
        if (first === second) {
            first.pinned = !first.pinned;
            return;
        }
        const tie = this.link(first, second);
        tie.length = first.distanceTo(second);
        this.ties.push(tie);
    }

    knotUnderMouse() {
        const {pointer} = this.stage;
        const closest = this.knots.reduce((a, b) => (a.distanceTo(pointer) < b.distanceTo(pointer) ? a : b));
        return closest.distanceTo(pointer) < 15 ? closest : null;
    }

    cut(from, to) {
        for (const thread of this.threads) if (thread.isCrossedBy(from, to)) thread.cut = true;
    }

    push({x, y, lastX, lastY}) {
        const speed = Math.min(Math.hypot(x - lastX, y - lastY), 30);
        if (!speed) return;
        const reach = this.gap * 5;
        for (const knot of this.knots) knot.oldZ -= Math.max(0, 1 - knot.distanceTo({x, y}) / reach) * speed * 0.06;
    }

    /** On the menu, the cloth gets cut by itself, then starts again. */
    demo(time) {
        const age = time - this.startedAt;
        const {width, height} = this.stage;
        if (age > 3 && !this.demoCut) {
            this.demoCut = true;
            this.cut({x: width * 0.6, y: height * 0.4}, {x: width * 0.68, y: height});
        }
        if (age > 14) this.reset();
    }

    /* ---------- Movement ---------- */

    update(time) {
        if (this.editing) return;
        const {pointer} = this.stage;
        if (pointer.down) this.cut({x: pointer.lastX, y: pointer.lastY}, pointer);
        else if (pointer.inside) this.push(pointer);

        for (const knot of this.knots) {
            const wind = Math.sin(time * 1.6 + knot.x * 0.01 + knot.y * 0.005) * this.gap * 0.004;
            knot.fall(this.gap * 0.014, wind);
        }
        // A tie gets shorter little by little, so its two knots are attracted to each other.
        for (const tie of this.ties) tie.length = Math.max(this.gap, tie.length * 0.96);
        for (let i = 0; i < TIGHTENING; i++) for (const thread of this.threads) thread.tighten();
    }

    /* ---------- Drawing ---------- */

    draw(ctx) {
        ctx.fillStyle = BACKGROUND;
        ctx.fillRect(0, 0, this.stage.width, this.stage.height);
        const threads = new Path2D();
        this.drawSquares(ctx, threads);

        for (const {from, to, cut} of this.ties) if (!cut) this.addLine(threads, from, to);
        if (this.firstKnot) this.addLine(threads, this.firstKnot, this.stage.pointer);
        ctx.strokeStyle = SHADOW;
        ctx.lineWidth = 1;
        ctx.stroke(threads);
        if (this.editing) this.drawKnots(ctx);
    }

    addLine(path, from, to) {
        path.moveTo(from.x, from.y);
        path.lineTo(to.x, to.y);
    }

    /** The squares of the same shade are drawn together, because it is faster. */
    drawSquares(ctx, threads) {
        const paths = SHADES.map(() => new Path2D());
        for (const {corners, sides} of this.squares) {
            if (sides.some(({cut}) => cut)) {
                for (const {from, to, cut} of sides) if (!cut) this.addLine(threads, from, to);
                continue;
            }
            const [a, , c] = corners;
            const [middleX, middleY] = [(a.x + c.x) / 2, (a.y + c.y) / 2];
            const path = paths[this.shadeOf(corners)];
            corners.forEach(({x, y}, i) => {
                // Half a pixel bigger, so there is no gap between two squares.
                const [px, py] = [x + Math.sign(x - middleX) * 0.5, y + Math.sign(y - middleY) * 0.5];
                if (i) path.lineTo(px, py);
                else path.moveTo(px, py);
            });
            path.closePath();
        }
        paths.forEach((path, i) => {
            ctx.fillStyle = SHADES[i];
            ctx.fill(path);
        });
    }

    /** The light a square gets depends on the direction it faces. */
    shadeOf([a, b, , d]) {
        const [ux, uy, uz] = [b.x - a.x, b.y - a.y, b.z - a.z];
        const [vx, vy, vz] = [d.x - a.x, d.y - a.y, d.z - a.z];
        const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
        const light = (nx * -0.55 + ny * -0.25 + nz * 0.8) / (Math.hypot(nx, ny, nz) || 1);
        return Math.round(clamp(light) * (SHADES.length - 1));
    }

    drawKnots(ctx) {
        for (const {x, y, pinned} of this.knots) {
            const size = pinned ? 6 : 3;
            ctx.fillStyle = pinned ? "#1f3a46" : "#ffffffb0";
            ctx.fillRect(x - size / 2, y - size / 2, size, size);
        }
        const knot = this.stage.pointer.inside && this.knotUnderMouse();
        if (!knot) return;
        ctx.strokeStyle = "#1f3a46";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(knot.x, knot.y, 8, 0, 7);
        ctx.stroke();
    }
}
