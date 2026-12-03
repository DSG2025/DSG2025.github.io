const siteData = window.OG_SAIGON_SITE_DATA || {};

function formatRating(value) {
  const rating = Number(value);
  return Number.isFinite(rating) ? rating.toFixed(1) : String(value ?? "");
}

function formatReviewCount(value) {
  const count = Number(value);
  if (!Number.isFinite(count)) return String(value ?? "");

  return `${count.toLocaleString("en-US")} ${count === 1 ? "review" : "reviews"}`;
}

function applyPlatformLinks() {
  document.querySelectorAll("[data-platform-link]").forEach((link) => {
    const platformKey = link.dataset.platformLink;
    const platform = siteData.reviews?.[platformKey];

    if (platform?.url) {
      link.href = platform.url;
    }
  });
}

function applyReviewData() {
  document.querySelectorAll("[data-review-platform]").forEach((container) => {
    const platformKey = container.dataset.reviewPlatform;
    const platform = siteData.reviews?.[platformKey];

    if (!platform) return;

    const ratingText = formatRating(platform.rating);
    const reviewCountText = formatReviewCount(platform.count);

    container.querySelectorAll("[data-review-rating]").forEach((element) => {
      element.textContent = ratingText;
    });

    container.querySelectorAll("[data-review-count]").forEach((element) => {
      element.textContent = reviewCountText;
    });

    if (container.matches("a")) {
      if (platform.url) {
        container.href = platform.url;
      }

      const ariaAction =
        container.dataset.reviewAriaAction || "View OG Saigon on";
      container.setAttribute(
        "aria-label",
        `${ariaAction} ${platform.name}, ${ratingText} from ${reviewCountText}, opens in a new tab`,
      );
    }
  });

  const secondarySummary = document.querySelector(
    "[data-secondary-review-summary]",
  );

  if (secondarySummary) {
    const getYourGuide = siteData.reviews?.getyourguide;
    const airbnb = siteData.reviews?.airbnb;

    if (getYourGuide && airbnb) {
      secondarySummary.textContent =
        `Also ${formatRating(getYourGuide.rating)} on GetYourGuide · ` +
        `${formatRating(airbnb.rating)} on Airbnb`;
    }
  }

  const reviewSection = document.querySelector(".review-strip");
  if (reviewSection && siteData.reviewsLastChecked) {
    reviewSection.dataset.reviewsLastChecked = siteData.reviewsLastChecked;
  }
}

function applyContactData() {
  const whatsappNumber = siteData.contact?.whatsappNumber;

  if (whatsappNumber) {
    document.querySelectorAll("[data-whatsapp-link]").forEach((link) => {
      let message = "";

      try {
        const currentUrl = new URL(link.href, window.location.href);
        message = currentUrl.searchParams.get("text") || "";
      } catch {
        // Keep the existing fallback link if it cannot be parsed.
      }

      link.href = `https://wa.me/${whatsappNumber}${
        message ? `?text=${encodeURIComponent(message)}` : ""
      }`;
    });
  }

  const phoneHref = siteData.contact?.phoneHref;
  const phoneDisplay = siteData.contact?.phoneDisplay;

  document.querySelectorAll("[data-phone-link]").forEach((link) => {
    if (phoneHref) {
      link.href = `tel:${phoneHref}`;
    }

    if (phoneDisplay && /^[+\d\s().-]+$/.test(link.textContent.trim())) {
      link.textContent = phoneDisplay;
    }
  });
}

function applySiteData() {
  applyPlatformLinks();
  applyReviewData();
  applyContactData();
}

applySiteData();

// Discourage casual saving of OG Saigon editorial photographs.
// This is a UI deterrent, not DRM: public images remain retrievable via browser tools.
const editorialPhotoSelector =
  'main img[src*="/assets/images/"]:not([src*="/review-platforms/"])';

document.querySelectorAll(editorialPhotoSelector).forEach((image) => {
  image.draggable = false;
});

function isEditorialPhoto(target) {
  return target?.matches?.(editorialPhotoSelector) === true;
}

document.addEventListener("contextmenu", (event) => {
  if (isEditorialPhoto(event.target)) event.preventDefault();
});

document.addEventListener("dragstart", (event) => {
  if (isEditorialPhoto(event.target)) event.preventDefault();
});

const siteHeader = document.querySelector(".site-header");
const menuButton = siteHeader?.querySelector("[data-menu-btn]");
const mobileMenu = siteHeader?.querySelector("[data-mobile-menu]");
const navGroups = siteHeader?.querySelectorAll("[data-nav-group]") ?? [];

function setNavGroupOpen(group, open, restoreFocus = false) {
  const toggle = group.querySelector("[data-nav-toggle]");
  const panel = group.querySelector("[data-nav-panel]");
  if (!toggle || !panel) return;

  panel.hidden = !open;
  toggle.setAttribute("aria-expanded", String(open));
  if (!open && restoreFocus) toggle.focus();
}

function closeNavGroups(except = null) {
  navGroups.forEach((group) => {
    if (group !== except) setNavGroupOpen(group, false);
  });
}

function setMobileMenu(open) {
  if (!menuButton || !mobileMenu) return;
  if (!open) closeNavGroups();

  mobileMenu.classList.toggle("open", open);
  document.body.classList.toggle("menu-open", open);
  menuButton.setAttribute("aria-expanded", String(open));
  menuButton.setAttribute("aria-label", open ? "Close navigation menu" : "Open navigation menu");
  menuButton.textContent = open ? "Close" : "Menu";
}

if (siteHeader) {
  navGroups.forEach((group) => {
    const toggle = group.querySelector("[data-nav-toggle]");
    toggle?.addEventListener("click", () => {
      const next = toggle.getAttribute("aria-expanded") !== "true";
      closeNavGroups(group);
      setNavGroupOpen(group, next);
    });
  });

  menuButton?.addEventListener("click", () => setMobileMenu(!mobileMenu?.classList.contains("open")));

  siteHeader.addEventListener("click", (event) => {
    if (event.target.closest("a")) {
      if (mobileMenu?.classList.contains("open")) setMobileMenu(false);
      else closeNavGroups();
    }
  });

  document.addEventListener("click", (event) => {
    if (!siteHeader.contains(event.target)) {
      if (mobileMenu?.classList.contains("open")) setMobileMenu(false);
      else closeNavGroups();
    } else if (!event.target.closest("[data-nav-group]")) {
      closeNavGroups();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    const openGroup = Array.from(navGroups).find(
      (group) => group.querySelector("[data-nav-toggle]")?.getAttribute("aria-expanded") === "true",
    );
    if (openGroup) {
      setNavGroupOpen(openGroup, false, openGroup.contains(document.activeElement));
      event.preventDefault();
    } else if (mobileMenu?.classList.contains("open")) {
      setMobileMenu(false);
      menuButton?.focus();
      event.preventDefault();
    }
  });

  window.matchMedia("(max-width: 920px)").addEventListener("change", () => setMobileMenu(false));

  const currentNavPath = window.location.pathname.replace(/\/$/, "") || "/";
  siteHeader.querySelectorAll(".navlinks a:not(.site-nav-cta), .mobile-menu a:not(.site-nav-cta)").forEach((link) => {
    const url = new URL(link.href, window.location.href);
    const linkPath = url.pathname.replace(/\/$/, "") || "/";
    if (url.origin !== window.location.origin || linkPath === "/") return;
    if (currentNavPath === linkPath) {
      link.setAttribute("aria-current", "page");
      link.closest("[data-nav-group]")?.querySelector("[data-nav-toggle]")?.classList.add("is-section-current");
    }
  });
}

document.querySelectorAll("[data-year]").forEach((element) => {
  element.textContent = new Date().getFullYear();
});

const customForm = document.querySelector("#customTripForm");

if (customForm) {
  customForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const formData = new FormData(customForm);
    const interests = [
      ...customForm.querySelectorAll('input[name="interest"]:checked'),
    ].map((checkbox) => checkbox.value);

    const message = `Hi OG Saigon, I'd like help planning a custom experience.

Travel date: ${formData.get("date") || "Not decided"}
Travelers: ${formData.get("guests") || "Not sure"}
Duration: ${formData.get("duration") || "Not sure"}
Pickup area: ${formData.get("pickup") || "Not decided"}
Interests: ${interests.length ? interests.join(", ") : "Open to suggestions"}
Must include / avoid: ${formData.get("notes") || "None"}

Could you suggest an itinerary and price?`;

    const whatsappNumber =
      siteData.contact?.whatsappNumber || "84938033395";
    const whatsappUrl =
      `https://wa.me/${whatsappNumber}?text=` + encodeURIComponent(message);
    const submitButton = customForm.querySelector('button[type="submit"]');
    const formStatus = customForm.querySelector("[data-form-status]");

    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = "Opening WhatsApp…";
    }

    if (formStatus) {
      formStatus.textContent =
        "Your message is ready. WhatsApp will open in a new tab; nothing is booked until we confirm with you.";
    }

    const whatsappWindow = window.open(whatsappUrl, "_blank", "noopener");

    if (!whatsappWindow && formStatus) {
      formStatus.textContent =
        "Your browser blocked the new tab. Please allow pop-ups for this site, then try again.";
    }

    window.setTimeout(() => {
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent =
          submitButton.dataset.submitLabel || "Send My Request on WhatsApp";
      }
    }, 1200);
  });
}
