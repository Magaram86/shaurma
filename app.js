"use strict";

const byId = id => document.getElementById(id);
const formatMoney = new Intl.NumberFormat("ru-RU", {
  style: "currency",
  currency: "RUB",
  maximumFractionDigits: 0
}).format;

const dishesById = new Map();
for (const category of menuCategories) {
  for (const group of [category, ...(category.groups ?? [])]) {
    for (const dish of group.dishes) {
      dishesById.set(dish.id, { ...dish, hasOptions: category.id === "shawarma" });
    }
  }
}
const builderDish = { ...shawarmaBuilder, hasOptions: true };
dishesById.set(builderDish.id, builderDish);

const optionsById = new Map(shawarmaOptions.map(option => [option.id, option]));
const sizesById = new Map(shawarmaSizes.map(size => [size.id, size]));
const recipeChoicesById = new Map(builderDish.recipeGroups
  .flatMap(group => group.choices.map(choice => [choice.id, choice])));
const storageKey = "lavash-i-zhar-cart";
const cartDialog = byId("cart-dialog");
const dishDialog = byId("dish-dialog");
const dishForm = byId("dish-form");
const cartLines = byId("cart-lines");
const cartNotice = byId("cart-notice");
const checkoutForm = byId("checkout-form");
const checkoutFeedback = byId("checkout-feedback");
const orderSubmitButton = byId("order-submit-button");
const cart = readCart();
let activeDish;
let noticeTimer;

function createElement(tag, className = "", content = "") {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = content;
  return element;
}

function createButton(id, className, content, label) {
  const button = createElement("button", className, content);
  button.id = id;
  button.type = "button";
  button.setAttribute("aria-label", label);
  return button;
}

function getPortion(dish, sizeId) {
  return sizeId === "large" ? dish.large : dish;
}

function getUnitPrice(line) {
  const dish = dishesById.get(line.dishId);
  const portion = getPortion(dish, line.sizeId);
  const options = line.optionIds.reduce((price, id) => price + optionsById.get(id).price, 0);
  const filling = line.recipeIds.reduce((price, id) => price + recipeChoicesById.get(id).price, 0);
  return portion.price + options + filling;
}

function getLinePrice(line) {
  return getUnitPrice(line) * line.quantity;
}

function getCartTotal(lines) {
  return lines.reduce((total, line) => total + getLinePrice(line), 0);
}

function getLineKey(line) {
  return [
    line.dishId,
    ...(line.sizeId === "large" ? ["large"] : []),
    "options",
    ...line.optionIds,
    ...(line.recipeIds.length ? ["recipe", ...line.recipeIds] : [])
  ].join("-");
}

function getAvailableOptions(dish, recipeIds) {
  if (!dish.hasOptions) return [];
  if (!dish.recipeGroups) return shawarmaOptions;

  return shawarmaOptions.filter(option => option.id !== "no-onion" &&
    (option.id !== "double-meat" || !recipeIds.includes("falafel")));
}

function readCartLine(line) {
  const dish = dishesById.get(line?.dishId);
  if (!dish || !Array.isArray(line.optionIds)) return null;
  if (!Number.isSafeInteger(line.quantity) || line.quantity < 1) return null;

  const sizeId = line.sizeId ?? (dish.large ? "standard" : null);
  if (dish.large ? !sizesById.has(sizeId) : sizeId !== null) return null;

  const savedRecipe = line.recipeIds ?? [];
  if (!Array.isArray(savedRecipe)) return null;

  const recipeIds = [];
  for (const group of dish.recipeGroups ?? []) {
    const choices = group.choices.filter(choice => savedRecipe.includes(choice.id));
    if (!group.multiple && choices.length !== 1) return null;
    recipeIds.push(...choices.map(choice => choice.id));
  }
  if (recipeIds.length !== savedRecipe.length) return null;

  const optionIds = getAvailableOptions(dish, recipeIds)
    .filter(option => line.optionIds.includes(option.id))
    .map(option => option.id);

  if (optionIds.length !== line.optionIds.length) return null;

  return { dishId: dish.id, sizeId, optionIds, recipeIds, quantity: line.quantity };
}

function readCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    if (!Array.isArray(saved)) return [];

    const lines = [];
    const keys = new Set();

    for (const storedLine of saved) {
      const line = readCartLine(storedLine);
      if (!line) return [];

      const key = getLineKey(line);
      if (keys.has(key)) return [];

      keys.add(key);
      lines.push(line);
    }

    return Number.isSafeInteger(getCartTotal(lines)) ? lines : [];
  } catch {
    return [];
  }
}

function persistCart() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(cart));
  } catch {
    // The cart stays available on the current page if storage is blocked.
  }
}

function renderMenu() {
  const menuContainer = byId("menu-categories");
  const menuNav = byId("menu-nav");

  for (const category of menuCategories) {
    const section = createElement("section", "menu-category");
    section.id = `category-${category.id}`;

    const link = createElement("a", "", category.name);
    link.id = `menu-link-${category.id}`;
    link.href = `#${section.id}`;
    menuNav.append(link);

    const heading = createElement("h3", "menu-category-title", category.name);
    const categoryHead = createElement("div", "menu-category-head");
    categoryHead.append(heading);
    section.append(categoryHead, createDishGrid(category.dishes));

    if (category.id === "shawarma") {
      const builderLink = createElement("a", "builder-jump", "Собрать свою ↓");
      builderLink.id = "builder-jump-link";
      builderLink.href = "#shawarma-builder";
      categoryHead.append(builderLink);
      section.append(createBuilderBanner());
    }

    for (const group of category.groups ?? []) {
      const subsection = createElement("section", "menu-group");
      subsection.id = `menu-group-${group.id}`;
      const groupTitle = createElement("h4", "menu-group-title", group.name);
      subsection.append(groupTitle, createDishGrid(group.dishes, "h5"));
      section.append(subsection);
    }
    menuContainer.append(section);
  }

  if ("IntersectionObserver" in window) {
    const photoObserver = new IntersectionObserver((entries, observer) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;

        entry.target.classList.add("is-revealed");
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.18 });

    for (const dishCard of menuContainer.querySelectorAll(".dish-card")) {
      photoObserver.observe(dishCard);
    }
  }
}

function createDishGrid(dishes, headingTag = "h4") {
  const grid = createElement("div", "dish-grid");
  for (const dish of dishes) grid.append(createDishCard(dishesById.get(dish.id), headingTag));
  return grid;
}

function createDishPhoto(dish, width = 900, height = 675) {
  const media = createElement("div", "dish-media");
  const image = createElement("img", "dish-image");
  image.src = dish.image;
  image.alt = "";
  image.width = width;
  image.height = height;
  image.loading = "lazy";
  media.append(image);
  return media;
}

function createBuilderBanner() {
  const section = createElement("section", "builder-banner");
  section.id = "shawarma-builder";
  section.setAttribute("aria-labelledby", "builder-title");

  const title = createElement("h4", "", "Собери свою шаурму");
  title.id = "builder-title";
  const description = createElement("p", "", builderDish.description);
  const copy = createElement("div", "builder-copy");
  const actions = createElement("div", "builder-actions");
  const price = createElement("strong", "", `от ${formatMoney(builderDish.price)}`);
  const button = createButton("builder-open-button", "button button-primary", "Собрать шаурму", "Собрать свою шаурму");
  button.setAttribute("aria-haspopup", "dialog");
  button.addEventListener("click", () => openDish(builderDish));

  actions.append(button, price);
  copy.append(title, description, actions);
  section.append(copy, createDishPhoto(builderDish, 1080, 720));
  return section;
}

function createDishCard(dish, headingTag) {
  const card = createElement("article", "dish-card");
  card.id = `dish-${dish.id}`;
  if (dish.photoMotion) card.dataset.photoMotion = dish.photoMotion;

  const media = createDishPhoto(dish);
  const copy = createElement("div", "dish-copy");
  const title = createElement(headingTag, "dish-title", dish.name);
  const sizeText = dish.large ? `${dish.portion} / ${dish.large.portion}` : dish.portion;
  const portion = createElement("p", "dish-portion", sizeText);
  const description = createElement("p", "dish-description", dish.description);
  const actions = createElement("div", "dish-actions");
  const price = createElement("strong", "dish-price", `${dish.large ? "от " : ""}${formatMoney(dish.price)}`);
  const label = dish.hasOptions ? `Выбрать размер и добавки: ${dish.name}` : `Добавить в корзину: ${dish.name}`;
  const button = createButton(`dish-add-${dish.id}`, "icon-button dish-add", "+", label);

  if (dish.hasOptions) button.setAttribute("aria-haspopup", "dialog");
  button.addEventListener("click", () => {
    if (dish.hasOptions) {
      openDish(dish);
      return;
    }

    addToCart({ dishId: dish.id, sizeId: null, optionIds: [], recipeIds: [] });
  });

  actions.append(price, button);
  copy.append(title, portion, description, actions);
  card.append(media, copy);
  return card;
}

function bindPhotoHover() {
  const hoverMotion = matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");

  for (const media of document.querySelectorAll(".hero-media, .dish-media")) {
    media.addEventListener("pointermove", event => {
      if (!hoverMotion.matches || event.pointerType === "touch") return;

      const { left, top, width, height } = media.getBoundingClientRect();
      const offsetX = ((event.clientX - left) / width - 0.5) * 10;
      const offsetY = ((event.clientY - top) / height - 0.5) * 10;
      media.style.setProperty("--photo-x", `${offsetX}px`);
      media.style.setProperty("--photo-y", `${offsetY}px`);
    });

    media.addEventListener("pointerleave", () => {
      media.style.removeProperty("--photo-x");
      media.style.removeProperty("--photo-y");
    });
  }
}

function renderOptions() {
  for (const option of shawarmaOptions) {
    const label = createElement("label", "dish-option");
    const checkbox = createDishInput("option", option, "checkbox");
    const name = createElement("span", "", option.name);
    const price = createElement("span", "option-price",
      option.price === 0 ? formatMoney(0) : `+ ${formatMoney(option.price)}`);

    label.append(checkbox, name, price);
    byId("dish-options").append(label);
  }
}

function createDishInput(name, choice, type) {
  const input = document.createElement("input");
  input.type = type;
  input.name = name;
  input.id = `${name}-${choice.id}`;
  input.value = choice.id;
  input.defaultChecked = Boolean(choice.selected);
  return input;
}

function renderSizes(dish) {
  const container = byId("dish-size-choices");
  container.replaceChildren();

  for (const size of shawarmaSizes) {
    const portion = getPortion(dish, size.id);
    const label = createElement("label", "dish-size");
    const radio = createDishInput("dish-size", { ...size, selected: size.id === "standard" }, "radio");
    const detail = createElement("span", "dish-size-detail");
    const title = createElement("strong", "", size.name);
    const amount = createElement("small", "", portion.portion);
    const price = createElement("span", "dish-size-price", formatMoney(portion.price));
    detail.append(title, amount, price);
    label.append(radio, detail);
    container.append(label);
  }
}

function renderBuilderFields() {
  const container = byId("dish-builder-fields");

  for (const group of builderDish.recipeGroups) {
    const fieldset = createElement("fieldset", "builder-fieldset");
    const legend = createElement("legend", "", group.name);
    const choices = createElement("div", "builder-choices");

    for (const choice of group.choices) {
      const label = createElement("label", "builder-choice");
      const input = createDishInput(`recipe-${group.id}`, choice, group.multiple ? "checkbox" : "radio");
      const detail = createElement("span", "", choice.name);
      if (choice.price > 0) {
        detail.append(createElement("small", "", `+ ${formatMoney(choice.price)}`));
      }
      label.append(input, detail);
      choices.append(label);
    }

    fieldset.append(legend, choices);
    container.append(fieldset);
  }
}

function selectedDish() {
  const fields = new FormData(dishForm);
  return {
    dishId: activeDish.id,
    sizeId: fields.get("dish-size"),
    optionIds: fields.getAll("option"),
    recipeIds: (activeDish.recipeGroups ?? []).flatMap(group => fields.getAll(`recipe-${group.id}`))
  };
}

function updateDishPrice() {
  const selection = selectedDish();
  const available = new Set(getAvailableOptions(activeDish, selection.recipeIds).map(option => option.id));

  for (const option of shawarmaOptions) {
    const input = byId(`option-${option.id}`);
    input.disabled = !available.has(option.id);
    input.closest("label").hidden = input.disabled;
    if (input.disabled) input.checked = false;
  }

  selection.optionIds = selection.optionIds.filter(id => available.has(id));
  byId("dish-total").textContent = formatMoney(getUnitPrice(selection));
}

function openDish(dish) {
  activeDish = dish;
  renderSizes(dish);
  dishForm.reset();
  const isBuilder = Boolean(dish.recipeGroups);
  const builderFields = byId("dish-builder-fields");
  builderFields.disabled = !isBuilder;
  builderFields.hidden = !isBuilder;
  byId("dish-dialog-title").textContent = dish.name;
  const description = byId("dish-dialog-description");
  description.textContent = dish.description;
  description.hidden = isBuilder;
  updateDishPrice();
  dishDialog.showModal();
  dishDialog.querySelector(".panel-body").scrollTop = 0;
}

function showCartNotice(message) {
  cartNotice.textContent = message;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => {
    cartNotice.textContent = "";
  }, 2500);
}

function addToCart(selection) {
  const line = readCartLine({ ...selection, quantity: 1 });
  if (!line) return;

  if (!Number.isSafeInteger(getCartTotal(cart) + getUnitPrice(line))) {
    showCartNotice("Достигнут предел суммы корзины");
    return;
  }

  const key = getLineKey(line);
  const existing = cart.find(item => getLineKey(item) === key);
  if (existing) {
    existing.quantity += 1;
  } else {
    cart.push(line);
  }

  persistCart();
  renderCart();
  const dish = dishesById.get(line.dishId);
  showCartNotice(`${dish.name} · ${existing?.quantity ?? 1} шт. в корзине`);
}

function changeQuantity(line, change, controlId) {
  if (change > 0 && !Number.isSafeInteger(getCartTotal(cart) + getUnitPrice(line))) {
    return;
  }

  const index = cart.indexOf(line);
  line.quantity += change;
  if (line.quantity < 1) cart.splice(index, 1);

  persistCart();
  renderCart();

  const nextRow = cartLines.children[Math.min(index, cartLines.children.length - 1)];
  const focusTarget = byId(controlId) ?? nextRow?.querySelector("button") ?? byId("cart-close-button");
  focusTarget.focus({ preventScroll: true });
}

function getLineDetails(dish, line) {
  const details = [];
  if (line.sizeId) {
    const size = sizesById.get(line.sizeId);
    details.push(`Порция: ${size.name} · ${getPortion(dish, line.sizeId).portion}`);
  }

  for (const group of dish.recipeGroups ?? []) {
    const names = group.choices.filter(choice => line.recipeIds.includes(choice.id)).map(choice => choice.name);
    details.push(`${group.name}: ${names.join(", ") || group.emptyLabel}`);
  }

  return details;
}

function getOptionsText(line) {
  return line.optionIds.map(id => optionsById.get(id).name).join(", ");
}

function createCartLine(line) {
  const dish = dishesById.get(line.dishId);
  const key = getLineKey(line);
  const row = createElement("li", "cart-row");
  const title = createElement("p", "cart-row-title", dish.name);
  const amount = createElement("strong", "cart-row-price", formatMoney(getLinePrice(line)));

  row.append(title, amount);

  const details = getLineDetails(dish, line);
  const options = getOptionsText(line);
  for (const detail of details) {
    row.append(createElement("p", "cart-row-detail", detail));
  }
  if (options) row.append(createElement("p", "cart-row-options", options));

  const controls = createElement("div", "cart-row-controls");
  const label = [dish.name, ...details, options].filter(Boolean).join(". ");
  const minus = createButton(`cart-minus-${key}`, "icon-button quantity-button", "−", `Убавить: ${label}`);
  const count = createElement("span", "cart-row-count", String(line.quantity));
  const plus = createButton(`cart-plus-${key}`, "icon-button quantity-button", "+", `Прибавить: ${label}`);
  const remove = createButton(`cart-remove-${key}`, "cart-remove", "Удалить", `Удалить: ${label}`);

  minus.addEventListener("click", () => changeQuantity(line, -1, minus.id));
  plus.addEventListener("click", () => changeQuantity(line, 1, plus.id));
  remove.addEventListener("click", () => changeQuantity(line, -line.quantity, remove.id));

  controls.append(minus, count, plus, remove);
  row.append(controls);
  return row;
}

function renderCart() {
  cartLines.replaceChildren(...cart.map(createCartLine));
  byId("cart-empty-state").hidden = cart.length > 0;

  const count = cart.reduce((total, line) => total + line.quantity, 0);
  const total = formatMoney(getCartTotal(cart));

  byId("header-cart-count").textContent = count;
  byId("mobile-cart-count").textContent = `${count} шт.`;
  byId("mobile-cart-total").textContent = total;
  byId("cart-total").textContent = total;
}

function showCheckout(visible) {
  byId("cart-title").textContent = visible ? "Оформление заказа" : "Корзина";
  byId("cart-content").hidden = visible;
  byId("cart-actions").hidden = visible;
  byId("checkout-content").hidden = !visible;
  byId("checkout-actions").hidden = !visible;
  byId("cart-panel-body").scrollTop = 0;
  byId("cart-checkout-feedback").textContent = "";
  byId("order-copy-preview").hidden = true;
  setCheckoutFeedback("");

  for (const field of checkoutForm.querySelectorAll("[aria-invalid]")) {
    field.removeAttribute("aria-invalid");
  }
}

function updateDeliveryField() {
  const delivery = byId("order-delivery").checked;
  const address = byId("order-address");
  byId("order-address-field").hidden = !delivery;
  address.disabled = !delivery;
  address.required = delivery;
}

function setCheckoutFeedback(message, error = false) {
  checkoutFeedback.textContent = message;
  checkoutFeedback.toggleAttribute("data-error", error);
}

function checkoutProblem(message, field, focusTarget = field) {
  setCheckoutFeedback(message, true);
  field?.setAttribute("aria-invalid", "true");
  focusTarget?.focus();
  return null;
}

function prepareOrder() {
  byId("order-copy-preview").hidden = true;
  if (cart.length === 0) return checkoutProblem("Добавьте блюдо или напиток в корзину.");

  const fields = new FormData(checkoutForm);
  const name = fields.get("name").trim();
  const method = fields.get("method");
  const address = (fields.get("address") ?? "").trim();
  const comment = fields.get("comment").trim();

  if (!name) return checkoutProblem("Введите имя.", byId("order-name"));
  if (method !== "pickup" && method !== "delivery") {
    return checkoutProblem("Выберите самовывоз или доставку.", byId("order-method"), byId("order-pickup"));
  }

  if (method === "delivery" && !address) {
    return checkoutProblem("Укажите адрес доставки.", byId("order-address"));
  }

  const orderLines = cart.map((line, index) => {
    const dish = dishesById.get(line.dishId);
    const options = getOptionsText(line);
    const item = `${index + 1}. ${dish.name} — ${line.quantity} шт. — ${formatMoney(getLinePrice(line))}`;
    const details = getLineDetails(dish, line);
    if (options) details.push(`Добавки: ${options}`);
    return [item, ...details.map(detail => `   ${detail}`)].join("\n");
  });
  const fulfillment = method === "delivery" ? "Доставка" : "Самовывоз";

  return [
    "Заказ · Лаваш и жар",
    "",
    ...orderLines,
    "",
    `Итого: ${formatMoney(getCartTotal(cart))}`,
    `Имя: ${name}`,
    `Способ получения: ${fulfillment}`,
    ...(method === "delivery" ? [`Адрес доставки: ${address}`] : []),
    `Комментарий: ${comment || "—"}`
  ].join("\n");
}

function openTelegram(event) {
  event.preventDefault();
  if (orderSubmitButton.disabled) return;

  const text = prepareOrder();
  if (!text) return;

  const username = checkoutForm.dataset.telegramUsername.trim().replace(/^@/, "");
  if (!/^[a-zA-Z0-9_]+$/.test(username)) {
    setCheckoutFeedback("Telegram для заказов пока не настроен. Можно скопировать заказ.", true);
    return;
  }

  const draft = encodeURIComponent(text.toWellFormed?.() ?? text);
  orderSubmitButton.disabled = true;
  setTimeout(() => {
    orderSubmitButton.disabled = false;
  }, 1500);

  window.open(`https://t.me/${username}?text=${draft}`, "_blank", "noopener,noreferrer");
  setCheckoutFeedback("Нажмите «Отправить» в Telegram");
}

async function copyOrder() {
  const text = prepareOrder();
  if (!text) return;

  try {
    await navigator.clipboard.writeText(text);
    setCheckoutFeedback("Заказ скопирован");
    return;
  } catch {
    if (!cartDialog.open || byId("checkout-content").hidden) return;
  }

  const preview = byId("order-copy-preview");
  const field = byId("order-copy-text");
  preview.hidden = false;
  field.value = text;
  field.focus();
  field.select();

  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch {
    // Keep the selected text available for manual copying.
  }

  if (copied) {
    preview.hidden = true;
    byId("order-copy-button").focus();
    setCheckoutFeedback("Заказ скопирован");
  } else {
    setCheckoutFeedback("Скопируйте выделенный текст через меню копирования.");
  }
}

for (const buttonId of ["header-cart-button", "mobile-cart-button"]) {
  byId(buttonId).addEventListener("click", () => {
    showCheckout(false);
    cartDialog.showModal();
  });
}

byId("cart-close-button").addEventListener("click", () => cartDialog.close());
byId("dish-close-button").addEventListener("click", () => dishDialog.close());
byId("checkout-open-button").addEventListener("click", () => {
  if (cart.length === 0) {
    byId("cart-checkout-feedback").textContent = "Добавьте блюдо или напиток в корзину.";
    return;
  }

  showCheckout(true);
  updateDeliveryField();
  byId("cart-title").focus();
});

byId("checkout-back-button").addEventListener("click", () => {
  showCheckout(false);
  byId("checkout-open-button").focus();
});

checkoutForm.addEventListener("input", event => {
  event.target.removeAttribute("aria-invalid");
  byId("order-copy-preview").hidden = true;
  setCheckoutFeedback("");
});

byId("order-method").addEventListener("change", () => {
  byId("order-method").removeAttribute("aria-invalid");
  byId("order-address").removeAttribute("aria-invalid");
  updateDeliveryField();
});

checkoutForm.addEventListener("submit", openTelegram);
byId("order-copy-button").addEventListener("click", copyOrder);

for (const panel of [cartDialog, dishDialog]) {
  panel.addEventListener("click", event => {
    if (event.target === panel) panel.close();
  });
}

dishForm.addEventListener("change", updateDishPrice);
dishForm.addEventListener("submit", event => {
  event.preventDefault();
  addToCart(selectedDish());
  dishDialog.close();
});

renderMenu();
bindPhotoHover();
renderOptions();
renderBuilderFields();
renderCart();
