/**
 * Landing-page CSS. The store layout forces font-weight 400 on every element; these higher-specificity rules
 * re-allow bold text inside .lp-root only. Accent tints are CSS variables so admins can recolour a page.
 */
export const LP_CSS = `
.lp-root{--lp-soft:color-mix(in srgb,var(--lp-accent) 7%,white);--lp-line:color-mix(in srgb,var(--lp-accent) 24%,white);--lp-mint:color-mix(in srgb,var(--lp-accent) 14%,#E3F4EE);--lp-ink:#14212B}
@supports not (color:color-mix(in srgb,red 50%,white)){.lp-root{--lp-soft:#F2F6F8;--lp-line:#D3DEE6;--lp-mint:#E3F4EE}}
.lp-root .font-semibold{font-weight:600!important}.lp-root .font-bold{font-weight:700!important}.lp-root .font-extrabold{font-weight:800!important}
.lp-root strong,.lp-root b{font-weight:700!important}
.lp-md h2{font-size:1.5rem;font-weight:700!important;margin:1rem 0 .5rem}.lp-md h3{font-size:1.2rem;font-weight:700!important;margin:.8rem 0 .4rem}
.lp-md p{margin:.5rem 0;line-height:1.7}.lp-md ul{list-style:disc;padding-left:1.25rem;margin:.5rem 0}.lp-md a{text-decoration:underline}
`;
