import "./style.css";
import { type Category } from "./categories";
import { Store, type PhotoRecord } from "./db";
import { importFiles } from "./importer";

const ALL = "all";

interface State {
  photos: PhotoRecord[];
  categories: Category[];
  active: string;
  urls: string[];
  busy: string | null;
  message: string | null;
}

const state: State = { photos: [], categories: [], active: ALL, urls: [], busy: null, message: null };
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

  const shown = state.active === ALL ? state.photos : state.photos.filter((p) => p.categoryId === state.active);
  const grid = el("main", { class: "grid" });
  if (shown.length === 0) {
    grid.append(
      el(
        "p",
        { class: "empty" },
        state.photos.length === 0
          ? "No photos yet. Tap “Add photos” and pick a batch from your library."
          : "Nothing in this category yet.",
      ),
    );
  }
  for (const p of shown) {
    const url = URL.createObjectURL(p.thumb);
    state.urls.push(url);
    const img = el("img", { src: url, alt: p.name, loading: "lazy" });
    const cell = el("button", { class: "cell" }, img);
    cell.onclick = () => openDetail(p);
    grid.append(cell);
  }

  const input = el("input", { type: "file", accept: "image/*", multiple: true, hidden: true });
  input.onchange = async () => {
    const files = Array.from(input.files ?? []);
    input.value = "";
    if (files.length) await runImport(files);
  };
  const add = el("button", { class: "fab", disabled: !!state.busy }, state.busy ?? "＋ Add photos");
  add.onclick = () => input.click();

  const header = el("header", {}, el("h1", {}, "Photo Sorter"), el("p", { class: "sub" }, "Everything stays on your device."));
  const children: Node[] = [header, tabs];
  if (state.message) children.push(el("div", { class: "toast" }, state.message));
  children.push(grid, input, add);
  app.replaceChildren(...children);
}

async function runImport(files: File[]): Promise<void> {
  state.message = null;
  const res = await importFiles(files, store, (d, t) => {
    state.busy = `Importing ${d}/${t}…`;
    const fab = app.querySelector<HTMLButtonElement>(".fab");
    if (fab) {
      fab.textContent = state.busy;
      fab.disabled = true;
    }
  });
  state.busy = null;
  state.message = `Added ${res.added}` + (res.skipped ? `, ${res.skipped} already there` : "") + (res.failed ? `, ${res.failed} couldn't be read` : "");
  await reload();
}

function openDetail(p: PhotoRecord): void {
  const url = URL.createObjectURL(p.thumb);
  const dlg = el("dialog", { class: "detail" });
  const close = () => {
    dlg.close();
    dlg.remove();
    URL.revokeObjectURL(url);
  };
  const chips = el("div", { class: "chips" });
  for (const cat of state.categories) {
    const chip = el("button", { class: "chip" + (p.categoryId === cat.id ? " active" : "") }, `${cat.emoji} ${cat.name}`);
    chip.onclick = async () => {
      await store.put({ ...p, categoryId: cat.id, manual: true });
      close();
      await reload();
    };
    chips.append(chip);
  }
  const remove = el("button", { class: "danger" }, "Remove from app");
  remove.onclick = async () => {
    await store.remove(p.id);
    close();
    await reload();
  };
  const done = el("button", { class: "close" }, "Done");
  done.onclick = close;
  dlg.append(
    el("img", { src: url, alt: p.name }),
    el("p", { class: "meta" }, `${p.name} · ${p.width}×${p.height}`),
    el("h2", {}, "Move to"),
    chips,
    remove,
    done,
  );
  dlg.addEventListener("click", (e) => {
    if (e.target === dlg) close();
  });
  document.body.append(dlg);
  dlg.showModal();
}

async function reload(): Promise<void> {
  state.photos = await store.getAll();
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
