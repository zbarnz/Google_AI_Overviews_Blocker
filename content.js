// AI Overview text patterns for different languages
const AI_OVERVIEW_PATTERNS = [
  /übersicht mit ki/i, // de
  /ai overview/i, // en
  /prezentare generală generată de ai/i, // ro
  /AI による概要/, // ja
  /Обзор от ИИ/, // ru
  /AI 摘要/, // zh-TW
  /AI-overzicht/i, // nl
  /AI-oversigt/i, // da
  /Vista creada con IA/i, // es
  /Přehled od AI/i, // cz
  /Aperçu IA/i, // fr
];

// CSS selectors for AI overview containers
const AI_OVERVIEW_SELECTORS = {
  SEARCH_RESULT_SELECTOR: "div#rso > div",
  ABOVE_SEARCH_RESULTS_SELECTOR: "div#rcnt > div",
};

// Main DOM selectors
const DOM_SELECTORS = {
  MAIN_BODY: "div#rcnt",
  MAIN_BODY_MOBILE: "div#center_col",
  HEADER_TABS: "div#hdtb-sc > div",
  MAIN_ELEMENT: '[role="main"]',
  TABS_LIST: '[role="list"]',
  // AI Mode's sidebar on the left (new thread, thread history; a descriptive class, not a
  // generated one). It also holds a Search settings gear, but that's still reachable at
  // google.com/preferences, and a rail kept just for the gear would be mostly empty
  AI_MODE_SIDEBAR: ".aim-lhs-panel-container",
  // Result title links, and the spelling correction links: "Did you mean" and
  // "These are results for" link with spell=1, "Search instead for" with nfpr=1
  NON_AI_CONTENT: 'a[href] h3, a[href*="spell=1"], a[href*="nfpr=1"]',
  // People Also Ask section (data-initq holds the search) and its questions
  PEOPLE_ALSO_ASK: "[data-initq], div.related-question-pair",
  // Every Things to Know section has a title, but only non-AI sections have content
  THINGS_TO_KNOW_TITLE: '[data-attrid^="lab/title/"], [data-attrid^="lab/cluster/title/"]',
  THINGS_TO_KNOW_CONTENT: '[data-attrid^="lab/content/"], [data-attrid^="lab/cluster/content/"]',
};

// CSS values
const CSS_VALUES = {
  HIDDEN: "none",
  HEADER_PADDING: "12px",
  MAIN_MARGIN: "24px",
};

// Marks AI blocks hidden by this extension so they can be shown again
const HIDDEN_ATTR = "data-aiob-hidden";
// Marks result wrappers hidden because everything in them is hidden (see syncResultWrapper)
const EMPTY_WRAPPER_ATTR = "data-aiob-empty";

// Tab patterns
const TAB_PATTERNS = {
  AI_MODE: /^AI Mode$/i,
};

// AI Mode is the udm=50 search vertical in every language, so its tab is found
// by link target rather than by label or position
const AI_MODE_SELECTORS = {
  LINK: 'a[href*="udm="]',
  TAB: '[role="listitem"]',
};
const AI_MODE_UDM = "50";

// AI controls in the search box: the AI Mode button, and the "+" button (add files,
// tools, select a model), which is the only control there that opens a menu
const SEARCH_BOX_SELECTORS = {
  FORM: 'form[role="search"]',
  AI_MODE_BUTTON: "button",
  MENU_BUTTON: '[role="button"][aria-expanded][aria-controls]',
  SEARCH_FIELD: '[role="combobox"], textarea[name="q"], input[name="q"]',
  CONTROL: 'a[href], button, [role="button"]',
};

// Google rewrites the search box controls' inline styles as the user types, which would
// undo an inline display: none, so these are marked and hidden by a stylesheet rule instead
const HIDDEN_CONTROL_ATTR = "data-aiob-hidden-control";
// The "+" button's slot at the start of the search box; Google drops the box's usual 20px
// inner padding when it's there, so the slot is emptied and kept as that padding instead
const PLUS_SLOT_ATTR = "data-aiob-plus-slot";
const hiddenControlStyle = document.createElement("style");
hiddenControlStyle.textContent = `
  [${HIDDEN_CONTROL_ATTR}], [${PLUS_SLOT_ATTR}] > * { display: none !important; }
  [${PLUS_SLOT_ATTR}] { display: block !important; flex: none !important; width: 20px !important; }
  ${DOM_SELECTORS.AI_MODE_SIDEBAR} { display: none !important; }
`;
(document.head || document.documentElement).appendChild(hiddenControlStyle);

// Results column, never hide this or anything containing it
const RESULTS_AREA_SELECTOR = "#center_col, #search, #rso";

const hidesResults = (el) =>
  el.matches(RESULTS_AREA_SELECTOR) || !!el.querySelector(RESULTS_AREA_SELECTOR);

// For each matching heading, check both possible div containers
function getAiContainerParent(startEl) {
  let el = startEl;

  while (el && el.parentElement) {
    const parent = el.parentElement;

    if (parent.id === "rso") {
      //search results container
      return el;
    }

    if (parent.id === "rcnt") {
      //traditional banner container
      return el;
    }

    // Google sometimes wraps the AI overview together with non-AI content (the results
    // area, whose titles may not have loaded yet, or the "Did you mean" spelling
    // correction), so stop below any parent that also holds some
    const nonAiContent = `${RESULTS_AREA_SELECTOR}, ${DOM_SELECTORS.NON_AI_CONTENT}`;
    const holdsNonAiContent = [...parent.children].some(
      (child) =>
        child !== el &&
        (child.matches(nonAiContent) || child.querySelector(nonAiContent)),
    );
    if (holdsNonAiContent) return el;

    el = parent;
  }

  return startEl;
}

function getResultBlock(startEl) {
  let el = startEl;

  while (el && el.parentElement) {
    const parent = el.parentElement;

    if (parent.parentElement?.id === "rso") {
      return el;
    }

    el = parent;
  }
}

const getAiOverview = (mainBody) => {
  if (!mainBody) return null;

  const inner =
    mainBody.querySelector('[data-async-type="folsrch"]') ||
    mainBody.querySelector('[id^="folsrch"]');

  if (inner) {
    const block = getAiContainerParent(inner);
    if (block) {
      return block;
    }
  }

  // Specific AI overview language based fallback
  // const aiTexts = [
  //   ...mainBody.querySelectorAll("h1, h2, [role='heading']"),
  // ].filter((e) =>
  //   AI_OVERVIEW_PATTERNS.some((pattern) => pattern.test(e.innerText)),
  // );

  // for (const aiText of aiTexts) {
  //   const block = getAiContainerParent(aiText);
  //   if (block) {
  //     return block;
  //   }
  // }

  return null;
};

// On some searches the AI Overview title sits in its own box above the results, apart from its body
const getAiOverviewTitleBlocks = (mainBody) => {
  if (!mainBody) return [];

  return [...mainBody.querySelectorAll('[role="heading"]')]
    .filter((heading) =>
      AI_OVERVIEW_PATTERNS.some((pattern) => pattern.test(heading.textContent.trim())),
    )
    .map(getAiContainerParent)
    // Only boxes above the results, never #rso or anything containing it
    .filter((block) => block.parentElement?.id === "rcnt" && !hidesResults(block));
};

// Some panels carry an "AI Overview" label above non-AI content (e.g. the whole-page panel
// for places), so no box can be hidden without the content; hide just the label, along
// with its icon (anything around it with no text of its own). Only headings that are
// exactly the label, never ones that merely mention it
const getStrayAiOverviewLabels = (mainBody) => {
  if (!mainBody) return [];

  return [...mainBody.querySelectorAll('[role="heading"]')]
    .filter((heading) => {
      if (heading.closest(`[${HIDDEN_ATTR}]`)) return false;
      const label = heading.textContent.trim();
      return AI_OVERVIEW_PATTERNS.some(
        (pattern) => pattern.test(label) && label.replace(pattern, "").trim() === "",
      );
    })
    .map((heading) => {
      const label = heading.textContent.trim();
      let el = heading;
      while (
        el.parentElement &&
        el.parentElement !== mainBody &&
        el.parentElement.textContent.trim() === label
      ) {
        el = el.parentElement;
      }
      return el;
    });
};

// Save the original inline display so it can be restored (some wrappers use display: contents)
const hideAiBlock = (el) => {
  if (!el.hasAttribute(HIDDEN_ATTR)) el.setAttribute(HIDDEN_ATTR, el.style.display);
  el.style.display = CSS_VALUES.HIDDEN;
};

// A result block's wrapper (the #rso child) keeps its margin when everything in it
// is hidden, which pushes the results down; hide it while it holds nothing visible
// and show it again once it does
const syncResultWrapper = (block) => {
  const wrapper = block.parentElement;
  if (wrapper?.parentElement?.id !== "rso") return;

  const isEmpty = [...wrapper.children].every(
    (child) => getComputedStyle(child).display === CSS_VALUES.HIDDEN,
  );
  if (isEmpty && !wrapper.hasAttribute(EMPTY_WRAPPER_ATTR)) {
    wrapper.setAttribute(EMPTY_WRAPPER_ATTR, wrapper.style.display);
    wrapper.style.display = CSS_VALUES.HIDDEN;
  } else if (!isEmpty && wrapper.hasAttribute(EMPTY_WRAPPER_ATTR)) {
    wrapper.style.display = wrapper.getAttribute(EMPTY_WRAPPER_ATTR);
    wrapper.removeAttribute(EMPTY_WRAPPER_ATTR);
  }
};

// The page loads in pieces, so a block hidden before the results arrived
// may turn out to wrap them; show it again and let this pass pick a smaller block
const restoreBlocksWithResults = () => {
  document.querySelectorAll(`[${HIDDEN_ATTR}]`).forEach((el) => {
    if (hidesResults(el) || el.querySelector("a[href] h3")) {
      el.style.display = el.getAttribute(HIDDEN_ATTR);
      el.removeAttribute(HIDDEN_ATTR);
    }
  });
};

const getThingsToKnow = () => {
  const thingsToKnow = document.querySelectorAll(DOM_SELECTORS.THINGS_TO_KNOW_TITLE);
  for (const el of thingsToKnow) {
    const block = getResultBlock(el);
    if (block) {
      return block;
    }
  }
};

// Each section is the child of the closest element holding every section title
const getThingsToKnowSections = (titles) => {
  let list = titles[0].parentElement;
  while (!titles.every((title) => list.contains(title))) {
    list = list.parentElement;
  }
  return titles.map((title) => [...list.children].find((child) => child.contains(title)));
};

// Hide the AI sections, or the whole block (header included) if every section is AI
const hideThingsToKnow = (block) => {
  const titles = [...block.querySelectorAll(DOM_SELECTORS.THINGS_TO_KNOW_TITLE)];
  const sections = titles.length > 1 ? getThingsToKnowSections(titles) : [block];
  const aiSections = sections.filter(
    (section) => !section.querySelector(DOM_SELECTORS.THINGS_TO_KNOW_CONTENT),
  );

  if (aiSections.length === sections.length) {
    block.style.display = CSS_VALUES.HIDDEN;
    return;
  }

  // Re-run on every mutation, so anything hidden before its content loaded is shown again
  block.style.display = "";
  sections.forEach((section) => {
    section.style.display = aiSections.includes(section) ? CSS_VALUES.HIDDEN : "";
  });
};

const isAiModeLink = (link) => {
  try {
    return new URL(link.href).searchParams.get("udm") === AI_MODE_UDM;
  } catch {
    return false;
  }
};

const getAiModeTabs = () => {
  const tabs = new Set();

  for (const link of document.querySelectorAll(AI_MODE_SELECTORS.LINK)) {
    if (isAiModeLink(link)) tabs.add(link.closest(AI_MODE_SELECTORS.TAB) || link);
  }

  // English label fallback in case the link target changes
  const tabsList = document.querySelector(DOM_SELECTORS.TABS_LIST)?.children;
  for (const tab of tabsList || []) {
    if (TAB_PATTERNS.AI_MODE.test(tab.innerText.trim())) tabs.add(tab);
  }

  return [...tabs];
};

const isAiModePage = () =>
  new URLSearchParams(window.location.search).get("udm") === AI_MODE_UDM;

// The AI Mode button in the search box has no link target, so match it by label. The
// AI Mode tab links carry the label in the page's language, with English as a fallback
const getSearchBoxAiModeButtons = (form) => {
  const aiModeLabels = new Set();
  for (const link of document.querySelectorAll(AI_MODE_SELECTORS.LINK)) {
    const label = link.textContent.trim();
    if (label && isAiModeLink(link)) aiModeLabels.add(label);
  }

  return [...form.querySelectorAll(SEARCH_BOX_SELECTORS.AI_MODE_BUTTON)].filter((button) => {
    const label = (button.getAttribute("aria-label") || button.textContent).trim();
    return aiModeLabels.has(label) || TAB_PATTERNS.AI_MODE.test(label);
  });
};

// The "+" button: only when exactly one control in the search box opens a menu and it
// sits before the search field, so other popup buttons are never mistaken for it
const getPlusButton = (form) => {
  const candidates = form.querySelectorAll(SEARCH_BOX_SELECTORS.MENU_BUTTON);
  const field = form.querySelector(SEARCH_BOX_SELECTORS.SEARCH_FIELD);
  if (candidates.length !== 1 || !field) return null;

  const [plusButton] = candidates;
  const isBeforeField = plusButton.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING;
  return isBeforeField ? plusButton : null;
};

// The "+" button's whole slot: the largest wrapper below the row holding the search field.
// Only if it holds nothing but the button and its menu; otherwise null
const getPlusSlot = (plusButton, form) => {
  let slot = plusButton;
  while (
    slot.parentElement &&
    slot.parentElement !== form &&
    !slot.parentElement.querySelector(SEARCH_BOX_SELECTORS.SEARCH_FIELD)
  ) {
    slot = slot.parentElement;
  }
  if (slot === plusButton || slot.parentElement === form) return null;

  const menu = document.getElementById(plusButton.getAttribute("aria-controls"));
  const holdsOtherControls = [...slot.querySelectorAll(SEARCH_BOX_SELECTORS.CONTROL)].some(
    (control) => !plusButton.contains(control) && !menu?.contains(control),
  );
  return holdsOtherControls ? null : slot;
};

// Re-checked on every pass: marks on anything that no longer qualifies are removed,
// so a change in Google's layout shows the controls again instead of hiding them for good
const hideSearchBoxAi = () => {
  const form = document.querySelector(SEARCH_BOX_SELECTORS.FORM);
  // Leave AI Mode's own search box alone when the user is in AI Mode
  if (!form || isAiModePage()) return;

  const plusButton = getPlusButton(form);
  const plusSlot = plusButton && getPlusSlot(plusButton, form);
  const hidden = new Set([...getSearchBoxAiModeButtons(form), plusButton].filter(Boolean));

  form.querySelectorAll(`[${HIDDEN_CONTROL_ATTR}]`).forEach((el) => {
    if (!hidden.has(el)) el.removeAttribute(HIDDEN_CONTROL_ATTR);
  });
  form.querySelectorAll(`[${PLUS_SLOT_ATTR}]`).forEach((el) => {
    if (el !== plusSlot) el.removeAttribute(PLUS_SLOT_ATTR);
  });

  hidden.forEach((el) => el.setAttribute(HIDDEN_CONTROL_ATTR, ""));
  plusSlot?.setAttribute(PLUS_SLOT_ATTR, "");
};

const observer = new MutationObserver(() => {
  // each time there's a mutation in the document see if there's an ai overview to hide
  const mainBody =
    document.querySelector(DOM_SELECTORS.MAIN_BODY) ||
    document.querySelector(DOM_SELECTORS.MAIN_BODY_MOBILE);

  restoreBlocksWithResults();

  const aiOverview = getAiOverview(mainBody);

  // Hide AI overview
  if (aiOverview && !hidesResults(aiOverview)) hideAiBlock(aiOverview);
  getAiOverviewTitleBlocks(mainBody).forEach(hideAiBlock);
  getStrayAiOverviewLabels(mainBody).forEach(hideAiBlock);

  // Restore padding after header tabs
  const headerTabs = document.querySelector(DOM_SELECTORS.HEADER_TABS);
  if (headerTabs) headerTabs.style.paddingBottom = CSS_VALUES.HEADER_PADDING;

  // For debugging
  // console.log([...mainBody?.querySelectorAll('h1, h2')].map(e => { return { text: e.innerText, obj: e }}));
  const mainElement = document.querySelector(DOM_SELECTORS.MAIN_ELEMENT);
  if (mainElement) {
    mainElement.style.marginTop = CSS_VALUES.MAIN_MARGIN;
  }

  // Hide "People also ask"; its answers are AI Overviews
  document.querySelectorAll(DOM_SELECTORS.PEOPLE_ALSO_ASK).forEach((el) => {
    const block = getResultBlock(el) || el;
    block.style.display = CSS_VALUES.HIDDEN;
    syncResultWrapper(block);
  });

  // Hide Things to Know
  const thingsToKnow = getThingsToKnow();
  if (thingsToKnow) {
    hideThingsToKnow(thingsToKnow);
    syncResultWrapper(thingsToKnow);
  }

  // Hide AI Mode tab
  getAiModeTabs().forEach((tab) => {
    tab.style.display = CSS_VALUES.HIDDEN;
  });

  // Hide the AI Mode and "+" buttons in the search box
  hideSearchBoxAi();
});

observer.observe(document, {
  childList: true,
  subtree: true,
});