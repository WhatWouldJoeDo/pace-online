(() => {
      const header = document.getElementById("site-header");
      const menuButton = document.querySelector(".menu-button");
      const mobileNav = document.getElementById("mobile-nav");
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

      const ticker = document.querySelector(".ticker");
      const tickerTrack = ticker.querySelector(".ticker-track");
      const tickerPause = ticker.querySelector(".ticker-pause");
      const tickerControls = ticker.querySelector(".ticker-controls");
      let tickerPaused = false;
      const tickerGroup = tickerTrack.querySelector(".ticker-group");
      // Keep one source list; the hidden copy makes the scrolling loop seamless.
      const tickerCopy = tickerGroup.cloneNode(true);
      tickerCopy.setAttribute("aria-hidden", "true");
      tickerTrack.appendChild(tickerCopy);

      // Keep a readable, constant speed regardless of list length or screen size.
      const updateTickerDuration = () => {
        if (!ticker.classList.contains("is-scrolling")) return;
        tickerTrack.style.setProperty("--ticker-duration", `${tickerGroup.getBoundingClientRect().width / 50}s`);
      };
      const updateTicker = () => {
        ticker.classList.toggle("is-scrolling", !reducedMotion.matches);
        ticker.classList.toggle("is-paused", tickerPaused);
        // Reduced motion and no-JS users get the complete, scrollable static list.
        tickerControls.hidden = reducedMotion.matches;
        updateTickerDuration();
      };
      tickerPause.addEventListener("click", () => {
        tickerPaused = !tickerPaused;
        const label = tickerPaused ? "Sportarten fortsetzen" : "Sportarten pausieren";
        tickerPause.setAttribute("aria-label", label);
        tickerPause.title = label;
        updateTicker();
      });
      reducedMotion.addEventListener("change", () => {
        if (tickerControls.contains(document.activeElement)) ticker.querySelector(".ticker-viewport").focus();
        updateTicker();
      });
      updateTicker();
      tickerTrack.classList.add("is-ready");
      document.fonts.ready.then(updateTickerDuration);
      window.addEventListener("resize", updateTickerDuration, { passive: true });

      const updateHeader = () => header.classList.toggle("is-scrolled", window.scrollY > 16);
      updateHeader();
      window.addEventListener("scroll", updateHeader, { passive: true });

      const menuBackground = [
        document.getElementById("main"), document.querySelector(".site-footer"),
        document.querySelector(".skip-link"), ...header.querySelectorAll("a, .desktop-nav")
      ];
      const setMenu = (open, restoreFocus = true) => {
        const focusWasInMenu = mobileNav.contains(document.activeElement) || document.activeElement === menuButton;
        menuButton.setAttribute("aria-expanded", String(open));
        menuButton.setAttribute("aria-label", open ? "MenÃ¼ schlieÃŸen" : "MenÃ¼ Ã¶ffnen");
        mobileNav.classList.toggle("is-open", open);
        mobileNav.hidden = !open;
        mobileNav.inert = !open;
        document.body.classList.toggle("menu-open", open);
        menuBackground.forEach((element) => { element.inert = open; });

        if (open) {
          mobileNav.querySelector("a").focus();
        } else if (focusWasInMenu) {
          (restoreFocus ? menuButton : header.querySelector(".brand")).focus();
        }
      };

      menuButton.addEventListener("click", () => setMenu(menuButton.getAttribute("aria-expanded") !== "true"));
      mobileNav.querySelectorAll("a").forEach((link) => link.addEventListener("click", (event) => {
        setMenu(false);
        if (link.hash && link.pathname === location.pathname) {
          const target = document.getElementById(link.hash.slice(1));
          if (target) {
            event.preventDefault();
            const heading = target.querySelector("h2") || target;
            heading.setAttribute("tabindex", "-1");
            heading.focus({ preventScroll: true });
            target.scrollIntoView({ behavior: reducedMotion.matches ? "instant" : "smooth" });
            history.pushState(null, "", link.hash);
          }
        }
      }));
      document.addEventListener("keydown", (event) => {
        if (menuButton.getAttribute("aria-expanded") !== "true") return;
        if (event.key === "Escape") {
          event.preventDefault();
          setMenu(false);
        }
        if (event.key === "Tab") {
          const lastLink = mobileNav.querySelector("a:last-child");
          if (event.shiftKey && document.activeElement === menuButton) {
            event.preventDefault();
            lastLink.focus();
          } else if (!event.shiftKey && document.activeElement === lastLink) {
            event.preventDefault();
            menuButton.focus();
          }
        }
      });
      window.addEventListener("resize", () => {
        if (window.innerWidth > 820) setMenu(false, false);
      }, { passive: true });

      document.documentElement.classList.add("js");
      const revealItems = document.querySelectorAll(".reveal:not(.is-visible)");
      if (reducedMotion.matches || !("IntersectionObserver" in window)) {
        revealItems.forEach((item) => item.classList.add("is-visible"));
      } else {
        const observer = new IntersectionObserver((entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          });
        }, { threshold: 0, rootMargin: "0px 0px -24px" });
        revealItems.forEach((item) => observer.observe(item));
      }

      const feed = document.getElementById("dash-feed");
      const cards = [...feed.querySelectorAll(".dash-card")];
      feed.classList.add("forward-feed");
      let advancing = false;
      const advance = async () => {
        const current = feed.firstElementChild;
        if (advancing || current.classList.contains("is-connecting")) return;
        advancing = true;
        if (current.contains(document.activeElement)) feed.focus({ preventScroll: true });
        if (!reducedMotion.matches) {
          const frames = [{ transform: "translateY(0)" }, { transform: "translateY(-100%)" }];
          const animations = cards.map(card => card.animate(frames, {
            duration: 360, easing: "cubic-bezier(.22,.7,.26,1)", fill: "forwards",
          }));
          await Promise.all(animations.map(animation => animation.finished));
          animations.forEach(animation => animation.cancel());
        }
        feed.append(current);
        current.inert = true;
        feed.firstElementChild.inert = false;
        advancing = false;
      };

      let touchStart = null;
      feed.addEventListener("touchstart", event => {
        const point = event.touches[0];
        touchStart = event.touches.length === 1 ? { x: point.clientX, y: point.clientY } : null;
      }, { passive: true });
      feed.addEventListener("touchcancel", () => { touchStart = null; });
      feed.addEventListener("touchend", event => {
        if (!touchStart) return;
        const point = event.changedTouches[0];
        const distance = touchStart.y - point.clientY;
        if (distance > 35 && distance > Math.abs(touchStart.x - point.clientX)) advance();
        touchStart = null;
      }, { passive: true });

      let wheelDistance = 0;
      let wheelUsed = false;
      let wheelReset;
      feed.addEventListener("wheel", event => {
        if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
        event.preventDefault();
        clearTimeout(wheelReset);
        wheelReset = setTimeout(() => { wheelUsed = false; wheelDistance = 0; }, 160);
        const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? feed.clientHeight : 1;
        wheelDistance = Math.max(0, wheelDistance + event.deltaY * unit);
        if (!wheelUsed && wheelDistance >= 24) {
          wheelUsed = true;
          advance();
        }
      }, { passive: false });
      feed.addEventListener("keydown", event => {
        if (event.key === " " && event.target !== feed) return;
        if (!["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(event.key)) return;
        event.preventDefault();
        if (!event.repeat && !event.shiftKey && ["ArrowDown", "PageDown", "End", " "].includes(event.key)) advance();
      });
      cards.forEach(card => {
        const button = card.querySelector(".dash-connect");
        card.inert = card !== feed.firstElementChild;
        button.hidden = false;
        button.addEventListener("click", event => {
          if (advancing || card.classList.contains("is-connecting")) return;
          const bounds = card.getBoundingClientRect();
          const badge = button.getBoundingClientRect();
          const x = event.detail ? event.clientX : badge.left + badge.width / 2;
          const y = event.detail ? event.clientY : badge.top + badge.height / 2;
          card.style.setProperty("--wave-x", (x - bounds.left) + "px");
          card.style.setProperty("--wave-y", (y - bounds.top) + "px");
          card.classList.add("is-connecting");
        });
        card.addEventListener("animationend", event => {
          if (event.animationName !== "dash-rim") return;
          card.classList.remove("is-connecting");
          if (card === feed.firstElementChild) advance();
        });
      });

      document.getElementById("year").textContent = new Date().getFullYear();
    })();
