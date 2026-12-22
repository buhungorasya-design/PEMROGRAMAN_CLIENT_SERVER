/* =========================================================
   SIABAK UX layer (interaksi)
   Hanya efek tampilan: tidak membaca/menulis data, tidak mengubah
   handler, form, request, atau alur yang sudah ada. Semua efek
   bersifat tambahan dan aman dimatikan dengan melepas file ini.
   ========================================================= */
(() => {
    "use strict";

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const root = document.documentElement;

    const onReady = (fn) => {
        if (document.readyState === "loading") {
            document.addEventListener("DOMContentLoaded", fn, { once: true });
        } else {
            fn();
        }
    };

    /* ---------- 0. Munculkan konten bertahap saat masuk viewport ---------- */
    const REVEAL_SELECTOR = [
        ".home-page:not(.student-app) .community-section-heading",
        ".home-page:not(.student-app) .feature-card",
        ".home-page:not(.student-app) .community-card",
        ".student-app-content > .student-page-heading",
        ".student-app-content > .student-content-panel",
        ".student-app-content .student-summary-card",
        ".student-app-content .admin-heading",
        ".student-app-content .admin-stat-card",
        ".student-app-content .admin-panel",
        ".student-app-content .room-card"
    ].join(",");

    const initReveal = () => {
        if (reduceMotion || !("IntersectionObserver" in window)) return;

        const observed = new WeakSet();
        const observer = new IntersectionObserver((entries, currentObserver) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                entry.target.classList.add("is-visible");
                currentObserver.unobserve(entry.target);
            });
        }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });

        const observe = (node) => {
            if (!(node instanceof Element) || observed.has(node) || !node.matches(REVEAL_SELECTOR)) return;
            observed.add(node);
            const siblings = [...node.parentElement.children].filter((sibling) => sibling.matches(REVEAL_SELECTOR));
            const index = siblings.indexOf(node);
            node.style.setProperty("--ux-reveal-delay", `${Math.min(index, 4) * 75}ms`);
            node.classList.add("ux-reveal");
            observer.observe(node);
        };

        document.querySelectorAll(REVEAL_SELECTOR).forEach(observe);

        const contentObserver = new MutationObserver((records) => {
            records.forEach((record) => {
                record.addedNodes.forEach((node) => {
                    observe(node);
                    if (node instanceof Element) node.querySelectorAll(REVEAL_SELECTOR).forEach(observe);
                });
            });
        });
        contentObserver.observe(document.body, { childList: true, subtree: true });
    };

    /* ---------- 1. Indikator gulir + bayangan header ---------- */
    const initScroll = () => {
        const bar = document.createElement("div");
        bar.className = "ux-progress";
        bar.setAttribute("aria-hidden", "true");
        document.body.appendChild(bar);

        const header = document.querySelector(".header");
        let ticking = false;

        const update = () => {
            ticking = false;
            const max = root.scrollHeight - window.innerHeight;
            const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
            bar.style.setProperty("--ux-scroll", ratio.toFixed(4));
            if (header) header.classList.toggle("ux-scrolled", window.scrollY > 8);
        };

        window.addEventListener("scroll", () => {
            if (!ticking) {
                ticking = true;
                requestAnimationFrame(update);
            }
        }, { passive: true });
        window.addEventListener("resize", update, { passive: true });
        update();
    };

    /* ---------- 2. Riak (ripple) pada tombol ---------- */
    const RIPPLE_SELECTOR = [
        ".nav-button", ".home-button", ".submit-button", ".room-action",
        ".location-button", ".community-join-button", ".siakad-primary",
        ".siakad-outline", ".home-secondary-link", ".text-button"
    ].join(",");

    const initRipple = () => {
        if (reduceMotion) return;
        document.addEventListener("pointerdown", (event) => {
            if (event.button !== 0) return;
            const target = event.target.closest(RIPPLE_SELECTOR);
            if (!target || target.disabled || target.getAttribute("aria-disabled") === "true") return;

            if (!target.classList.contains("ux-ripple-host")) {
                const position = getComputedStyle(target).position;
                if (position === "static") target.classList.add("ux-ripple-host");
                else target.style.overflow = target.style.overflow || "hidden";
            }

            const rect = target.getBoundingClientRect();
            const size = Math.max(rect.width, rect.height) * 2.2;
            const ripple = document.createElement("span");
            ripple.className = "ux-ripple";
            ripple.setAttribute("aria-hidden", "true");
            ripple.style.width = ripple.style.height = `${size}px`;
            ripple.style.left = `${event.clientX - rect.left - size / 2}px`;
            ripple.style.top = `${event.clientY - rect.top - size / 2}px`;
            target.appendChild(ripple);
            ripple.addEventListener("animationend", () => ripple.remove(), { once: true });
        }, { passive: true });
    };

    /* ---------- 3. Sorotan kursor pada kartu ---------- */
    const GLOW_SELECTOR = [
        ".feature-card", ".community-card", ".student-summary-card",
        ".admin-stat-card", ".room-card", ".service-card", ".workflow-step"
    ].join(",");

    const initGlow = () => {
        if (reduceMotion || !finePointer) return;

        document.addEventListener("pointerover", (event) => {
            const card = event.target.closest(GLOW_SELECTOR);
            if (!card || card.classList.contains("ux-glow-host")) return;
            const position = getComputedStyle(card).position;
            if (position !== "static" && position !== "relative") return;
            card.classList.add("ux-glow-host");
            const glow = document.createElement("span");
            glow.className = "ux-glow";
            glow.setAttribute("aria-hidden", "true");
            card.insertBefore(glow, card.firstChild);
        }, { passive: true });

        document.addEventListener("pointermove", (event) => {
            const card = event.target.closest(".ux-glow-host");
            if (!card) return;
            const rect = card.getBoundingClientRect();
            card.style.setProperty("--mx", `${event.clientX - rect.left}px`);
            card.style.setProperty("--my", `${event.clientY - rect.top}px`);
        }, { passive: true });
    };

    /* ---------- 4. Kartu peran miring 3D + tombol magnet ---------- */
    const initTilt = () => {
        if (reduceMotion || !finePointer) return;
        const MAX = 7;

        document.querySelectorAll(".attendance-role-profile").forEach((card) => {
            card.classList.add("ux-tilt");
            let frame = 0;

            card.addEventListener("pointermove", (event) => {
                if (frame) cancelAnimationFrame(frame);
                frame = requestAnimationFrame(() => {
                    const rect = card.getBoundingClientRect();
                    const px = (event.clientX - rect.left) / rect.width - 0.5;
                    const py = (event.clientY - rect.top) / rect.height - 0.5;
                    card.style.setProperty("--ux-ry", `${(px * MAX * 2).toFixed(2)}deg`);
                    card.style.setProperty("--ux-rx", `${(-py * MAX * 2).toFixed(2)}deg`);
                    card.classList.add("is-tilting");
                });
            });

            card.addEventListener("pointerleave", () => {
                if (frame) cancelAnimationFrame(frame);
                card.classList.remove("is-tilting");
                card.style.removeProperty("--ux-rx");
                card.style.removeProperty("--ux-ry");
            });
        });

        document.querySelectorAll(".community-join-button, .siakad-primary").forEach((button) => {
            button.classList.add("ux-magnet");
            button.addEventListener("pointermove", (event) => {
                const rect = button.getBoundingClientRect();
                const dx = (event.clientX - (rect.left + rect.width / 2)) / rect.width;
                const dy = (event.clientY - (rect.top + rect.height / 2)) / rect.height;
                button.style.transform = `translate(${(dx * 8).toFixed(1)}px, ${(dy * 6 - 2).toFixed(1)}px)`;
            });
            button.addEventListener("pointerleave", () => {
                button.style.transform = "";
            });
        });
    };

    /* ---------- 5. Angka hitung naik (hanya teks numerik dari server) ---------- */
    const initCountUp = () => {
        if (reduceMotion || !("IntersectionObserver" in window)) return;

        const NUMERIC = /^(\d{1,3}(?:[.,]\d+)?|\d+)(%?)$/;
        const targets = document.querySelectorAll(".student-summary-card strong, .admin-stat-card strong");

        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                observer.unobserve(entry.target);
                run(entry.target);
            });
        }, { threshold: 0.4 });

        const run = (element) => {
            const original = element.textContent.trim();
            const match = original.match(NUMERIC);
            if (!match) return;
            const rawNumber = match[1];
            const decimalSeparator = rawNumber.includes(",") ? "," : ".";
            const decimals = rawNumber.includes(decimalSeparator) ? rawNumber.split(decimalSeparator)[1].length : 0;
            const end = parseFloat(rawNumber.replace(",", "."));
            if (!Number.isFinite(end) || end === 0) return;

            const duration = 900;
            const start = performance.now();
            element.setAttribute("aria-label", original);

            const tick = (now) => {
                const t = Math.min(1, (now - start) / duration);
                const eased = 1 - Math.pow(1 - t, 4);
                const value = (end * eased).toFixed(decimals).replace(".", decimalSeparator);
                element.textContent = t < 1 ? value + match[2] : original;
                if (t < 1) requestAnimationFrame(tick);
                else element.removeAttribute("aria-label");
            };
            requestAnimationFrame(tick);
        };

        targets.forEach((element) => {
            if (NUMERIC.test(element.textContent.trim())) observer.observe(element);
        });
    };

    const initAttendanceStepper = () => {
        const tablist = document.querySelector(".attendance-stepper");
        if (!tablist) return;

        const tabs = [...tablist.querySelectorAll('[role="tab"]')];
        const activate = (tab, focus = false) => {
            tabs.forEach((item) => {
                const selected = item === tab;
                item.setAttribute("aria-selected", String(selected));
                item.tabIndex = selected ? 0 : -1;
                const panel = document.getElementById(item.getAttribute("aria-controls"));
                if (panel) panel.hidden = !selected;
            });
            if (focus) tab.focus();
        };

        tablist.addEventListener("click", (event) => {
            const tab = event.target.closest('[role="tab"]');
            if (tab && tabs.includes(tab)) activate(tab);
        });

        tablist.addEventListener("keydown", (event) => {
            const currentIndex = tabs.indexOf(document.activeElement);
            if (currentIndex < 0) return;

            let nextIndex;
            if (event.key === "ArrowRight" || event.key === "ArrowDown") {
                nextIndex = (currentIndex + 1) % tabs.length;
            } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
                nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
            } else if (event.key === "Home") {
                nextIndex = 0;
            } else if (event.key === "End") {
                nextIndex = tabs.length - 1;
            } else {
                return;
            }

            event.preventDefault();
            activate(tabs[nextIndex], true);
        });
    };

    onReady(() => {
        initReveal();
        initScroll();
        initRipple();
        initGlow();
        initTilt();
        initCountUp();
        initAttendanceStepper();
    });
})();
