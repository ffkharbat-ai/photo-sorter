import "./style.css";
import { UNSORTED_ID, addCategory, makeCategoryId, validateCategoryName, type Category } from "./categories";
import { Store, thumbBlob, type PhotoRecord } from "./db";
import { importFiles, type Control } from "./importer";
import { matches } from "./textsearch";

const ALL = "all";

interface State {
  photos: PhotoRecord[];
  categories: Category[];
  active: string;
  urls: string[];
  busy: string | null;
  message: string | null;
  selecting: boolean;
  selected: Set<string>;
  query: string;
  control: Control | null; // set while text is being read, lets the user stop it
}

const state: State = {
  photos: [],
  categories: [],
  active: ALL,
  urls: [],
  busy: null,
  message: null,
  selecting: false,
  selected: new Set(),
  query: "",
  control: null,
};
let store: Store;

const app = document.getElementById("app")!;

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> & { class?: string } = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  const { class: cls, ...rest } = props as Record<string, unknown>;
  if (cls) node.className = cls as string;
  Object.assign(node, rest);
  node.append(...children);
  return node;
}

function counts(): Map<string, number> {
  const m = new Map<string, number>();
  for (const p of state.photos) m.set(p.categoryId, (m.get(p.categoryId) ?? 0) + 1);
  return m;
}

function exitSelect(): void {
  state.selecting = false;
  state.selected.clear();
}

function render(): void {
  state.urls.forEach((u) => URL.revokeObjectURL(u));
  state.urls = [];
  const c = counts();

  const tabs = el("nav", { class: "tabs" });
  const addTab = (id: string, label: string, n: number) => {
    const b = el("button", { class: "tab" + (state.active === id ? " active" : "") }, `${label} `, el("span", { class: "n" }, String(n)));
    b.onclick = () => {
      state.active = id;
      render();
    };
    tabs.append(b);
  };
  addTab(ALL, "All", state.photos.length);
  for (const cat of state.categories) addTab(cat.id, `${cat.emoji} ${cat.name}`, c.get(cat.id) ?? 0);
  const plus = el("button", { class: "tab plus", ariaLabel: "Add category" }, "＋ New");
  plus.onclick = () => openCategoryForm();
  tabs.append(plus);

  const inCategory = state.active === ALL ? state.photos : state.photos.filter((p) => p.categoryId === state.active);
  const shown = state.query.trim() ? inCategory.filter((p) => matches(p.search, state.query)) : inCategory;
  const searching = state.query.trim().length > 0;
  const grid = el("main", { class: "grid" });
  if (shown.length === 0) {
    grid.append(
      el(
        "p",
        { class: "empty" },
        state.photos.length === 0
          ? "No photos yet. Tap “Add photos” and pick a batch from your library."
          : searching
            ? "No photos with that text. Photos added before text reading was available, or still being read, aren't searchable yet."
            : "Nothing in this category yet.",
      ),
    );
  }
  for (const p of shown) {
    const blob = thumbBlob(p);
    let face: HTMLElement;
    if (blob) {
      const url = URL.createObjectURL(blob);
      state.urls.push(url);
      face = el("img", { src: url, alt: p.name, loading: "lazy" });
    } else {
      face = el("span", { class: "lost" }, "Preview lost", el("br"), "add again to fix");
    }
    const picked = state.selected.has(p.id);
    const cell = el("button", { class: "cell" + (picked ? " picked" : "") }, face);
    if (state.selecting) cell.append(el("span", { class: "tick" }, picked ? "✓" : ""));
    cell.onclick = () => {
      if (!state.selecting) return openDetail(p);
      if (picked) state.selected.delete(p.id);
      else state.selected.add(p.id);
      render();
    };
    grid.append(cell);
  }

  const input = el("input", { type: "file", accept: "image/*", multiple: true, hidden: true });
  input.onchange = async () => {
    const files = Array.from(input.files ?? []);
    input.value = "";
    if (files.length) await runImport(files);
  };

  const selectBtn = el("button", { class: "link" }, state.selecting ? "Cancel" : "Select");
  selectBtn.onclick = () => {
    if (state.selecting) exitSelect();
    else state.selecting = true;
    render();
  };
  const manageBtn = el("button", { class: "link" }, "Categories");
  manageBtn.onclick = openManage;
  const header = el(
    "header",
    {},
    el("div", { class: "title-row" }, el("h1", {}, "Photo Sorter"), el("div", { class: "actions" }, manageBtn, selectBtn)),
    el("p", { class: "sub" }, "Everything stays on your device."),
  );

  const search = el("input", { class: "text search", type: "search", placeholder: "Search text in photos (English / Arabic)", value: state.query });
  search.oninput = () => {
    state.query = search.value;
    const pos = search.selectionStart;
    render();
    const again = app.querySelector<HTMLInputElement>("input.search");
    again?.focus();
    if (again && pos !== null) again.setSelectionRange(pos, pos);
  };
  const children: Node[] = [header, el("div", { class: "search-row" }, search), tabs];
  if (searching) children.push(el("div", { class: "toast" }, `${shown.length} photo${shown.length === 1 ? "" : "s"} match`));
  else if (state.message) children.push(el("div", { class: "toast" }, state.message));
  children.push(grid, input);

  if (state.selecting) {
    const n = state.selected.size;
    const all = el("button", { class: "link" }, "Select all");
    all.onclick = () => {
      shown.forEach((p) => state.selected.add(p.id));
      render();
    };
    const move = el("button", { class: "primary", disabled: n === 0 }, "Move to…");
    move.onclick = openBulkMove;
    const del = el("button", { class: "danger-btn", disabled: n === 0 }, "Remove");
    del.onclick = confirmBulkRemove;
    children.push(el("div", { class: "bar" }, el("span", { class: "count" }, `${n} selected`), all, move, del));
  } else {
    const add = el("button", { class: "fab", disabled: !!state.busy && !state.control }, state.busy ?? "＋ Add photos");
    add.onclick = () => {
      if (state.control) {
        state.control.stop = true;
        add.textContent = "Stopping…";
      } else if (!state.busy) input.click();
    };
    children.push(add);
  }
  app.replaceChildren(...children);
}

async function runImport(files: File[]): Promise<void> {
  state.message = null;
  const control: Control = { stop: false };
  state.control = control;
  const res = await importFiles(
    files,
    store,
    (phase, d, t) => {
      state.busy = phase === "import" ? `Adding ${d}/${t}…` : control.stop ? "Stopping…" : `Reading text ${d}/${t} · tap to stop`;
      const fab = app.querySelector<HTMLButtonElement>(".fab");
      if (fab) {
        fab.textContent = state.busy;
        fab.disabled = phase === "import";
      }
      if (phase === "import" && d === t) void reload(); // show the new photos while text is read
    },
    control,
  );
  state.busy = null;
  state.control = null;
  const parts = [`Added ${res.added}`];
  if (res.skipped) parts.push(`${res.skipped} already there`);
  if (res.repaired) parts.push(`repaired ${res.repaired} preview${res.repaired === 1 ? "" : "s"}`);
  if (res.failed) parts.push(`${res.failed} couldn't be added`);
  if (res.read) parts.push(`read text in ${res.read}`);
  if (res.unread) parts.push(`${res.unread} not searchable yet${res.stopped ? " (stopped)" : ""} — add them again to finish`);
  state.message = parts.join(", ");
  await reload();
}

/** Opens a modal dialog; returns it plus a close function that cleans up. */
function modal(): { dlg: HTMLDialogElement; close: () => void } {
  const dlg = el("dialog", { class: "detail" });
  const close = () => {
    dlg.close();
    dlg.remove();
  };
  dlg.addEventListener("click", (e) => {
    if (e.target === dlg) close();
  });
  document.body.append(dlg);
  return { dlg, close };
}

function categoryChips(current: string | null, onPick: (cat: Category) => void): HTMLElement {
  const chips = el("div", { class: "chips" });
  for (const cat of state.categories) {
    const chip = el("button", { class: "chip" + (current === cat.id ? " active" : "") }, `${cat.emoji} ${cat.name}`);
    chip.onclick = () => onPick(cat);
    chips.append(chip);
  }
  return chips;
}

function openDetail(p: PhotoRecord): void {
  const blob = thumbBlob(p);
  const url = blob ? URL.createObjectURL(blob) : null;
  const { dlg, close: baseClose } = modal();
  const close = () => {
    baseClose();
    if (url) URL.revokeObjectURL(url);
  };
  const remove = el("button", { class: "danger" }, "Remove from app");
  remove.onclick = async () => {
    await store.remove(p.id);
    close();
    await reload();
  };
  const done = el("button", { class: "close" }, "Done");
  done.onclick = close;
  dlg.append(
    url ? el("img", { src: url, alt: p.name }) : el("p", { class: "note" }, "The preview was lost. Add this photo again from your library to fix it; its category and text are kept."),
    el("p", { class: "meta" }, `${p.name} · ${p.width}×${p.height}`),
    ...(p.text ? [el("h2", {}, "Text in photo"), el("pre", { class: "ocr-text", dir: "auto" }, p.text)] : []),
    el("h2", {}, "Move to"),
    categoryChips(p.categoryId, async (cat) => {
      await store.put({ ...p, categoryId: cat.id, manual: true });
      close();
      await reload();
    }),
    remove,
    el("p", { class: "note" }, "This only removes it from Photo Sorter. The photo stays in your Photos app."),
    done,
  );
  dlg.showModal();
}

function openBulkMove(): void {
  const { dlg, close } = modal();
  const done = el("button", { class: "close" }, "Cancel");
  done.onclick = close;
  dlg.append(
    el("h2", {}, `Move ${state.selected.size} photo${state.selected.size === 1 ? "" : "s"} to`),
    categoryChips(null, async (cat) => {
      const ids = new Set(state.selected);
      for (const p of state.photos) if (ids.has(p.id)) await store.put({ ...p, categoryId: cat.id, manual: true });
      close();
      exitSelect();
      state.message = `Moved ${ids.size} to ${cat.name}`;
      await reload();
    }),
    done,
  );
  dlg.showModal();
}

function confirmBulkRemove(): void {
  const n = state.selected.size;
  const { dlg, close } = modal();
  const yes = el("button", { class: "danger-btn wide" }, `Remove ${n} from app`);
  yes.onclick = async () => {
    const ids = [...state.selected];
    for (const id of ids) await store.remove(id);
    close();
    exitSelect();
    state.message = `Removed ${ids.length} from the app`;
    await reload();
  };
  const no = el("button", { class: "close" }, "Cancel");
  no.onclick = close;
  dlg.append(
    el("h2", {}, `Remove ${n} photo${n === 1 ? "" : "s"}?`),
    el("p", { class: "note" }, "This only removes them from Photo Sorter. They stay in your Photos app, and you can add them again later."),
    yes,
    no,
  );
  dlg.showModal();
}

function openCategoryForm(editing?: Category): void {
  const { dlg, close } = modal();
  const name = el("input", { class: "text", value: editing?.name ?? "", placeholder: "e.g. Work, Recipes, Memes", maxLength: 30 });
  const emoji = el("input", { class: "text emoji", value: editing?.emoji ?? "📁", maxLength: 4 });
  const error = el("p", { class: "error" });
  const save = el("button", { class: "primary wide" }, editing ? "Save" : "Add category");
  const cancel = el("button", { class: "close" }, "Cancel");
  cancel.onclick = close;
  save.onclick = async () => {
    const err = validateCategoryName(name.value, state.categories, editing?.id);
    if (err) {
      error.textContent = err;
      return;
    }
    const cat: Category = {
      id: editing?.id ?? makeCategoryId(name.value, state.categories),
      name: name.value.trim(),
      emoji: emoji.value.trim() || "📁",
    };
    state.categories = editing ? state.categories.map((c) => (c.id === cat.id ? cat : c)) : addCategory(state.categories, cat);
    await store.saveCategories(state.categories);
    if (!editing) state.active = cat.id;
    close();
    render();
  };
  dlg.append(
    el("h2", {}, editing ? "Edit category" : "New category"),
    el("div", { class: "form-row" }, emoji, name),
    error,
    save,
    cancel,
  );
  dlg.showModal();
  name.focus();
}

function openManage(): void {
  const { dlg, close } = modal();
  const list = el("div", { class: "manage" });
  const c = counts();
  for (const cat of state.categories) {
    const row = el("div", { class: "manage-row" }, el("span", { class: "grow" }, `${cat.emoji} ${cat.name} `, el("span", { class: "n" }, String(c.get(cat.id) ?? 0))));
    if (cat.id !== UNSORTED_ID) {
      const edit = el("button", { class: "link" }, "Edit");
      edit.onclick = () => {
        close();
        openCategoryForm(cat);
      };
      const del = el("button", { class: "link bad" }, "Delete");
      del.onclick = () => {
        close();
        confirmDeleteCategory(cat, c.get(cat.id) ?? 0);
      };
      row.append(edit, del);
    }
    list.append(row);
  }
  const add = el("button", { class: "primary wide" }, "＋ New category");
  add.onclick = () => {
    close();
    openCategoryForm();
  };
  const done = el("button", { class: "close" }, "Done");
  done.onclick = close;
  dlg.append(el("h2", {}, "Categories"), list, add, done);
  dlg.showModal();
}

function confirmDeleteCategory(cat: Category, n: number): void {
  const { dlg, close } = modal();
  const yes = el("button", { class: "danger-btn wide" }, `Delete “${cat.name}”`);
  yes.onclick = async () => {
    if (n > 0) await store.reassign(cat.id, UNSORTED_ID);
    state.categories = state.categories.filter((c) => c.id !== cat.id);
    await store.saveCategories(state.categories);
    close();
    await reload();
  };
  const no = el("button", { class: "close" }, "Cancel");
  no.onclick = close;
  dlg.append(
    el("h2", {}, `Delete “${cat.name}”?`),
    el("p", { class: "note" }, n > 0 ? `Its ${n} photo${n === 1 ? "" : "s"} will move to Unsorted. No photos are deleted.` : "No photos are in it."),
    yes,
    no,
  );
  dlg.showModal();
}

async function reload(): Promise<void> {
  state.photos = await store.getAll();
  const live = new Set(state.photos.map((p) => p.id));
  for (const id of state.selected) if (!live.has(id)) state.selected.delete(id);
  if (state.active !== ALL && !state.categories.some((c) => c.id === state.active)) state.active = ALL;
  render();
}

async function boot(): Promise<void> {
  store = await Store.create();
  state.categories = await store.getCategories();
  await reload();
  if ("serviceWorker" in navigator && import.meta.env.PROD) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
}

boot();
