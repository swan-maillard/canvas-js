import {TAU, clamp} from "../maths.js";

/** From grey to orange: the further a dot is from home, the warmer. */
const COLOURS = Array.from({length: 10}, (_, i) => {
    const mix = (from, to) => Math.round(from + ((to - from) * i) / 9);
    return `rgb(${mix(220, 255)} ${mix(220, 106)} ${mix(228, 61)})`;
});

/** A field of dots that run away from the pointer, and go home once it has left. */
export class Magnet {
    constructor(stage) {
        this.stage = stage;
        this.shock = 0;
        this.resize();
    }

    resize() {
        const {width, height} = this.stage;
        this.reach = clamp(Math.min(width, height) * 0.24, 70, 170);
        const gap = Math.max(this.stage.isDemo ? 11 : 13, Math.sqrt((width * height) / 5500));
        this.size = gap * 0.2;
        this.stamps = COLOURS.map((colour, i) => this.stampFor(colour, i));
        this.dots = [];
        for (let y = gap / 2; y < height + gap; y += gap)
            for (let x = gap / 2; x < width + gap; x += gap) {
                const homeX = x + (Math.random() - 0.5) * gap * 0.9;
                const homeY = y + (Math.random() - 0.5) * gap * 0.9;
                this.dots.push({homeX, homeY, x: homeX, y: homeY, vx: 0, vy: 0});
            }
    }

    /** A click pushes the dots much further, for a moment. */
    press() {
        this.shock = 1;
    }

    demo(time) {
        const {pointer, width, height} = this.stage;
        pointer.x = width * (0.5 + 0.3 * Math.sin(time * 0.9));
        pointer.y = height * (0.5 + 0.26 * Math.sin(time * 1.4 + 1));
    }

    update() {
        const {pointer, isDemo} = this.stage;
        const isNear = pointer.inside || isDemo;
        this.shock *= 0.9;
        const reach = this.reach * (1 + this.shock * 1.6);
        for (const dot of this.dots) {
            // Home pulls like a spring…
            dot.vx += (dot.homeX - dot.x) * 0.02;
            dot.vy += (dot.homeY - dot.y) * 0.02;
            // …and the pointer pushes, more and more as it gets closer.
            const dx = dot.x - pointer.x;
            const dy = dot.y - pointer.y;
            const distance = Math.hypot(dx, dy) || 1;
            if (isNear && distance < reach) {
                const push = ((1 - distance / reach) * 3.4) / distance;
                dot.vx += dx * push;
                dot.vy += dy * push;
            }
            dot.x += dot.vx *= 0.86;
            dot.y += dot.vy *= 0.86;
        }
    }

    /** Drawing thousands of circles is slow, so each colour is drawn once in a small canvas, then copied. */
    stampFor(colour, i) {
        const {ratio} = this.stage;
        const radius = this.size * (1 + (i / (COLOURS.length - 1)) * 0.7);
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = Math.ceil(radius * 2 * ratio) + 2;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = colour;
        ctx.arc(canvas.width / 2, canvas.width / 2, radius * ratio, 0, TAU);
        ctx.fill();
        return {canvas, width: canvas.width / ratio};
    }

    draw(ctx) {
        const {width, height} = this.stage;
        ctx.fillStyle = "#17171d";
        ctx.fillRect(0, 0, width, height);
        for (const {x, y, homeX, homeY} of this.dots) {
            const away = clamp(Math.hypot(x - homeX, y - homeY) / (this.reach * 0.55));
            const stamp = this.stamps[Math.round(away * (COLOURS.length - 1))];
            ctx.drawImage(stamp.canvas, x - stamp.width / 2, y - stamp.width / 2, stamp.width, stamp.width);
        }
    }
}
