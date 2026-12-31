export const TAU = Math.PI * 2;
export const clamp = (x, min = 0, max = 1) => Math.min(max, Math.max(min, x));
export const mix = (a, b, t) => a + (b - a) * t;
/** Goes from 0 to 1 between two values, slowly at both ends. */
export const smooth = (from, to, x) => {
    const t = clamp((x - from) / (to - from));
    return t * t * (3 - 2 * t);
};
const parse = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** A colour between two others, written as #rrggbb. */
export const blend = (a, b, t) => {
    const [from, to] = [parse(a), parse(b)];
    return `rgb(${from.map((x, i) => Math.round(mix(x, to[i], t))).join(" ")})`;
};
