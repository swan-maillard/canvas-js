/** Goes back in the history when we come from the menu, so it keeps its scroll position. */
export const keepMenuScroll = (link) => {
    const menu = new URL(link.href).pathname;
    link.addEventListener("click", (e) => {
        const from = document.referrer && new URL(document.referrer);
        const cameFromMenu =
            from && from.origin === location.origin && from.pathname.replace("index.html", "") === menu;
        if (!cameFromMenu || history.length < 2) return;
        e.preventDefault();
        history.back();
    });
};
