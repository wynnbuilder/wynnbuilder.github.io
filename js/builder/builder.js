/**
 * File containing utility functions relevant to the builder page, as well as the setup code (at the very bottom).
 */

let edit_id_field_counter = 0;
let edited_ids = [];
let consumable_id_counter = 0;
let consumables_list = [];

const SAVED_BUILDS_KEY = "saved_builds";
let save_btn_timer = null;

function flashSaveButton(msg) {
    if (!document.getElementById("save-button")) return;
    setText("save-button", msg);
    clearTimeout(save_btn_timer);
    save_btn_timer = setTimeout(() => setText("save-button", "Save build"), 1000);
}

function readSavedBuilds() {
    try {
        const raw = window.localStorage.getItem(SAVED_BUILDS_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
        return [];
    }
}

// Serializes so that /saved/ can render quickly and not need to fetch older versions
function serializeSavedItem(item) {
    const statMap = item?.statMap;
    if (!statMap || statMap.has("NONE")) return null;
    return {
        name: statMap.get("displayName") || statMap.get("name") || "",
        tier: statMap.get("tier") || "",
        type: statMap.get("type") || "",
    };
}

function getActiveArchetypes() {
    const counts = {};
    const atree = atree_node?.get_value();
    const state = atree_state_node?.get_value();
    if (!atree || !state) return counts;
    for (const node of atree) {
        const arch = node.ability.archetype;
        if (!arch || !state.get(node.ability.id)?.active) continue;
        counts[arch] = (counts[arch] || 0) + 1;
    }
    return counts;
}

function saveBuild(customName) {
    const hash = location.hash.slice(1);
    if (!player_build || !hash) return null;

    const savedBuilds = readSavedBuilds();
    if (savedBuilds.some(b => b.hash === hash)) {
        flashSaveButton("Already saved");
        return null;
    }

    const savedAt = new Date().toISOString();
    const weapon = serializeSavedItem(player_build.weapon);
    const className = weapon ? (wep_to_class.get(weapon.type) || "Saved") : "Saved";
    const finalStats = stat_agg_node?.get_value();
    const defStats = finalStats ? getDefenseStats(finalStats) : null;
    
    const entry = {
        id: crypto.randomUUID(),
        name: customName?.trim() || `${className} build from ${savedAt.slice(0, 19).replace("T", "-")}GMT`,
        savedAt,
        hash,
        version: wynn_version_names[wynn_version_id] || "",
        level: player_build.level,
        hp: defStats ? Math.round(defStats[0]) : null,
        ehp: defStats ? Math.round(defStats[1][0]) : null,
        weapon,
        equipment: player_build.equipment.map(serializeSavedItem),
        skillpoints: skp_order.map((skp, i) => finalStats?.get(skp) ?? skp_inputs[i]?.value ?? 0),
        archetypes: getActiveArchetypes(),
    };

    savedBuilds.unshift(entry);
    window.localStorage.setItem(SAVED_BUILDS_KEY, JSON.stringify(savedBuilds));
    flashSaveButton("Saved!");
    return entry;
}

function resetFields(){
    resetConsumables();
    for (const i of powder_inputs) {
        setValue(i, "");
    }
    for (const i of equipment_inputs) {
        setValue(i, "");
    }
    for (const i of tomeInputs) {
        setValue(i, "");
    }
    setValue("str-skp", "0");
    setValue("dex-skp", "0");
    setValue("int-skp", "0");
    setValue("def-skp", "0");
    setValue("agi-skp", "0");
    for (const special_name of specialNames) {
        for (let i = 1; i < 6; i++) { //toggle all pressed buttons of the same powder special off
            //name is same, power is i
            let elem = document.getElementById(special_name.replace(" ", "_")+'-'+i);
            if (elem.classList.contains("toggleOn")) {
                elem.classList.remove("toggleOn");
            }
        }
    }
    for (const [key, value] of damageMultipliers) {
        let elem = document.getElementById(key + "-boost")
        if (elem.classList.contains("toggleOn")) {
            elem.classList.remove("toggleOn");
        }
    }
    for (const elem of skp_order) {
        document.getElementById(elem + "_boost_armor").value = 0;
        document.getElementById(elem + "_boost_armor").style.background = `linear-gradient(to right, #AAAAAA, #AAAAAA 0%, #AAAAAA 100%)`;
        document.getElementById(elem + "_boost_armor_label").textContent = `% ${damageClasses[skp_order.indexOf(elem)+1]} Damage Boost: 0`;
    }

    const nodes_to_reset = equip_inputs.concat(powder_nodes).concat(edit_input_nodes).concat([powder_special_input, boosts_node, armor_powder_node]);
    for (const node of nodes_to_reset) {
        node.mark_dirty();
    }

    for (const node of nodes_to_reset) {
        node.update();
    }

    setValue("level-choice", "121");
    location.hash = "";
}

function toggleID() {
    let button = document.getElementById("show-id-button");
    let targetDiv = document.getElementById("id-edit");
    if (button.classList.contains("toggleOn")) { //toggle the pressed button off
        targetDiv.style.display = "none";
        button.classList.remove("toggleOn");
    }
    else {
        targetDiv.style.display = "block";
        button.classList.add("toggleOn");
    }
}

function toggleButton(button_id) {
    let button = document.getElementById(button_id);
    if (button) {
        if (button.classList.contains("toggleOn")) {
            button.classList.remove("toggleOn");
        } else {
            button.classList.add("toggleOn");
        }
    }
}

function autocomplete_msg(equipment_type) {
    return (list, data) => {
        // dynamic result loc
        let position = document.getElementById(equipment_type+'-dropdown').getBoundingClientRect();
        list.style.top = position.bottom + window.scrollY +"px";
        list.style.left = position.x+"px";
        list.style.width = position.width+"px";
        list.style.maxHeight = position.height * 2 +"px";

        if (!data.results.length) {
            message = document.createElement('li');
            message.classList.add('scaled-font');
            message.textContent = "No results found!";
            list.prepend(message);
        }
    }
}

function create_autocomplete(data, data_map, item_type, translator) {
    // create dropdown
    return new autoComplete({
        data: {
            src: data
        },
        selector: "#"+ item_type +"-choice",
        wrapper: false,
        resultsList: {
            maxResults: 1000,
            tabSelect: true,
            noResults: true,
            class: "search-box dark-7 rounded-bottom px-2 fw-bold dark-shadow-sm",
            element: autocomplete_msg(item_type)
        },
        resultItem: {
            class: "scaled-font search-item",
            selected: "dark-5",
            element: (item, data) => {
                let val = translator(data.value);
                item.classList.add(data_map.get(val).tier);
            },
        },
        events: {
            input: {
                selection: (event) => {
                    if (event.detail.selection.value) {
                        event.target.value = translator(event.detail.selection.value);
                    }
                    event.target.dispatchEvent(new Event('change'));
                },
            },
        }
    });
}

function add_tome_autocomplete(tome_type) {
    // Build the valid choices
    let tome_arr = [];
    let tome_aliases = new Map();
    for (const tome_name of tomeLists.get(tome_type.replace(/[0-9]/g, ''))) {
        let tome_obj = tomeMap.get(tome_name);
        if (tome_obj["restrict"] && tome_obj["restrict"] === "DEPRECATED") {
            continue;
        }
        //this should suffice for tomes - jank
        if (tome_obj["name"].includes('No ' + tome_type.charAt(0).toUpperCase())) {
            continue;
        }
        let tome_alias = tome_obj['alias'];
        tome_arr.push(tome_name);
        if (tome_alias && tome_alias !== "NO_ALIAS") {
            tome_arr.push(tome_alias);
            tome_aliases.set(tome_alias, tome_name);
        }
    }

    create_autocomplete(tome_arr, tomeMap, tome_type, (v) => { if (tome_aliases.has(v)) { v = tome_aliases.get(v); }; return v; });
}

function add_item_autocomplete(item_type) {
    // Build the valid choices
    let item_arr = [];
    if (item_type == 'weapon') {
        for (const weaponType of weapon_keys) {
            for (const weapon of itemLists.get(weaponType)) {
                let item_obj = itemMap.get(weapon);
                if (item_obj["restrict"] && item_obj["restrict"] === "DEPRECATED") {
                    continue;
                }
                if (item_obj["name"] == 'No '+ item_type.charAt(0).toUpperCase() + item_type.slice(1)) {
                    continue;
                }
                item_arr.push(weapon);
            }
        }
    } else {
        for (const item of itemLists.get(item_type.replace(/[0-9]/g, ''))) {
            let item_obj = itemMap.get(item);
            if (item_obj["restrict"] && item_obj["restrict"] === "DEPRECATED") {
                continue;
            }
            if (item_obj["name"] == 'No '+ item_type.charAt(0).toUpperCase() + item_type.slice(1)) {
                continue;
            }
            item_arr.push(item)
        }
    }

    create_autocomplete(item_arr, itemMap, item_type, (v) => { return v; });
}

// autocomplete initialize
function init_autocomplete() {
    for (const eq of equipment_keys) {
        add_item_autocomplete(eq);
    }
    for (const eq of tome_keys) {
        add_tome_autocomplete(eq);
    }
}

function collapse_element(elmnt) {
    elem_list = document.querySelector(elmnt).children;
    if (elem_list) {
        for (elem of elem_list) {
            if (elem.classList.contains("no-collapse")) { continue; }   
            if (elem.style.display == "none") {
                elem.style.display = "";
            } else {
                elem.style.display = "none";
            }  
        }
    }
    // macy quirk
    window.dispatchEvent(new Event('resize'));
    // weird bug where display: none overrides??
    document.querySelector(elmnt).style.removeProperty('display');
}

let var_stats_map = new Map();
let var_stats_rev_map = new Map();
let var_stats_names = [];
function init_var_stat_maps() {
    for (let id of rolledIDs) {
        if (idPrefixes[id]) {
            let name = idPrefixes[id].split(':')[0];
            var_stats_names.push(name);
            var_stats_map.set(id, name);
            var_stats_rev_map.set(name, id);
        }
    }
}

function create_edited_stat() {
    let data = { stat_id: null };
    let row = make_elem("div", ["row"], {style: "margin-bottom: 1rem;"});
    data.div = row;

    let search_input = make_elem("input",
        ["col", "border-dark", "text-light", "dark-5", "rounded", "scaled-font", "form-control"],
        {id: "filter-input-" + edit_id_field_counter, type: "text", placeholder: "ID name"}
    );
    edit_id_field_counter++;
    row.appendChild(search_input);
    data.input_elem = search_input;

    let value = make_elem("input",
        ["col", "border-dark", "text-light", "dark-5", "rounded", "scaled-font", "form-control"],
        {placeholder: "Current"}
    );
    data.value_elem = value;
    row.appendChild(value);

    let base = make_elem("div",
        ["col", "border-dark", "text-light", "dark-5", "rounded", "scaled-font", "form-control"],
        {textContent: "Original: "}
    );
    row.appendChild(base);
    
    let trash = make_elem("img", ["col-auto", "m-0", "p-0", "img-fluid"], {src: "../media/icons/trash.svg", style: "height: 2rem;"});
    trash.addEventListener("click", function() {
        edited_ids.splice(Array.from(row.parentElement.children).indexOf(row), 1);
        row.remove();
        // clean up the row's link so it stops contributing once removed
        if (data.stat_node) {
            edit_agg_node.remove_link(data.stat_node);
            edit_input_nodes.splice(edit_input_nodes.indexOf(data.stat_node), 1);

            data.stat_node.remove_link(edit_id_output);
            const idx = edit_id_output.notify_nodes.indexOf(data.stat_node);
            if (idx !== -1) edit_id_output.notify_nodes.splice(idx, 1);

            edit_agg_node.mark_dirty().update();
        }
    });
    row.appendChild(trash);
    
    data.base_elem = base;

    data.stat_node = null; // the single node for this row, created once

    search_input.addEventListener("input", (event) => {
        const stat_id = var_stats_rev_map.get(search_input.value);
        if (!stat_id || !player_build) {
            search_input.classList.remove("is-invalid");
            return;
        }
        const is_dup = edited_ids.some(r => r !== data && r.stat_id === stat_id);
        search_input.classList.toggle("is-invalid", is_dup);
        if (is_dup) return;

        data.stat_id = stat_id;
        value.id = stat_id;
        base.id = stat_id + '-base';
        value.value = player_build.statMap.get(stat_id);
        base.textContent = "Original: " + player_build.statMap.get(stat_id);

        // create the node only once
        if (data.stat_node === null) {
            data.stat_node = new SumNumberInputNode(search_input.id + '-stat-input', value);
            edit_agg_node.link_to(data.stat_node, stat_id);
            edit_input_nodes.push(data.stat_node);
            
            // Mirror what EditableIDSetterNode's constructor does for its original nodes,
            // so a build reset/reload can find and refresh this node too.
            data.stat_node.link_to(edit_id_output);
            data.stat_node.fail_cb = true;
            edit_id_output.notify_nodes.push(data.stat_node);
        } else {
            edit_agg_node.inputs.get(data.stat_node.name).translation = stat_id;
        }

        data.stat_node.mark_dirty();
        edit_agg_node.mark_dirty();
        data.stat_node.update();
        edit_agg_node.update();
    });

    document.getElementById("edit-stat-container").appendChild(row);
    edited_ids.push(data);
    //needs to be async
    init_stat_dropdown(data, async () => {
        const used = new Set(edited_ids.filter(r => r !== data && r.stat_id).map(r => r.stat_id));
        return var_stats_names.filter(name => !used.has(var_stats_rev_map.get(name)));
    });
    return data;
}

function init_stat_dropdown(stat_block, src = var_stats_names, showNoResults = true, extraItemClass = null, translator = (v) => v) {
    let field_choice = stat_block.input_elem;
    const itemClasses = extraItemClass ? ["scaled-font", "search-item", extraItemClass] : ["scaled-font", "search-item"];
    stat_block.autoComplete = new autoComplete({
        data: { src },
        threshold: 0,
        selector: "#" + field_choice.id,
        wrapper: false,
        resultsList: {
            maxResults: 100,
            tabSelect: true,
            noResults: showNoResults,
            class: "search-box dark-7 rounded-bottom px-2 fw-bold dark-shadow-sm",
            element: (list, data) => {
                let position = field_choice.getBoundingClientRect();
                list.style.top = position.bottom + window.scrollY + "px";
                list.style.left = position.x + "px";
                list.style.width = "fit-content";
                list.style.maxHeight = position.height * 5 + "px";
                list.style.whiteSpace = "nowrap";
                if (showNoResults && !data.results.length) {
                    const message = make_elem('li', ['scaled-font'], {textContent: "No results found!"});
                    list.prepend(message);
                }
            },
        },
        resultItem: {
            class: itemClasses.join(" "),
            selected: "dark-5",
        },
        events: {
            input: {
                selection: (event) => {
                    if (event.detail.selection.value) {
                        event.target.value = translator(event.detail.selection.value);
                        field_choice.dispatchEvent(new Event('input'));
                    }
                },
            },
        }
    });
}

async function init() {
    console.log("builder.js init");

    // Other "main" stuff
    // Spell dropdowns
    for (const eq of equipment_keys) {
        document.querySelector("#"+eq+"-tooltip").addEventListener("click", () => collapse_element('#'+eq+'-tooltip'));
    }
    // Hover popup on item icons (desktop only). Tomes already have their own hover via TomeHoverRenderNode.
    initItemHoverPopups(equipment_keys);
    //  Armor Specials
    for (let i = 0; i < 5; ++i) {
        const powder_special = powderSpecialStats[i];
        const elem_name = damageClasses[i+1];   // skip neutral
        const elem_char = skp_elements[i];      // TODO: merge?
        const skp_name = skp_order[i];          // TODO: merge?
        const boost_parent = document.getElementById(skp_name+'-boost');
        const slider_id = skp_name+'_boost_armor';
        const label_name = "% " + elem_name + " Dmg Boost";
        const slider_container = gen_slider_labeled({label_name: label_name, max: powder_special.cap, id: slider_id, color: elem_colors[i]});
        boost_parent.appendChild(slider_container);
        document.getElementById(slider_id).addEventListener("change", (_) => armor_powder_node.mark_dirty().update() );
    }

    // Masonry setup
    try {
        let masonry = Macy({
            container: "#masonry-container",
            columns: 1,
            mobileFirst: true,
            breakAt: {
                1200: 4,
            },
            margin: {
                x: 20,
                y: 20,
            }
        });

        let search_masonry = Macy({
            container: "#search-results",
            columns: 1,
            mobileFirst: true,
            breakAt: {
                1200: 4,
            },
            margin: {
                x: 20,
                y: 20,
            }
        });
    } catch (e) {
        console.log("Could not initialize macy components. Maybe you're offline?");
        console.log(e);
    }
    const skillpoints = await decodeHash();

    try {
        init_autocomplete();
    } catch (e) {
        console.log("Could not initialize autocomplete. Maybe you're offline?");
        console.log(e);
    }
    builder_graph_init(skillpoints);
    for (const item_node of item_final_nodes) {
        // console.log(item_node);
        if (item_node.get_value() === null) {
            // likely DB load failure...
            if (confirm('One or more items failed to load correctly. This could be due to a corrupted build link, or (more likely) a database load failure. Would you like to reload?')) {
                hardReload();
            }
            break;
        }
    }
    init_var_stat_maps();
    init_consumable_drag();
}

function resolve_consumable(raw) {
    const trimmed = raw.trim();
    if (!trimmed) return null;

    const preset = consumable_aliases.get(trimmed);
    if (preset && typeof preset === "object") {
        return {
            valid: true,
            isCrafted: false,
            type: preset.type,
            dedupType: preset.dedupType,
            stats: new Map(Object.entries(preset.stats)),
        };
    }

    const candidates = new Set();

    // Trims wynncrafter link or CR-hash to just the hash
    for (const m of trimmed.matchAll(/crafter\/#(?:cr-)?([0-9A-Za-z+-]+)/gi)) {
        candidates.add(m[1]);
    }
    for (const m of trimmed.matchAll(/(?:^|[^0-9A-Za-z+-])cr-([0-9A-Za-z+-]+)/gi)) {
        candidates.add(m[1]);
    }

    for (const b64 of candidates) {
        try {
            const craft = decodeCraft({ hash: b64 });
            if (!craft || !craft.statMap) continue;
            const consumable_type = craft.statMap.get("type");
            if (!consumableTypes.includes(consumable_type)) continue;

            const stats = new Map();
            const maxRolls = craft.statMap.get("maxRolls");
            if (maxRolls) {
                for (const [id, val] of maxRolls.entries()) {
                    if (val !== 0) {
                        stats.set(id, val);
                    }
                }
            }
            return {
                valid: true,
                isCrafted: true,
                hash: "CR-" + b64,
                b64: b64,
                type: consumable_type,
                dedupType: consumable_type,
                stats: stats,
            };
        } catch (e) {
            continue;
        }
    }
    return { valid: false };
}

//dedupe priority & order of consu matters
function collect_consumable_stats() {
    const claimed_by_type = new Map();
    const totals = new Map();
    const entries = [];

    for (const row of consumables_list) {
        const resolved = resolve_consumable(row.input_elem.value);
        const ignored_ids = new Set();
        if (resolved?.valid) {
            if (!claimed_by_type.has(resolved.dedupType)) {
                claimed_by_type.set(resolved.dedupType, new Set());
            }
            const claimed = claimed_by_type.get(resolved.dedupType);
            for (const [id, val] of resolved.stats.entries()) {
                if (claimed.has(id)) {
                    ignored_ids.add(id);
                } else {
                    claimed.add(id);
                    totals.set(id, (totals.get(id) || 0) + val);
                }
            }
        }
        entries.push({ row, resolved, ignored_ids });
    }
    return { entries, totals };
}

function render_consumable_summary(row, resolved, ignored_ids) {
    row.summary_elem.textContent = "";
    row.input_elem.classList.remove("is-invalid");

    if (resolved === null) return;

    if (!resolved.valid) {
        row.input_elem.classList.add("is-invalid");
        row.summary_elem.appendChild(make_elem("span", ["negative"], { textContent: "Invalid crafted hash" }));
        return;
    }

    if (resolved.isCrafted && row.input_elem.value !== resolved.hash) {
        row.input_elem.value = resolved.hash;
    }

    const type_div = make_elem("div", ["consu-type"], {});
    if (resolved.isCrafted) {
        type_div.appendChild(make_elem("a", ["Crafted", "fw-bold", "consu-link"], {
            textContent: capitalizeFirst(resolved.type),
            href: "../crafter/#" + resolved.b64,
            target: "_blank",
        }));
    } else {
        type_div.appendChild(make_elem("span", ["Crafted", "fw-bold"], {
            textContent: resolved.type,
        }));
    }
    row.summary_elem.appendChild(type_div);

    const stats_div = make_elem("div", ["consu-stats"], {});
    if (resolved.stats.size === 0) {
        stats_div.appendChild(make_elem("span", ["mc-gray"], { textContent: "No rolled IDs" }));
    } else {
        let first = true;
        for (const [id, val] of resolved.stats.entries()) {
            if (!first) {
                stats_div.appendChild(document.createTextNode(", "));
            }
            first = false;

            const statName = (idPrefixes[id] || id).split(":")[0];
            const suffix = idSuffixes[id] || "";
            const signedVal = (val > 0 ? "+" : "") + val + suffix;
            let colorClass = "mc-gray";
            if (val !== 0) {
                const isGood = reversedIDs.includes(id) ? val < 0 : val > 0;
                colorClass = isGood ? "positive" : "negative";
            }
            const classes = ignored_ids.has(id) ? [colorClass, "consu-ignored"] : [colorClass];
            stats_div.appendChild(make_elem("span", classes, { textContent: `${signedVal} ${statName}` }));
        }
    }
    row.summary_elem.appendChild(stats_div);
}

function reorder_consumable(entry, new_index) {
    const old_index = consumables_list.indexOf(entry);
    if (old_index === -1 || new_index < 0 || new_index >= consumables_list.length || old_index === new_index) return;
    consumables_list.splice(old_index, 1);
    consumables_list.splice(new_index, 0, entry);
    const container = document.getElementById("consumable-container");
    container.append(...consumables_list.map(e => e.div));
    consumables_node.mark_dirty().update();
}

function move_consumable(entry, delta) {
    reorder_consumable(entry, consumables_list.indexOf(entry) + delta);
}

function create_consumable() {
    const entry = {};
    const row = make_elem("div", ["consumable-row"], {});
    entry.div = row;

    const top_row = make_elem("div", ["d-flex", "align-items-center", "gap-1"], {});
    const drag_handle = make_elem("img", ["reorder-consumable"], {
        src: "../media/icons/3-lines.svg",
        draggable: "true",
    });
    const up_btn = make_elem("button", ["consu-move-btn", "consu-move-up"], { type: "button", title: "Move up" });
    up_btn.appendChild(make_elem("img", [], { src: "../media/icons/triangle.svg" }));
    up_btn.addEventListener("click", () => move_consumable(entry, -1));

    const down_btn = make_elem("button", ["consu-move-btn", "consu-move-down"], { type: "button", title: "Move down" });
    down_btn.appendChild(make_elem("img", [], { src: "../media/icons/triangle.svg" }));
    down_btn.addEventListener("click", () => move_consumable(entry, 1));

    const input_elem = make_elem("input",
        ["border-dark", "text-light", "dark-5", "rounded", "scaled-font", "form-control", "form-control-sm"],
        { id: "consumable-input-" + consumable_id_counter, type: "text", placeholder: "Consumable hash (CR-....) / crafter link" }
    );
    consumable_id_counter++;
    entry.input_elem = input_elem;

    const trash = make_elem("img", ["m-0", "p-0"], {
        src: "../media/icons/trash.svg",
        style: "height: 1.75rem; cursor: pointer;",
    });
    trash.addEventListener("click", () => {
        const idx = consumables_list.indexOf(entry);
        if (idx !== -1) consumables_list.splice(idx, 1);
        row.remove();
        consumables_node.mark_dirty().update();
    });

    top_row.append(drag_handle, up_btn, down_btn, input_elem, trash);
    row.appendChild(top_row);

    const summary_elem = make_elem("div", ["consu-summary"], {});
    entry.summary_elem = summary_elem;
    row.appendChild(summary_elem);

    input_elem.addEventListener("input", () => consumables_node.mark_dirty().update());

    document.getElementById("consumable-container").appendChild(row);
    consumables_list.push(entry);
    init_stat_dropdown(entry, Array.from(consumable_aliases.keys()), false, "Crafted", (selected) => {
        const aliasVal = consumable_aliases.get(selected);
        return typeof aliasVal === "string" ? aliasVal : selected;
    });
    input_elem.onclick = () => { if (!input_elem.value) entry.autoComplete?.start(); };
    input_elem.focus();
    return entry;
}

function resetConsumables() {
    consumables_list = [];
    const container = document.getElementById("consumable-container");
    if (container) container.textContent = "";
    consumables_node.mark_dirty().update();
}

let dragging_consumable = null;
function init_consumable_drag() {
    const container = document.getElementById("consumable-container");
    if (!container) return;

    function clear_drag_highlight() {
        for (const el of container.getElementsByClassName("filter-dragged-over")) {
            el.classList.remove("filter-dragged-over");
        }
    }

    container.addEventListener("dragstart", function(e) {
        if (!e.target?.classList?.contains("reorder-consumable")) {
            e.preventDefault();
            return;
        }
        const row_el = e.target.closest(".consumable-row");
        const idx = Array.from(container.children).indexOf(row_el);
        dragging_consumable = consumables_list[idx] || null;
        if (dragging_consumable) {
            dragging_consumable.div.classList.add("consu-dragging");
            if (e.dataTransfer) {
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", String(idx));
            }
        }
    });

    container.addEventListener("dragenter", (e) => e.preventDefault());
    container.addEventListener("dragleave", (e) => e.preventDefault());

    container.addEventListener("dragend", function(e) {
        e.preventDefault();
        clear_drag_highlight();
        if (dragging_consumable) {
            dragging_consumable.div.classList.remove("consu-dragging");
        }
        dragging_consumable = null;
    });

    container.addEventListener("dragover", function(e) {
        e.preventDefault();
        clear_drag_highlight();
        if (!dragging_consumable) return;
        const target_row = e.target.closest?.(".consumable-row");
        if (target_row && target_row !== dragging_consumable.div) {
            target_row.classList.add("filter-dragged-over");
        }
    });

    container.addEventListener("drop", function(e) {
        e.preventDefault();
        clear_drag_highlight();
        if (!dragging_consumable) return;
        const target_row = e.target.closest?.(".consumable-row");
        if (target_row && target_row !== dragging_consumable.div) {
            reorder_consumable(dragging_consumable, Array.from(container.children).indexOf(target_row));
        }
        dragging_consumable.div.classList.remove("consu-dragging");
        dragging_consumable = null;
    });
}

window.onerror = function(message, source, lineno, colno, error) {
    document.getElementById('err-box').textContent = message;
    document.getElementById('stack-box').textContent = error.stack;
};

(async function() {
    await init();
})();
