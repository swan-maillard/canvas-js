import {keepMenuScroll} from "./back.js";

const STEP = 1 / 60; // s, every sketch moves by the same small steps, whatever the screen

/**
 * Runs a sketch in a canvas: its size, the mouse and the animation loop.
 *
 * A sketch is a class with `update(time)` and `draw(ctx)`. It can also have `resize()`,
 * `press()`, `release()`, and `demo(time)`, which moves the mouse by itself in the menu.
 */
export class Stage {
    constructor(canvas, Sketch, {demo = false} = {}) {
        this.canvas = canvas;
        this.isDemo = demo;
        this.pointer = {x: 0, y: 0, lastX: 0, lastY: 0, down: false, inside: false};
        this.time = 0;
        this.late = 0;
        this.running = false;
        this.still = matchMedia("(prefers-reduced-motion: reduce)").matches;
        this.ctx = canvas.getContext("2d");
        this.measure();
        this.sketch = new Sketch(this);
        if (demo) for (let i = 0; i < 90; i++) this.step(); // already moving when it comes into view
        this.draw();
        this.listen();
        this.watchVisibility();
    }

    /** The canvas has as many pixels as the screen can show, but the sketches count in CSS pixels. */
    measure() {
        const box = this.canvas.getBoundingClientRect();
        this.width = Math.max(1, box.width);
        this.height = Math.max(1, box.height);
        this.ratio = Math.min(devicePixelRatio || 1, 2);
        this.canvas.width = Math.round(this.width * this.ratio);
        this.canvas.height = Math.round(this.height * this.ratio);
    }

    listen() {
        new ResizeObserver(() => {
            const box = this.canvas.getBoundingClientRect();
            if (!box.width || (box.width === this.width && box.height === this.height)) return;
            this.measure();
            this.sketch.resize?.();
            this.draw();
        }).observe(this.canvas);

        const {pointer, canvas} = this;
        const place = (e) => {
            const box = canvas.getBoundingClientRect();
            pointer.x = e.clientX - box.left;
            pointer.y = e.clientY - box.top;
        };
        canvas.addEventListener("pointerenter", (e) => {
            place(e);
            pointer.lastX = pointer.x;
            pointer.lastY = pointer.y;
            pointer.inside = true;
        });
        canvas.addEventListener("pointermove", place);
        canvas.addEventListener("pointerleave", () => (pointer.inside = false));
        if (this.isDemo) return; // In the menu, a click opens the sketch.

        canvas.addEventListener("pointerdown", (e) => {
            place(e);
            pointer.lastX = pointer.x;
            pointer.lastY = pointer.y;
            pointer.down = pointer.inside = true;
            canvas.setPointerCapture(e.pointerId);
            this.sketch.press?.();
        });
        const release = (e) => {
            if (!pointer.down) return;
            pointer.down = false;
            if (e.pointerType === "touch") pointer.inside = false;
            this.sketch.release?.();
        };
        canvas.addEventListener("pointerup", release);
        canvas.addEventListener("pointercancel", release);
    }

    /** A sketch stops when it isn't on the screen. */
    watchVisibility() {
        new IntersectionObserver(([entry]) => {
            this.running = entry.isIntersecting;
            if (!this.running) return;
            if (this.still && this.isDemo) return this.showStill();
            this.last = performance.now();
            requestAnimationFrame(this.frame);
        }).observe(this.canvas);
    }

    frame = (now) => {
        if (!this.running) return;
        this.late = Math.min(this.late + (now - this.last) / 1000, STEP * 3);
        this.last = now;
        while (this.late >= STEP) {
            this.step();
            this.late -= STEP;
        }
        this.draw();
        requestAnimationFrame(this.frame);
    };

    step() {
        const {pointer, sketch} = this;
        this.time += STEP;
        if (this.isDemo && !pointer.inside) sketch.demo?.(this.time);
        sketch.update(this.time);
        pointer.lastX = pointer.x;
        pointer.lastY = pointer.y;
    }

    draw() {
        this.ctx.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
        this.sketch.draw(this.ctx);
    }

    /** For someone who asked for less motion: the sketch as it looks after three seconds. */
    showStill() {
        while (this.time < 3) this.step();
        this.draw();
    }
}

/** Opens a sketch on its own page. */
export const open = (Sketch) => {
    keepMenuScroll(document.querySelector("#back-to-menu"));
    return new Stage(document.querySelector("#stage"), Sketch).sketch;
};
