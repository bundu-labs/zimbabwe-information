/**
 * Mzizi's phone menu on the travel guide.
 *
 * Mintlify draws the header, sidebar and footer and has no menu at the foot of the screen, so this
 * script adds one with the same markup as `BottomNav` in @bundu/ui 1.5.0: up to four places in a
 * pill, and a fifth as a round button beside it. Its look is in mzizi.css. The icons are Mzizi's own.
 * Mintlify runs every .js file in this folder once on each full page load.
 */
(function () {
  if (window.mziziMenu) return;
  window.mziziMenu = true;

  const places = [
    {
      label: "Home",
      href: "/introduction",
      sections: ["/introduction", "/about-zimbabwe"],
      icon: "M3 11l9-7 9 7M5 10v8a2 2 0 002 2h3v-6h4v6h3a2 2 0 002-2v-8",
    },
    {
      label: "Places",
      href: "/destinations/provinces-regions",
      sections: ["/destinations", "/adventure", "/scenic", "/wildlife"],
      icon: "M12 21s7-6.1 7-11a7 7 0 10-14 0c0 4.9 7 11 7 11zM12 12.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z",
    },
    {
      label: "Plan",
      href: "/planning/first-time-visitors",
      sections: ["/planning", "/when-to-visit"],
      icon: "M9 4.5L4.9 6.2A1.5 1.5 0 0 0 4 7.6v10.5a1 1 0 0 0 1.4 0.9L9 17.5l6 2.5 4.1-1.7a1.5 1.5 0 0 0 0.9-1.4V6.4a1 1 0 0 0-1.4-0.9L15 7 9 4.5zM9 4.5v13M15 7v13",
    },
    {
      label: "Visas",
      href: "/essentials/visas-and-entry",
      sections: ["/essentials/visas-and-entry"],
      icon: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3zM9 12l2 2 4-4",
    },
    {
      label: "Book a trip",
      href: "/book",
      sections: ["/book"],
      icon: "M6 6h12a2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2V8a2 2 0 012-2zM4 10h16M8 3v4M16 3v4",
    },
  ];

  const SVG = "http://www.w3.org/2000/svg";

  function icon(path) {
    const svg = document.createElementNS(SVG, "svg");
    const attributes = {
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "1.75",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true",
    };
    for (const [name, value] of Object.entries(attributes))
      svg.setAttribute(name, value);
    const shape = document.createElementNS(SVG, "path");
    shape.setAttribute("d", path);
    svg.append(shape);
    return svg;
  }

  function link(place) {
    const a = document.createElement("a");
    a.href = place.href;
    a.dataset.slot = "bottom-nav-item";
    const label = document.createElement("span");
    label.dataset.slot = "bottom-nav-label";
    label.textContent = place.label;
    a.append(icon(place.icon), label);
    // Stay in the page when Mintlify can move without a full load; it saves data on a phone.
    a.addEventListener("click", (event) => {
      const plain =
        event.button === 0 &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.shiftKey &&
        !event.altKey;
      if (!plain || !window.mintlify?.navigate) return;
      event.preventDefault();
      window.mintlify.navigate(place.href);
    });
    return a;
  }

  const links = places.map(link);
  links[4].dataset.aside = "";

  function markCurrent() {
    const path = window.location.pathname.replace(/\/$/, "") || "/introduction";
    places.forEach((place, i) => {
      const here = place.sections.some(
        (s) => path === s || path.startsWith(s + "/"),
      );
      if (here) links[i].setAttribute("aria-current", "page");
      else links[i].removeAttribute("aria-current");
    });
  }

  const nav = document.createElement("nav");
  nav.setAttribute("aria-label", "Main menu");
  nav.dataset.slot = "mzizi-bottom-nav";
  nav.dataset.look = "shell";
  nav.dataset.hideFrom = "lg";
  const group = document.createElement("div");
  group.dataset.slot = "bottom-nav-group";
  group.append(...links.slice(0, 4));
  nav.append(group, links[4]);

  markCurrent();
  document.body.append(nav);
  document.body.classList.add("has-mzizi-menu");
  window.addEventListener("mintlify:navigate", markCurrent);
})();
