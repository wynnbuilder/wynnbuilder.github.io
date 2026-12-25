const SAVED_BUILDS_KEY = "saved_builds";

const SAVED_ITEM_BG_POSITIONS = {
    bow: "0 0",
    spear: "9.090909090909088% 0",
    wand: "18.181818181818183% 0",
    dagger: "27.27272727272727% 0",
    relik: "36.36363636363637% 0",
    helmet: "45.45454545454546% 0",
    chestplate: "54.54545454545454% 0",
    leggings: "63.63636363636363% 0",
    boots: "72.72727272727272% 0",
    ring: "81.81818181818181% 0",
    bracelet: "90.90909090909092% 0",
    necklace: "100% 0",
};

const SAVED_SKP_META = [
    { label: "Strength", icon: "\u2724", cls: "mc-dark-green" },
    { label: "Dexterity", icon: "\u2726", cls: "mc-yellow" },
    { label: "Intelligence", icon: "\u2749", cls: "mc-aqua" },
    { label: "Defense", icon: "\u2739", cls: "mc-red" },
    { label: "Agility", icon: "\u274b", cls: "mc-white" },
];

const ARCHETYPES = new Map([
    ["Fallen", "mc-red"],
    ["Battle Monk", "mc-yellow"],
    ["Paladin", "mc-aqua"],
    ["Summoner", "mc-dark-green"],
    ["Ritualist", "mc-aqua"],
    ["Acolyte", "mc-red"],
    ["Shadestepper", "mc-dark-red"],
    ["Trickster", "mc-light-purple"],
    ["Acrobat", "mc-white"],
    ["Boltslinger", "mc-yellow"],
    ["Trapper", "mc-dark-green"],
    ["Sharpshooter", "mc-light-purple"],
    ["Light Bender", "mc-white"],
    ["Riftwalker", "mc-aqua"],
    ["Arcanist", "mc-dark-purple"],
]);

const SLOT_PLACEHOLDERS = [
    { label: "Helmet", type: "helmet" },
    { label: "Chestplate", type: "chestplate" },
    { label: "Leggings", type: "leggings" },
    { label: "Boots", type: "boots" },
    { label: "Ring 1", type: "ring" },
    { label: "Ring 2", type: "ring" },
    { label: "Bracelet", type: "bracelet" },
    { label: "Necklace", type: "necklace" },
];

function make_saved_elem(tag, classes = [], attrs = {}) {
    const el = document.createElement(tag);
    if (classes.length) el.className = classes.join(" ");
    for (const [k, v] of Object.entries(attrs)) {
        if (k === "textContent") el.textContent = v;
        else if (k === "style") el.style.cssText = v;
        else el.setAttribute(k, v);
    }
    return el;
}

function read_saved_builds() {
    try {
        const raw = window.localStorage.getItem(SAVED_BUILDS_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
        return [];
    }
}

function save_all_builds(builds) {
    window.localStorage.setItem(SAVED_BUILDS_KEY, JSON.stringify(builds));
}

function toggle_tab(tab_id) {
    const el = document.getElementById(tab_id);
    if (!el) return;
    el.style.display = el.style.display === "none" ? "" : "none";
}

const WEAPON_ARCHETYPE_OFFSET = {
    spear: 0,
    relik: 3,
    dagger: 6,
    bow: 9,
    wand: 12,
};

function get_sorted_archetypes(archetypes, weapon_type) {
    const order = Array.from(ARCHETYPES.keys());
    const offset = WEAPON_ARCHETYPE_OFFSET[weapon_type];
    if (offset !== undefined) {
        return order.slice(offset, offset + 3).map(name => [name, archetypes?.[name] || 0]);
    }
    const rank = (name) => {
        const idx = order.indexOf(name);
        return idx === -1 ? order.length : idx;
    };
    return Object.entries(archetypes || {})
        .filter(([, count]) => count > 0)
        .sort((a, b) => rank(a[0]) - rank(b[0]) || a[0].localeCompare(b[0]));
}

function build_item_row(item, fallback, is_weapon = false) {
    const row = make_saved_elem("div", is_weapon ? ["saved-weapon-hero"] : ["saved-item-row"]);
    const type = item?.type || fallback?.type || "";
    const pos = SAVED_ITEM_BG_POSITIONS[type];
    const icon_sheet = newIcons ? "new" : "old";
    const icon = make_saved_elem("div", ["saved-item-icon", "item-display-new-toggleable"], {
        style: `background-image: url('../media/items/${icon_sheet}.png'); background-position: ${pos || "0 0"};${item ? "" : " opacity: 0.3;"}`,
    });
    const name = make_saved_elem(
        "span",
        item ? ["saved-item-name", item.tier || "Normal"] : ["saved-item-name", "saved-item-empty"],
        { textContent: item ? item.name : (fallback?.label || "None") }
    );
    row.append(icon, name);
    return row;
}

function build_stat_row(icon_el, label_text, value_text, label_cls) {
    const row = make_saved_elem("div", ["saved-stat-row"]);
    row.append(
        icon_el,
        make_saved_elem("span", ["saved-stat-label", label_cls], { textContent: label_text }),
        make_saved_elem("span", ["saved-stat-val"], { textContent: String(value_text) })
    );
    return row;
}

function render_saved_card(entry) {
    const card = make_saved_elem("div", ["saved-card", "dark-7", "rounded", "border", "border-dark", "border-3", "dark-shadow"]);

    const header = make_saved_elem("div", ["saved-card-header"]);
    const title_input = make_saved_elem("input", ["saved-title-input", "rounded"], {
        type: "text",
        value: entry.name || "Saved Build",
        "aria-label": "Build title",
    });
    const commit_title = () => {
        const next = title_input.value.trim();
        if (!next) {
            title_input.value = entry.name || "Saved Build";
            return;
        }
        if (next === entry.name) return;
        const builds = read_saved_builds();
        const target = builds.find(b => b.id === entry.id);
        if (target) {
            target.name = next;
            entry.name = next;
            save_all_builds(builds);
        }
    };
    title_input.addEventListener("change", commit_title);
    title_input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") title_input.blur();
    });

    const load_link = make_saved_elem("a", ["saved-load-btn", "dark-5", "text-light", "border-info", "rounded", "fw-bold"], {
        href: "../builder/#" + (entry.hash || ""),
        target: "_blank",
        rel: "noopener",
        textContent: "Load",
    });

    const delete_btn = make_saved_elem("button", ["saved-delete-btn"], {
        type: "button",
        title: "Delete build",
    });
    delete_btn.appendChild(make_saved_elem("img", [], { src: "../media/icons/trash.svg", alt: "Delete" }));
    delete_btn.addEventListener("click", () => {
        if (!confirm(`Delete "${entry.name}"?`)) return;
        const builds = read_saved_builds().filter(b => b.id !== entry.id);
        save_all_builds(builds);
        render_saved_builds();
    });

    header.append(title_input, load_link, delete_btn);
    card.appendChild(header);

    const body = make_saved_elem("div", ["saved-card-body"]);
    const left_col = make_saved_elem("div", ["saved-col"]);
    const equipment = Array.isArray(entry.equipment) ? entry.equipment : [];
    SLOT_PLACEHOLDERS.forEach((slot, i) => {
        left_col.appendChild(build_item_row(equipment[i] || null, slot));
    });
    left_col.appendChild(build_item_row(entry.weapon, { label: "No Weapon", type: "spear" }, true));

    const right_col = make_saved_elem("div", ["saved-col", "saved-col-right"]);
    if (entry.hp != null || entry.ehp != null) {
        const hp_group = make_saved_elem("div", ["saved-group"]);
        if (entry.hp != null) {
            hp_group.appendChild(build_stat_row(
                make_saved_elem("span", ["saved-stat-icon", "mc-dark-red"], { textContent: "\u2764" }),
                "HP",
                Number(entry.hp).toLocaleString(),
                "mc-dark-red"
            ));
        }
        if (entry.ehp != null) {
            hp_group.appendChild(build_stat_row(
                make_saved_elem("span", ["saved-stat-icon"]),
                "EHP",
                Number(entry.ehp).toLocaleString(),
                "mc-gray"
            ));
        }
        right_col.appendChild(hp_group);
    }

    const skp_section = make_saved_elem("div", ["saved-section"]);
    const skillpoints = Array.isArray(entry.skillpoints) ? entry.skillpoints : [0, 0, 0, 0, 0];
    SAVED_SKP_META.forEach((meta, i) => {
        skp_section.appendChild(build_stat_row(
            make_saved_elem("span", ["saved-stat-icon", meta.cls], { textContent: meta.icon }),
            meta.label,
            skillpoints[i] ?? 0,
            meta.cls
        ));
    });
    right_col.appendChild(skp_section);

    const arch_entries = get_sorted_archetypes(entry.archetypes, entry.weapon?.type);
    if (arch_entries.length > 0) {
        const arch_section = make_saved_elem("div", ["saved-section"]);
        for (const [arch_name, count] of arch_entries) {
            const icon_file = arch_name.toLowerCase().replaceAll(" ", "") + ".webp";
            const arch_row = build_stat_row(
                make_saved_elem("img", ["saved-arch-icon"], {
                    src: `../media/archetypes/${icon_file}`,
                    alt: arch_name,
                    title: arch_name,
                }),
                arch_name,
                count,
                ARCHETYPES.get(arch_name) || "mc-white"
            );
            if (count === 0) arch_row.style.opacity = "0.45";
            arch_section.appendChild(arch_row);
        }
        right_col.appendChild(arch_section);
    }

    body.append(left_col, right_col);
    card.appendChild(body);

    const footer = make_saved_elem("div", ["saved-card-footer"]);
    footer.append(
        make_saved_elem("span", [], { textContent: entry.level ? `Lv. ${entry.level}` : "" }),
        make_saved_elem("span", [], { textContent: entry.version || "" })
    );
    card.appendChild(footer);

    return card;
}

function render_saved_builds() {
    const grid = document.getElementById("saved-builds-grid");
    const count_el = document.getElementById("saved-count");
    const empty_el = document.getElementById("saved-empty");
    const builds = read_saved_builds();

    grid.textContent = "";
    count_el.textContent = `${builds.length} saved`;
    empty_el.style.display = builds.length === 0 ? "" : "none";

    for (const entry of builds) {
        if (!entry || typeof entry !== "object") continue;
        grid.appendChild(render_saved_card(entry));
    }
}

function export_saved_builds() {
    const builds = read_saved_builds();
    const blob = new Blob([JSON.stringify(builds, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `wynnbuilder-saved-builds-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
}

function import_saved_builds(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
        try {
            const incoming = JSON.parse(String(reader.result));
            if (!Array.isArray(incoming)) throw new Error("Expected array");
            const existing = read_saved_builds();
            const existing_ids = new Set(existing.map(b => b?.id).filter(Boolean));
            const merged = existing.slice();
            for (const entry of incoming) {
                if (!entry || typeof entry !== "object" || typeof entry.hash !== "string") continue;
                const id = entry.id || crypto.randomUUID();
                if (existing_ids.has(id)) continue;
                existing_ids.add(id);
                merged.push({ ...entry, id });
            }
            save_all_builds(merged);
            render_saved_builds();
        } catch (e) {
            alert("Invalid saved builds JSON file.");
        }
    };
    reader.readAsText(file);
}

document.getElementById("export-builds-btn")?.addEventListener("click", export_saved_builds);
document.getElementById("import-builds-input")?.addEventListener("change", (e) => {
    import_saved_builds(e.target.files?.[0]);
    e.target.value = "";
});

render_saved_builds();
