/**
 * File containing utility functions relevant to the builder page, as well as the setup code (at the very bottom).
 */

let edit_id_field_counter = 0;
let edited_ids = [];
let consumables_list = [];
let consu_counter = 0;

function populateBuildList() {
    const buildList = document.getElementById("build-choice");
    const savedBuilds = window.localStorage.getItem("builds") === null ? {} : JSON.parse(window.localStorage.getItem("builds"));

    for (const buildName of Object.keys(savedBuilds).sort()) {
        const buildOption = document.createElement("option");
        buildOption.setAttribute("value", buildName);
        buildList.appendChild(buildOption);
    }
}

function saveBuild() {
    if (player_build) {
        const savedBuilds = window.localStorage.getItem("builds") === null ? {} : JSON.parse(window.localStorage.getItem("builds"));
        const saveName = document.getElementById("build-name").value;
        const encodedBuild = encodeBuildLegacy(player_build);
        if ((!Object.keys(savedBuilds).includes(saveName)
                || document.getElementById("saved-error").textContent !== "") && encodedBuild !== "") {
            savedBuilds[saveName] = encodedBuild.replace("#", "");
            window.localStorage.setItem("builds", JSON.stringify(savedBuilds));

            document.getElementById("saved-error").textContent = "";
            document.getElementById("saved-build").textContent = "Build saved locally";
            
            const buildList = document.getElementById("build-choice");
            const buildOption = document.createElement("option");
            buildOption.setAttribute("value", saveName);
            buildList.appendChild(buildOption);
        } else {
            document.getElementById("saved-build").textContent = "";
            if (encodedBuild === "") {
                document.getElementById("saved-error").textContent = "Empty build";
            }
            else {
                document.getElementById("saved-error").textContent = "Exists. Overwrite?";
            }
        }
    }
}

function loadBuild() {
    let savedBuilds = window.localStorage.getItem("builds") === null ? {} : JSON.parse(window.localStorage.getItem("builds"));
    let saveName = document.getElementById("build-name").value;

    if (Object.keys(savedBuilds).includes(saveName)) { 
        // NOTE: this is broken since decodeBuild is async func.
        // Doubly broken because of versioning... lets just kill this for now
        decodeBuild(savedBuilds[saveName])
        document.getElementById("loaded-error").textContent = "";
        document.getElementById("loaded-build").textContent = "Build loaded";
    } else {
        document.getElementById("loaded-build").textContent = "";
        document.getElementById("loaded-error").textContent = "Build doesn't exist";
    }
}

function resetFields(){
    resetConsumables();
    skp_bonus.fill(0);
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
    for (let id of rolledIDs.concat(skp_order)) {
        if (idPrefixes[id]) {
            let name = idPrefixes[id].split(':')[0];
            var_stats_names.push(name);
            var_stats_map.set(id, name);
            var_stats_rev_map.set(name, id);
        }
    }
}

function get_stat_base(stat_id, build = player_build) {
    const idx = skp_order.indexOf(stat_id);
    if (idx !== -1) return build?.total_item_skillpoints[idx] || 0;
    return build?.statMap.get(stat_id) ?? 0;
}

function update_skp_bonuses() {
    const totals = [0, 0, 0, 0, 0];
    for (const row of edited_ids) {
        const idx = skp_order.indexOf(row.stat_id);
        if (idx === -1) continue;
        const val = parseInt(row.value_elem.value, 10);
        if (!isNaN(val)) totals[idx] += val - get_stat_base(row.stat_id);
    }
    for (let i = 0; i < 5; i++) {
        const diff = totals[i] - skp_bonus[i];
        if (diff === 0) continue;
        skp_bonus[i] = totals[i];
        const el = document.getElementById(skp_order[i] + '-skp');
        el.value = (parseInt(el.value, 10) || 0) + diff;
        skp_inputs[i].mark_dirty().update();
    }
}

function resetEditedIDRows(build) {
    for (const row of edited_ids) {
        if (!row.stat_id) continue;
        const base = get_stat_base(row.stat_id, build);
        row.value_elem.value = base + (row.consu_delta || 0);
        row.base_elem.textContent = "Original: " + base;
    }
    update_skp_bonuses();
}

function create_edited_stat() {
    let data = { stat_id: null, consu_delta: 0, auto_from_consu: false };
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
        if (skp_order.includes(data.stat_id)) update_skp_bonuses();
    });
    row.appendChild(trash);
    
    data.base_elem = base;

    data.stat_node = null; // the single node for this row, created once

    value.addEventListener("input", () => {
        if (skp_order.includes(data.stat_id)) update_skp_bonuses();
    });

    search_input.addEventListener("input", (event) => {
        const stat_id = var_stats_rev_map.get(search_input.value);
        if (!stat_id || !player_build) return;

        const is_skp = skp_order.includes(stat_id);
        data.stat_id = stat_id;
        value.id = stat_id;
        base.id = stat_id + '-base';
        const base_val = get_stat_base(stat_id);
        value.value = base_val + (data.consu_delta || 0);
        base.textContent = "Original: " + base_val;

        if (is_skp) {
            if (data.stat_node) {
                edit_agg_node.remove_link(data.stat_node);
                edit_input_nodes.splice(edit_input_nodes.indexOf(data.stat_node), 1);
                data.stat_node.remove_link(edit_id_output);
                const idx = edit_id_output.notify_nodes.indexOf(data.stat_node);
                if (idx !== -1) edit_id_output.notify_nodes.splice(idx, 1);
                data.stat_node = null;
                edit_agg_node.mark_dirty().update();
            }
            update_skp_bonuses();
            return;
        }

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

        edit_agg_node.mark_dirty().update();
        data.stat_node.mark_dirty().update();
    });

    document.getElementById("edit-stat-container").appendChild(row);
    edited_ids.push(data);
    init_stat_dropdown(data);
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
}

function resolveConsumable(raw) {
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

    const candidates = [];
    for (const m of trimmed.matchAll(/crafter\/#(?:cr-)?([0-9A-Za-z+-]+)/gi)) {
        candidates.push(m[1]);
    }
    for (const m of trimmed.matchAll(/(?:^|[^0-9A-Za-z+-])cr-([0-9A-Za-z+-]+)/gi)) {
        candidates.push(m[1]);
    }

    for (const b64 of candidates) {
        try {
            const craft = decodeCraft({ hash: b64 });
            const cType = craft?.statMap?.get("type");
            if (!consumableTypes.includes(cType)) continue;
            const stats = new Map();
            const dists = craft.statMap.get("rollDist");
            if (dists) {
                for (const [id, dist] of dists.entries()) {
                    const val = Math.round(pmfStats(dist).mean) || 0;
                    if (val !== 0) stats.set(id, val);
                }
            }
            return { valid: true, isCrafted: true, hash: "CR-" + b64, b64, type: cType, dedupType: cType, stats };
        } catch {
            continue;
        }
    }
    return { valid: false };
}

function renderConsumableRow(row, res, claimed_by_type, totals) {
    row.summary_elem.textContent = "";
    row.input_elem.classList.remove("is-invalid");
    if (res === null) return;
    if (!res.valid) {
        row.input_elem.classList.add("is-invalid");
        row.summary_elem.appendChild(make_elem("span", ["negative"], { textContent: "Invalid crafted hash" }));
        return;
    }
    if (res.isCrafted && row.input_elem.value !== res.hash) row.input_elem.value = res.hash;

    if (!claimed_by_type.has(res.dedupType)) claimed_by_type.set(res.dedupType, new Set());
    const claimed = claimed_by_type.get(res.dedupType);

    const type_div = make_elem("div", ["consu-type"]);
    if (res.isCrafted) {
        type_div.appendChild(make_elem("a", ["Crafted", "fw-bold", "consu-link"], {
            textContent: capitalizeFirst(res.type),
            href: "../crafter/#" + res.b64,
            target: "_blank",
        }));
    } else {
        type_div.appendChild(make_elem("span", ["Crafted", "fw-bold"], { textContent: res.type }));
    }
    row.summary_elem.appendChild(type_div);

    const stats_div = make_elem("div", ["consu-stats"]);
    if (res.stats.size === 0) {
        stats_div.appendChild(make_elem("span", ["mc-gray"], { textContent: "No rolled IDs" }));
    } else {
        let first = true;
        for (const [id, val] of res.stats.entries()) {
            const ignored = claimed.has(id);
            if (!ignored) {
                claimed.add(id);
                totals.set(id, (totals.get(id) || 0) + val);
            }
            if (!first) stats_div.appendChild(document.createTextNode(", "));
            first = false;
            const name = (idPrefixes[id] || id).split(":")[0];
            const is_good = reversedIDs.includes(id) ? val < 0 : val > 0;
            const classes = [is_good ? "positive" : "negative"];
            if (ignored) classes.push("consu-ignored");
            stats_div.appendChild(make_elem("span", classes, {
                textContent: `${val > 0 ? "+" : ""}${val}${idSuffixes[id] || ""} ${name}`,
            }));
        }
    }
    row.summary_elem.appendChild(stats_div);
}

function syncConsumables() {
    const claimed_by_type = new Map();
    const totals = new Map();
    for (const row of consumables_list) {
        renderConsumableRow(row, resolveConsumable(row.input_elem.value), claimed_by_type, totals);
    }

    if (!player_build) return;
    const seen = new Set();
    const to_remove = [];
    for (const row of edited_ids) {
        if (!row.stat_id) continue;
        const next = seen.has(row.stat_id) ? 0 : (totals.get(row.stat_id) || 0);
        seen.add(row.stat_id);
        const diff = next - (row.consu_delta || 0);
        if (diff !== 0) {
            row.value_elem.value = (parseInt(row.value_elem.value, 10) || 0) + diff;
            row.consu_delta = next;
            if (row.stat_node) row.stat_node.mark_dirty().update();
        }
        if (row.auto_from_consu && next === 0 && parseInt(row.value_elem.value, 10) === get_stat_base(row.stat_id)) {
            to_remove.push(row);
        }
    }
    for (const row of to_remove) {
        edited_ids.splice(edited_ids.indexOf(row), 1);
        row.div.remove();
        if (row.stat_node) {
            edit_agg_node.remove_link(row.stat_node);
            edit_input_nodes.splice(edit_input_nodes.indexOf(row.stat_node), 1);
            row.stat_node.remove_link(edit_id_output);
            const idx = edit_id_output.notify_nodes.indexOf(row.stat_node);
            if (idx !== -1) edit_id_output.notify_nodes.splice(idx, 1);
            edit_agg_node.mark_dirty().update();
        }
    }
    for (const [id, delta] of totals.entries()) {
        if (seen.has(id) || delta === 0 || !var_stats_map.has(id)) continue;
        const row = create_edited_stat();
        row.auto_from_consu = true;
        row.consu_delta = delta;
        row.input_elem.value = var_stats_map.get(id);
        row.input_elem.dispatchEvent(new Event("input"));
    }
    update_skp_bonuses();
}

function move_consumable(entry, delta) {
    const old_idx = consumables_list.indexOf(entry);
    const new_idx = old_idx + delta;
    if (old_idx === -1 || new_idx < 0 || new_idx >= consumables_list.length) return;
    consumables_list.splice(old_idx, 1);
    consumables_list.splice(new_idx, 0, entry);
    document.getElementById("consumable-container").append(...consumables_list.map(e => e.div));
    syncConsumables();
}

function create_consumable() {
    const entry = {};
    const row = make_elem("div", ["consumable-row"]);
    entry.div = row;

    const top = make_elem("div", ["d-flex", "align-items-center", "gap-1"]);
    const up_btn = make_elem("button", ["consu-move-btn", "consu-move-up"], { type: "button", title: "Move up" });
    up_btn.appendChild(make_elem("img", [], { src: "../media/icons/triangle.svg" }));
    up_btn.addEventListener("click", () => move_consumable(entry, -1));

    const down_btn = make_elem("button", ["consu-move-btn", "consu-move-down"], { type: "button", title: "Move down" });
    down_btn.appendChild(make_elem("img", [], { src: "../media/icons/triangle.svg" }));
    down_btn.addEventListener("click", () => move_consumable(entry, 1));

    const input = make_elem("input",
        ["border-dark", "text-light", "dark-5", "rounded", "scaled-font", "form-control", "form-control-sm"],
        { id: "consumable-input-" + consu_counter++, type: "text", placeholder: "Consumable hash (CR-....) / crafter link" }
    );
    entry.input_elem = input;

    const trash = make_elem("img", ["m-0", "p-0"], {
        src: "../media/icons/trash.svg",
        style: "height: 1.75rem; cursor: pointer;",
    });
    trash.addEventListener("click", () => {
        consumables_list.splice(consumables_list.indexOf(entry), 1);
        row.remove();
        syncConsumables();
    });

    const summary = make_elem("div", ["consu-summary"]);
    entry.summary_elem = summary;
    input.addEventListener("input", syncConsumables);

    top.append(up_btn, down_btn, input, trash);
    row.append(top, summary);
    document.getElementById("consumable-container").appendChild(row);
    consumables_list.push(entry);
    init_stat_dropdown(entry, Array.from(consumable_aliases.keys()), false, "Crafted", (selected) => {
        const aliasVal = consumable_aliases.get(selected);
        return typeof aliasVal === "string" ? aliasVal : selected;
    });
    input.onclick = () => { if (!input.value) entry.autoComplete?.start(); };
    input.focus();
    return entry;
}

function resetConsumables() {
    consumables_list = [];
    const container = document.getElementById("consumable-container");
    if (container) container.textContent = "";
    syncConsumables();
}

window.onerror = function(message, source, lineno, colno, error) {
    document.getElementById('err-box').textContent = message;
    document.getElementById('stack-box').textContent = error.stack;
};

(async function() {
    await init();
})();
