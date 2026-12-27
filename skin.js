(() => {
  const root = document.documentElement;
  const api = (globalThis.browser || globalThis.chrome)?.storage?.local;
  document.addEventListener("DOMContentLoaded", async () => {
    let s = {};
    try { s = (await api?.get(null)) || {}; } catch {}
    if (s.off) return;
    const links = [...document.querySelectorAll(".m-menu__nav a[href]")].filter((a) => /^(\/|http)/.test(a.getAttribute("href")));
    // Keep the original header and sidebar if there is nothing to replace them with.
    if (!links.length) return;
    root.dataset.skin = s.look2 || "studio";
    const url = (globalThis.browser || globalThis.chrome)?.runtime?.getURL("font.woff2");
    if (url) {
      const face = document.createElement("style");
      face.textContent = `@font-face{font-family:"FlexSans";src:url("${url}") format("woff2");font-weight:200 800;font-display:swap}`;
      document.head.append(face);
    }

    const bar = document.createElement("header");
    bar.className = "rx-top";
    const brand = document.createElement("strong");
    brand.textContent = "▲ Flex";
    const nav = document.createElement("nav");
    links.forEach((a) => {
      const l = document.createElement("a");
      l.href = a.href;
      l.textContent = a.textContent.trim();
      if (a.pathname === location.pathname) l.className = "on";
      nav.append(l);
    });
    const swap = document.createElement("button");
    swap.type = "button";
    const names = { studio: "Studio", neon: "Neon", mono: "Minimal", cel: "Cel-shaded" };
    const order = Object.keys(names);
    const label = () => (swap.textContent = "Style: " + names[root.dataset.skin]);
    swap.onclick = () => {
      root.dataset.skin = order[(order.indexOf(root.dataset.skin) + 1) % order.length];
      try { api?.set({ look2: root.dataset.skin }); } catch {}
      label();
    };
    label();
    bar.append(brand, nav, swap);
    const password = document.querySelector('a[href*="ChangePassword" i]');
    if (password) {
      const l = document.createElement("a");
      l.href = password.href;
      l.textContent = "Change password";
      bar.append(l);
    }
    const out = document.querySelector('a[href*="Logout" i], a[href*="LogOff" i], a[href*="SignOut" i]');
    if (out) {
      const l = document.createElement("a");
      l.href = out.href;
      l.textContent = "Log out";
      l.onclick = (e) => { e.preventDefault(); out.click(); };
      bar.append(l);
      root.classList.add("rx-full");
    }
    document.body.prepend(bar);
    root.classList.add("rx");

    // Keep the control buttons inside the bar so they never cover the page.
    const move = () => {
      const tools = document.querySelector(".fx-switch");
      if (tools) bar.append(tools);
      return !!tools;
    };
    if (!move()) new MutationObserver((_, watch) => move() && watch.disconnect()).observe(document.body, { childList: true });
  });
})();
