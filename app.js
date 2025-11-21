import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm';

const supabase = createClient(
    'https://fxpaqqpddrcunxcwnjgk.supabase.co',
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ4cGFxcXBkZHJjdW54Y3duamdrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTk3MDAwNzcsImV4cCI6MjA3NTI3NjA3N30.BlCa7aLn9XneDhElnCtwR8YuuxGvTR_8bc2aAkivmcQ'
);

let iconsList = [];

let editDealIcons = {
    0: [],
    1: [],
    2: [],
    3: [],
    4: [],
    5: [],
    6: []
};

let editSpecialBlocks = []; 

async function loadIcons() {
    const { data, error } = await supabase
        .from("icons")
        .select("*")
        .order("icon_name");

    if (error) {
        console.error("Error loading icons", error);
        return;
    }

    iconsList = data;
};

const dispensarySelect = document.getElementById("dispensarySelect");
const editStatus = document.getElementById("editStatus");
const saveBtn = document.getElementById("saveBtn");

saveBtn.addEventListener("click", handleSave);



async function loadDispensaries() {
    const { data, error } = await supabase
    .from("dispensaries")
    .select("disp_id, disp_name")
    .order("disp_name", { ascending: true });

    if (error) {
        console.error("Error loading dispensaries:", error);
        editStatus.textContent = "❌ Failed to load dispensaries.";
        return;
    }

    // Clear the dropdown
    dispensarySelect.innerHTML = `<option value="">-- Select a dispensary --</option>`;

    // Populate options
    data.forEach(d => {
        const option = document.createElement("option");
        option.value = d.disp_id;
        option.textContent = d.disp_name;
        dispensarySelect.appendChild(option);
    });
}

await loadIcons();

loadDispensaries();

dispensarySelect.addEventListener("change", handleDispensarySelect);

async function handleDispensarySelect() {
    const disp_id = dispensarySelect.value;

    if (!disp_id) {
        editStatus.textContent = "";
        disableAllEditSections();
        return;
    }

    editStatus.textContent = "Loading data...";
    await loadSelectedDispensaryData(disp_id);
};

function disableAllEditSections() {
    document.getElementById("editDispDetails").disabled = true;
    document.getElementById("editDealsDetails").disabled = true;
    document.getElementById("editHoursDetails").disabled = true;
    document.getElementById("editSpecialsDetails").disabled = true;
    document.getElementById("saveBtn").disabled = true;
}

async function loadSelectedDispensaryData(disp_id) {

    // ============================================================
    // ONE Supabase query to load all related data
    // ============================================================
  
    const { data, error } = await supabase
        .from("dispensaries")
        .select(`
        disp_id,
        disp_name,
        disp_address,
        disp_city,
        disp_state,
        disp_lat,
        disp_long,
        disp_region,

        hours:hours(*),

        daily_deals:daily_deals(
            deal_id,
            deal_name,
            deal_description,
            day_of_week,
            deal_icons:deal_icons(
            icon_id
            )
        ),

        specials:specials(
            special_id,
            special_name,
            special_description,
            start_date,
            end_date,
            special_icons:special_icons(
            icon_id
            )
        )
        `)
        .eq("disp_id", disp_id)
        .single();

    if (error) {
        console.error(error);
        editStatus.textContent = "❌ Failed to load dispensary data.";
        return;
    }

    // ============================================================
    // Save result 
    // ============================================================
    window.currentDisp = data;

    // Enable editing UI
    enableEditSections();

    

    // Populate UI fields 
    populateDispensaryFields(data);
    buildHoursUI();
    populateHoursFields(data.hours);
    buildDailyDealsUI();
    populateDailyDeals(data.daily_deals);
    attachEditDealIconHandlers();
    populateSpecials(data.specials);

    editStatus.textContent = "Data loaded.";
    
};

function enableEditSections() {
    document.getElementById("editDispDetails").disabled = false;
    document.getElementById("editDealsDetails").disabled = false;
    document.getElementById("editHoursDetails").disabled = false;
    document.getElementById("editSpecialsDetails").disabled = false;
    document.getElementById("saveBtn").disabled = false;
};

const days = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday"
];

function buildHoursUI() {
    const container = document.getElementById("editHoursSection");
    container.innerHTML = ""; // clear previous contents

    for (let i = 0; i < 7; i++) {
        const div = document.createElement("div");
        div.classList.add("deal-block");  // reuse same styling
        
        div.innerHTML = `
        <h3>${days[i]}</h3>

        <label>Open:</label>
        <input id="edit_hour_open_${i}" type="time">

        <label>Close:</label>
        <input id="edit_hour_close_${i}" type="time">
        `;

        container.appendChild(div);
    }
};

function buildDailyDealsUI() {
    const container = document.getElementById("editDailyDealsSection");
    container.innerHTML = "";

    for (let i = 0; i < 7; i++) {
        const div = document.createElement("div");
        div.classList.add("deal-block");

        div.innerHTML = `
        <h3>${days[i]}</h3>
        
        <input id="edit_deal_name_${i}" placeholder="Deal Name">
        <textarea id="edit_deal_desc_${i}" placeholder="Deal Description"></textarea>

        <label>Icons:</label>
        <select id="edit_iconDropdown_${i}">
            <option value="">-- Select icon --</option>
            ${iconsList.map(icon => `
            <option value="${icon.icon_id}">${icon.icon_emoji || ''} ${icon.icon_name}</option>
            `).join("")}
        </select>

        <div id="edit_selectedIcons_${i}" class="selectedIcons"></div>
        `;

        container.appendChild(div);
    };
};

function buildSpecialsUI() {

    const container = document.getElementById("editSpecialsSection");
    container.innerHTML = ""; // clear everything

    editSpecialBlocks = [];   // reset tracking
};

function addSpecialBlock(special = null) {
    const container = document.getElementById("editSpecialsSection");

    const blockIndex = editSpecialBlocks.length;

    const div = document.createElement("div");
    div.classList.add("deal-block");

    div.innerHTML = `
        <h3>Special</h3>

        <input id="edit_special_name_${blockIndex}" placeholder="Special Name">
        <textarea id="edit_special_desc_${blockIndex}" placeholder="Special Description"></textarea>

        <label>Start Date:</label>
        <input id="edit_special_start_${blockIndex}" type="date">

        <label>End Date:</label>
        <input id="edit_special_end_${blockIndex}" type="date">

        <label>Icons:</label>
        <select id="edit_special_iconDropdown_${blockIndex}">
        <option value="">-- Select icon --</option>
        ${iconsList.map(icon => `
            <option value="${icon.icon_id}">
            ${icon.icon_emoji || ''} ${icon.icon_name}
            </option>
        `).join("")}
        </select>

        <div id="edit_special_selectedIcons_${blockIndex}" class="selectedIcons"></div>

        <button class="deleteSpecialBtn" data-index="${blockIndex}">Delete Special</button>
    `;

    container.appendChild(div);

    // Track this special
    editSpecialBlocks.push({
        special_id: special ? special.special_id : null,
        icons: []
    });

    // Prefill if this special exists
    if (special) {
        document.getElementById(`edit_special_name_${blockIndex}`).value = special.special_name || "";
        document.getElementById(`edit_special_desc_${blockIndex}`).value = special.special_description || "";
        document.getElementById(`edit_special_start_${blockIndex}`).value = special.start_date || "";
        document.getElementById(`edit_special_end_${blockIndex}`).value = special.end_date || "";
    };

    // Populate icons if existing
    const tagsEl = document.getElementById(`edit_special_selectedIcons_${blockIndex}`);

    if (special && special.special_icons) {
        special.special_icons.forEach(iconRow => {
            const iconId = iconRow.icon_id;
            const iconInfo = iconsList.find(x => x.icon_id === iconId);
            if (!iconInfo) return;

            editSpecialBlocks[blockIndex].icons.push(iconId);

            const tag = document.createElement("div");
            tag.classList.add("icon-tag");
            tag.textContent = `${iconInfo.icon_emoji || ''} ${iconInfo.icon_name}`;
            tag.dataset.id = iconId;
            tag.title = "Click to remove";

            tagsEl.appendChild(tag);
        });
    };

    // Attach icon behavior
    attachSpecialIconHandlers(blockIndex);

    // Attach delete button behavior
    const deleteBtn = div.querySelector(".deleteSpecialBtn");
    deleteBtn.addEventListener("click", () => {
        div.remove();
        editSpecialBlocks[blockIndex].deleted = true;
    });
};

document.getElementById("addSpecialBtn").addEventListener("click", () => {
    addSpecialBlock(null);
});




function populateDailyDeals(dealsArray) {

    // Build lookup by day_of_week
    const map = {};
    dealsArray.forEach(d => {
        map[d.day_of_week] = d;
    });

    for (let i = 0; i < 7; i++) {

        const nameEl = document.getElementById(`edit_deal_name_${i}`);
        const descEl = document.getElementById(`edit_deal_desc_${i}`);
        const tagsEl = document.getElementById(`edit_selectedIcons_${i}`);

        // Clear tags
        tagsEl.innerHTML = "";
        editDealIcons[i] = [];

        if (map[i]) {
            const deal = map[i];

            nameEl.value = deal.deal_name || "";
            descEl.value = deal.deal_description || "";

            // Now populate icons
            if (deal.deal_icons && deal.deal_icons.length > 0) {

                deal.deal_icons.forEach(iconRow => {
                    const iconId = iconRow.icon_id;
                    const iconInfo = iconsList.find(x => x.icon_id === iconId);

                    if (iconInfo) {
                        editDealIcons[i].push(iconId);

                        // Build icon tag
                        const tag = document.createElement("div");
                        tag.classList.add("icon-tag");
                        tag.textContent = `${iconInfo.icon_emoji || ''} ${iconInfo.icon_name}`;
                        tag.dataset.id = iconId;
                        tag.title = "Click to remove";

                        tagsEl.appendChild(tag);
                    };
                });
            };
        } else {
        // No deal for this day
        nameEl.value = "";
        descEl.value = "";
        };
    };
};



function populateDispensaryFields(data) {
    document.getElementById("edit_disp_name").value = data.disp_name || "";
    document.getElementById("edit_disp_address").value = data.disp_address || "";
    document.getElementById("edit_disp_city").value = data.disp_city || "";
    document.getElementById("edit_disp_state").value = data.disp_state || "";
    document.getElementById("edit_disp_lat").value = data.disp_lat ?? "";
    document.getElementById("edit_disp_long").value = data.disp_long ?? "";
    document.getElementById("edit_disp_region").value = data.disp_region || "";
};

function populateHoursFields(hoursArray) {
    // hoursArray might be empty or missing some days

    // Make a lookup by day_of_week
    const map = {};
    hoursArray.forEach(h => {
        map[h.day_of_week] = h; 
    });

    for (let i = 0; i < 7; i++) {
        const openEl = document.getElementById(`edit_hour_open_${i}`);
        const closeEl = document.getElementById(`edit_hour_close_${i}`);

        if (map[i]) {
        openEl.value = map[i].hour_open || "";
        closeEl.value = map[i].hour_close || "";
        } else {
        openEl.value = "";
        closeEl.value = "";
        }
    }
};

function populateSpecials(specialsArray) {
    buildSpecialsUI();

    if (!specialsArray || specialsArray.length === 0) {
      return; // no specials → blank area
    }

    specialsArray.forEach(special => addSpecialBlock(special));
};


function attachEditDealIconHandlers() {
    for (let i = 0; i < 7; i++) {
        const dropdown = document.getElementById(`edit_iconDropdown_${i}`);
        const tagsEl = document.getElementById(`edit_selectedIcons_${i}`);

        dropdown.addEventListener("change", () => {
            const iconId = parseInt(dropdown.value);
            const label = dropdown.options[dropdown.selectedIndex].text;

            if (!iconId) {
                dropdown.value = "";
                return;
            }

            if (!editDealIcons[i].includes(iconId)) {
                editDealIcons[i].push(iconId);

                const tag = document.createElement("div");
                tag.classList.add("icon-tag");
                tag.textContent = label;
                tag.dataset.id = iconId;
                tag.title = "Click to remove";

                tagsEl.appendChild(tag);
            }

            dropdown.value = "";
        });

        tagsEl.addEventListener("click", e => {
        if (e.target.classList.contains("icon-tag")) {
            const id = parseInt(e.target.dataset.id);
            editDealIcons[i] = editDealIcons[i].filter(x => x !== id);
            e.target.remove();
        };
        });
    };
};

function attachSpecialIconHandlers(index) {
    const dropdown = document.getElementById(`edit_special_iconDropdown_${index}`);
    const tagsEl = document.getElementById(`edit_special_selectedIcons_${index}`);

    dropdown.addEventListener("change", () => {
        const iconId = parseInt(dropdown.value);
        const label = dropdown.options[dropdown.selectedIndex].text;
    
        if (!iconId) {
            dropdown.value = "";
            return;
        }
    
        if (!editSpecialBlocks[index].icons.includes(iconId)) {
            editSpecialBlocks[index].icons.push(iconId);
    
            const tag = document.createElement("div");
            tag.classList.add("icon-tag");
            tag.textContent = label;
            tag.dataset.id = iconId;
            tag.title = "Click to remove";
    
            tagsEl.appendChild(tag);
        }
    
        dropdown.value = "";
    });

    // remove icon
    tagsEl.addEventListener("click", (e) => {
        if (e.target.classList.contains("icon-tag")) {
            const id = parseInt(e.target.dataset.id);
            editSpecialBlocks[index].icons = editSpecialBlocks[index].icons.filter(x => x !== id);
            e.target.remove();
        }
    });
};


async function handleSave() {
    editStatus.textContent = "Saving changes...";

    try {
        const disp_id = parseInt(dispensarySelect.value);
        
        // Run each save step here (we'll fill these in step-by-step)
        
        const updatedDisp = {
            disp_name: document.getElementById("edit_disp_name").value.trim(),
            disp_address: document.getElementById("edit_disp_address").value.trim(),
            disp_city: document.getElementById("edit_disp_city").value.trim(),
            disp_state: document.getElementById("edit_disp_state").value.trim(),
            disp_lat: parseFloat(document.getElementById("edit_disp_lat").value),
            disp_long: parseFloat(document.getElementById("edit_disp_long").value),
            disp_region: document.getElementById("edit_disp_region").value
        };
        
        const { error: dispUpdateError } = await supabase
            .from("dispensaries")
            .update(updatedDisp)
            .eq("disp_id", disp_id);
        
        if (dispUpdateError) throw dispUpdateError;

        // ==========================================
    // 5.2 — Save Hours (Insert / Update / Delete)
    // ==========================================

    // Map existing hours by day_of_week for fast lookup
    const existingHours = {};
    (window.currentDisp.hours || []).forEach(h => {
    existingHours[h.day_of_week] = h;
    });

    for (let day = 0; day < 7; day++) {
        const openEl = document.getElementById(`edit_hour_open_${day}`);
        const closeEl = document.getElementById(`edit_hour_close_${day}`);

        const hour_open = openEl.value.trim();
        const hour_close = closeEl.value.trim();

        const existing = existingHours[day];

        // Case 1: No hours entered → delete if exists
        if (!hour_open && !hour_close) {
            if (existing) {
            const { error: delErr } = await supabase
                .from("hours")
                .delete()
                .eq("hour_id", existing.hour_id);

            if (delErr) throw delErr;
            }
            continue;
        }

        // Case 2: Update if exists
        if (existing) {
            const { error: updErr } = await supabase
            .from("hours")
            .update({
                hour_open,
                hour_close
            })
            .eq("hour_id", existing.hour_id);

            if (updErr) throw updErr;
            continue;
        }

        // Case 3: Insert if new row
        const { error: insErr } = await supabase
            .from("hours")
            .insert({
            disp_id,
            day_of_week: day,
            hour_open,
            hour_close
            });

        if (insErr) throw insErr;
    };

    // ==========================================
    // 5.3 — Save Daily Deals (Insert / Update / Delete)
    // ==========================================

    // Map existing deals by day_of_week for quick lookup
    const existingDeals = {};
    (window.currentDisp.daily_deals || []).forEach(d => {
        existingDeals[d.day_of_week] = d;
    });

    for (let day = 0; day < 7; day++) {

        const name = document.getElementById(`edit_deal_name_${day}`).value.trim();
        const desc = document.getElementById(`edit_deal_desc_${day}`).value.trim();

        const existing = existingDeals[day];

        // Case 1: If no data entered → delete existing deal (and icons)
        if (!name && !desc) {
            if (existing) {
            // Delete icons first
            const { error: delIconsErr } = await supabase
                .from("deal_icons")
                .delete()
                .eq("deal_id", existing.deal_id);

            if (delIconsErr) throw delIconsErr;

            // Delete the deal row
            const { error: delDealErr } = await supabase
                .from("daily_deals")
                .delete()
                .eq("deal_id", existing.deal_id);

            if (delDealErr) throw delDealErr;
            }

            continue; // Move to next day
        }

        // Case 2: Update existing deal
        if (existing) {
            const { error: updErr } = await supabase
            .from("daily_deals")
            .update({
                deal_name: name,
                deal_description: desc
            })
            .eq("deal_id", existing.deal_id);

            if (updErr) throw updErr;

            // Save updated deal ID for use in Step 5.4 (icons)
            existingDeals[day].deal_id = existing.deal_id;

            continue;
        }

        // Case 3: Insert new deal
        const { data: newDeal, error: insErr } = await supabase
            .from("daily_deals")
            .insert({
            deal_name: name,
            deal_description: desc,
            disp_id,
            day_of_week: day
            })
            .select("deal_id")
            .single();

        if (insErr) throw insErr;

        // Save for icon updates later
        existingDeals[day] = { deal_id: newDeal.deal_id };
    };

    // ==========================================
    // 5.4 — Save Deal Icons (Delete + Insert)
    // ==========================================

    for (let day = 0; day < 7; day++) {
        const deal = existingDeals[day];
    
        // If there's no deal row for this day, skip
        if (!deal || !deal.deal_id) continue;
    
        const deal_id = deal.deal_id;
        const icons = editDealIcons[day] || [];
    
        // Delete all existing icons for this deal
        const { error: delErr } = await supabase
            .from("deal_icons")
            .delete()
            .eq("deal_id", deal_id);
    
        if (delErr) throw delErr;
    
        // Insert new icons
        if (icons.length > 0) {
            const rowsToInsert = icons.map(icon_id => ({ deal_id, icon_id }));
        
            const { error: insErr } = await supabase
                .from("deal_icons")
                .insert(rowsToInsert);
        
            if (insErr) throw insErr;
        };
    };

    // ==========================================
    // 5.5 — Save Specials (Insert / Update / Delete)
    // ==========================================

    for (let i = 0; i < editSpecialBlocks.length; i++) {
        const block = editSpecialBlocks[i];
    
        // Skip blocks that were deleted
        if (block.deleted) {
            if (block.special_id) {
                const { error: delErr } = await supabase
                .from("specials")
                .delete()
                .eq("special_id", block.special_id);
        
                if (delErr) throw delErr;
            }
            continue;
        }
    
        // Read the UI fields for this block
        const name = document.getElementById(`edit_special_name_${i}`).value.trim();
        const desc = document.getElementById(`edit_special_desc_${i}`).value.trim();
        const start_date = document.getElementById(`edit_special_start_${i}`).value.trim();
        const end_date = document.getElementById(`edit_special_end_${i}`).value.trim();
    
        const hasData = name || desc || start_date || end_date;
    
        // If no data entered → skip (this allows empty "new" blocks to do nothing)
        if (!hasData) continue;
    
        // Case 1: Update existing special
        if (block.special_id) {
            const { error: updErr } = await supabase
                .from("specials")
                .update({
                special_name: name,
                special_description: desc,
                start_date,
                end_date
                })
                .eq("special_id", block.special_id);
        
            if (updErr) throw updErr;
        
            continue;
        }
    
        // Case 2: Insert NEW special
        const { data: newSpecial, error: insErr } = await supabase
            .from("specials")
            .insert({
                disp_id,
                special_name: name,
                special_description: desc,
                start_date,
                end_date
            })
            .select("special_id")
            .single();
    
        if (insErr) throw insErr;
    
        // Store the new special_id back into our block
        block.special_id = newSpecial.special_id;
    };

    // ==========================================
    // 5.6 — Save Special Icons (Delete + Insert)
    // ==========================================

    for (let i = 0; i < editSpecialBlocks.length; i++) {
        const block = editSpecialBlocks[i];
    
        // Skip blocks marked deleted or not saved yet
        if (block.deleted || !block.special_id) continue;
    
        const special_id = block.special_id;
        const icons = block.icons || [];
    
        // Delete all existing icons for this special
        const { error: delErr } = await supabase
            .from("special_icons")
            .delete()
            .eq("special_id", special_id);
    
        if (delErr) throw delErr;
    
        // Insert updated icons
        if (icons.length > 0) {
            const rowsToInsert = icons.map(icon_id => ({
                special_id,
                icon_id
            }));
        
            const { error: insErr } = await supabase
                .from("special_icons")
                .insert(rowsToInsert);
        
            if (insErr) throw insErr;
        }
    }
    
    // ==========================================
    // 5.7 — Refresh UI After Save
    // ==========================================

    // Re-fetch fresh data from Supabase
    await loadSelectedDispensaryData(disp_id);

    // Give final confirmation
    editStatus.textContent = "✔ Changes saved and reloaded.";

    } catch (err) {
        console.error(err);
        editStatus.textContent = "❌ Error saving data: " + err.message;
    };

    

};