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
        menuButton.setAttribute("aria-label", open ? "Menü schließen" : "Menü öffnen");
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

      const visual = document.getElementById("hero-visual");
      const profileCard = visual.querySelector(".profile-card");
      const photos = [...profileCard.querySelectorAll(".profile-photos > img")];
      const photoButtons = [...profileCard.querySelectorAll(".photo-progress button")];
      const previousPhoto = profileCard.querySelector(".photo-arrow-prev");
      const nextPhoto = profileCard.querySelector(".photo-arrow-next");
      const photoStatus = profileCard.querySelector(".photo-status");
      let photoIndex = 0;
      let photoGesture = null;

      const showPhoto = (index) => {
        photoIndex = Math.max(0, Math.min(photos.length - 1, index));
        profileCard.style.setProperty("--photo-index", photoIndex);
        photos.forEach((photo, index) => photo.setAttribute("aria-hidden", String(index !== photoIndex)));
        photoButtons.forEach((button, index) => button.setAttribute("aria-current", String(index === photoIndex)));
        // Keep focus on the arrow when reaching an end of the carousel.
        previousPhoto.setAttribute("aria-disabled", String(photoIndex === 0));
        nextPhoto.setAttribute("aria-disabled", String(photoIndex === photos.length - 1));
        photoStatus.textContent = `Foto ${photoIndex + 1} von ${photos.length}`;
      };

      photoButtons.forEach((button, index) => button.addEventListener("click", () => showPhoto(index)));
      previousPhoto.addEventListener("click", () => showPhoto(photoIndex - 1));
      nextPhoto.addEventListener("click", () => showPhoto(photoIndex + 1));
      profileCard.addEventListener("keydown", (event) => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        if (event.key === "Home") showPhoto(0);
        else if (event.key === "End") showPhoto(photos.length - 1);
        else showPhoto(photoIndex + (event.key === "ArrowRight" ? 1 : -1));
      });

      profileCard.addEventListener("pointerdown", (event) => {
        if (!event.isPrimary || event.button !== 0 || event.target.closest("button")) return;
        photoGesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
        profileCard.setPointerCapture(event.pointerId);
      });
      profileCard.addEventListener("pointermove", (event) => {
        if (!photoGesture || event.pointerId !== photoGesture.id) return;
        const dx = event.clientX - photoGesture.x;
        const dy = event.clientY - photoGesture.y;
        if (!profileCard.classList.contains("is-dragging") && Math.abs(dx) <= Math.max(8, Math.abs(dy))) return;
        profileCard.classList.add("is-dragging");
        const atEdge = (photoIndex === 0 && dx > 0) || (photoIndex === photos.length - 1 && dx < 0);
        const drag = Math.max(-profileCard.clientWidth, Math.min(profileCard.clientWidth, dx));
        profileCard.style.setProperty("--photo-drag", `${atEdge ? drag * 0.2 : drag}px`);
      });
      const finishPhotoGesture = (event) => {
        if (!photoGesture || event.pointerId !== photoGesture.id) return;
        const dx = event.clientX - photoGesture.x;
        const dy = event.clientY - photoGesture.y;
        const threshold = Math.min(60, profileCard.clientWidth * 0.15);
        if (event.type === "pointerup" && Math.abs(dx) > threshold && Math.abs(dx) > Math.abs(dy)) {
          showPhoto(photoIndex + (dx < 0 ? 1 : -1));
        }
        photoGesture = null;
        profileCard.classList.remove("is-dragging");
        profileCard.style.removeProperty("--photo-drag");
        if (profileCard.hasPointerCapture(event.pointerId)) profileCard.releasePointerCapture(event.pointerId);
      };
      ["pointerup", "pointercancel", "lostpointercapture"].forEach((type) => profileCard.addEventListener(type, finishPhotoGesture));
      profileCard.classList.add("is-interactive");
      profileCard.querySelectorAll(".photo-progress, .photo-arrow").forEach((control) => { control.hidden = false; });

      document.getElementById("year").textContent = new Date().getFullYear();
    })();
