const file_input  = document.getElementById("file");
const preview = document.getElementById("preview");
const recognize_button = document.getElementById("recognize_button");
const filename_text  = document.getElementById("filename_text");
const result = document.getElementById("result");
const breeds_list = document.getElementById("breeds_list");
const error_text = document.getElementById("error");
const upload_box = document.querySelector(".upload_box");
const again_button = document.getElementById("again_button");
const intro = document.querySelector(".breed_recognition");
let last_result = null;
let breeds_info_cache = null;
const breed_details = document.getElementById("breed_details");
const breed_details_title = document.getElementById("breed_details_title");
const breed_similar_text = document.getElementById("breed_similar_text");
const breed_random_fact = document.getElementById("breed_random_fact");
const breed_disclaimer = document.getElementById("breed_disclaimer");

function load_breeds_info() {
    if (breeds_info_cache) {
        return Promise.resolve(breeds_info_cache);
    }
    return fetch("/api/breeds-info")
        .then(function (response) {
            if (!response.ok) return null;
            return response.json();
        })
        .then(function (json) {
            breeds_info_cache = json;
            return json;
        })
        .catch(function () {
            return null;
        });
}

function find_breed_entry(info_data, breed_label) {
    if (!info_data || !Array.isArray(info_data.breeds) || !breed_label) return null;
    const normalized = breed_label.trim().toLowerCase();
    return info_data.breeds.find(function (item) {
        const id_match = (item.id || "").toLowerCase() === normalized ||
            (item.id || "").replace(/_/g, " ").toLowerCase() === normalized;
        const en_match = (item.name_en || "").toLowerCase() === normalized;
        const pl_match = (item.name_pl || "").toLowerCase() === normalized;
        return id_match || en_match || pl_match;
    }) || null;
}

function render_breed_details(top_breed) {
    if (!breed_details || !top_breed) return;

    load_breeds_info().then(function (info_data) {
        const entry = find_breed_entry(info_data, top_breed.breed_result);
        if (!entry) {
            breed_details.classList.add("hidden");
            return;
        }

        breed_details_title.textContent = `${entry.name_pl} (${entry.name_en})`;

        if (Array.isArray(entry.similar_breeds) && entry.similar_breeds.length > 0) {
            breed_similar_text.textContent = `Podobne rasy pod względem wyglądu: ${entry.similar_breeds.join(", ")}.`;
            breed_similar_text.classList.remove("hidden");
        } else {
            breed_similar_text.classList.add("hidden");
        }

        if (Array.isArray(entry.facts) && entry.facts.length > 0) {
            const random_index = Math.floor(Math.random() * entry.facts.length);
            breed_random_fact.textContent = entry.facts[random_index];
            breed_random_fact.parentElement.classList.remove("hidden");
        } else {
            breed_random_fact.parentElement.classList.add("hidden");
        }

        if (info_data.data_disclaimer) {
            const sim_note = info_data.data_disclaimer.similar_breeds_note || "";
            const life_note = info_data.data_disclaimer.lifespan_note || "";
            breed_disclaimer.innerHTML = [
                sim_note ? `<span>${sim_note}</span>` : "",
                life_note ? `<span>${life_note}</span>` : ""
            ].filter(Boolean).join("<br>");
        }

        breed_details.classList.remove("hidden");
    });
}

const confidence_notice = document.getElementById("confidence_notice");
const confidence_notice_text = document.getElementById("confidence_notice_text");

function render_confidence_notice(top3) {
    if (!confidence_notice || !confidence_notice_text || !Array.isArray(top3) || top3.length === 0) {
        return;
    }

    const p1 = Math.round((top3[0].probability || 0) * 100);
    const p2 = top3.length > 1 ? Math.round((top3[1].probability || 0) * 100) : 0;
    const diff = top3.length > 1 ? (p1 - p2) : 100;

    const is_close_call = top3.length > 1 && diff < 12;
    const is_low_confidence = p1 < 55;

    if (is_close_call || is_low_confidence) {
        let reason = "";
        if (is_close_call && is_low_confidence) {
            reason = `Model rozpoznał rasę z <strong>${p1}%</strong> pewności, a kolejny wynik jest bardzo zbliżony (<strong>${p2}%</strong>).`;
        } else if (is_close_call) {
            reason = `Model rozpoznał rasę z <strong>${p1}%</strong> pewności, ale różnica względem drugiego wyniku (<strong>${p2}%</strong>) jest niewielka.`;
        } else {
            reason = `Model rozpoznał rasę z <strong>${p1}%</strong> pewności — wynik może być niejednoznaczny.`;
        }

        confidence_notice_text.innerHTML =
            `${reason} Jeśli chcesz, aby model dokładniej rozpoznał kota, spróbuj przesłać wyraźniejsze zdjęcie w dobrym świetle, bez przeszkód zasłaniających sylwetkę lub pyszczek (np. kocy, mebli czy innych obiektów). Przy niejednoznacznym ujęciu lub rasie spoza bazy klasyfikacja oraz mapa wyjaśnienia mogą być mniej trafne.`;

        confidence_notice.classList.remove("hidden");
    } else {
        confidence_notice_text.innerHTML = "";
        confidence_notice.classList.add("hidden");
    }
}

const xai_descriptions = {
    gradcam: "Mapa ciepła pokazuje, które fragmenty zdjęcia miały największy wpływ na decyzję modelu. Im cieplejszy kolor, tym większy wpływ.",
    lime: "Zaznaczone obszary to fragmenty zdjęcia, które najbardziej przemawiały za wskazaną rasą."
};



function send_to_backend(image) {
    const form_data = new FormData();
    form_data.append("image", image);

    return fetch("/predict", {
        method: "POST",
        body: form_data
    }).then(function (response) {
        if (!response.ok) {
            return response.json().then(function (error) {
                throw new Error(error.detail || "Błąd serwera");
            });
        }
        return response.json();
    });
}


file_input.addEventListener("change", function () {
    const selected_image = file_input.files[0];
    if (!selected_image) return;

    preview.src = URL.createObjectURL(selected_image);
    preview.classList.remove("hidden");
    recognize_button.disabled = false;
    filename_text.textContent = selected_image.name;
});



recognize_button.addEventListener("click", function () {
    recognize_button.disabled = true;
    recognize_button.textContent = "Rozpoznaję...";
    error_text.classList.add("hidden");

    send_to_backend(file_input.files[0])
    
        .then(function (data) {
            show_result(data);
        })
        .catch(function (error) {
            error_text.textContent = "Nie udało się rozpoznać zdjęcia: " + error.message;
            error_text.classList.remove("hidden");
        })
        .finally(function () {
            recognize_button.disabled = false;
            recognize_button.textContent = "Rozpoznaj";
        });
});


function show_result(data) {
    last_result = data;
    breeds_list.innerHTML = "";

    for (const breed of data.top3) {
    const percent = Math.round(breed.probability * 100);

        breeds_list.innerHTML += `
            <div class="breed">
                <p>${breed.breed_result} – ${percent}%</p>
                <div class="bar_background">
                    <div class="bar" style="width: ${percent}%"></div>
                </div>
            </div>`;
    }

    document.getElementById("img_orginal").src = preview.src;
    show_xai("gradcam");

    result.classList.remove("hidden");
    upload_box.classList.add("hidden");
    intro.classList.add("hidden");

    if (Array.isArray(data.top3) && data.top3.length > 0) {
        render_breed_details(data.top3[0]);
        render_confidence_notice(data.top3);
    }
}

function show_xai(name) {
    document.getElementById("img_xai").src = last_result[name];
    document.getElementById("xai_title").textContent = (name === "gradcam") ? "Grad-CAM" : "LIME";
    document.getElementById("xai_text").textContent = xai_descriptions[name];
    document.getElementById("gradcam_button").classList.toggle("active", name === "gradcam");
    document.getElementById("lime_button").classList.toggle("active", name === "lime");
}

document.getElementById("gradcam_button").addEventListener("click", function () {
    show_xai("gradcam");
});

document.getElementById("lime_button").addEventListener("click", function () {
    show_xai("lime");
});

function download_image(url, filename) {
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
}

function load_image(src) {
    return new Promise(function (resolve, reject) {
        const img = new Image();
        img.onload = function () { resolve(img); };
        img.onerror = reject;
        img.src = src;
    });
}

document.getElementById("download_gradcam").addEventListener("click", function () {
    download_image(last_result.gradcam, "gradcam.png");
});

document.getElementById("download_lime").addEventListener("click", function () {
    download_image(last_result.lime, "lime.png");
});

document.getElementById("download_all").addEventListener("click", function () {
    Promise.all([
        load_image(preview.src),
        load_image(last_result.gradcam),
        load_image(last_result.lime)
    ]).then(function (images) {
        const img_width = 400;
        const gap = 20;
        const names = ["Oryginał", "Grad-CAM", "LIME"];

        const heights = images.map(function (img) {
            return img.height * img_width / img.width;
        });
        const max_height = Math.max(...heights);

        const labels_y = 30 + last_result.top3.length * 30 + 45;
        const canvas = document.createElement("canvas");
        canvas.width = 3 * img_width + 4 * gap;
        canvas.height = labels_y + 15 + max_height + gap;

        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#0f171a";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#CCD9D6";

        ctx.font = "22px sans-serif";
        ctx.fillText("Wynik:", gap, 30);

        ctx.font = "20px sans-serif";
        last_result.top3.forEach(function (breed, i) {
            const percent = Math.round(breed.probability * 100);

            ctx.fillText(
                breed.breed_result + " – " + percent + "%",
                gap,
                65 + i * 30
            );
        });

        ctx.textAlign = "center";
        images.forEach(function (img, i) {
            const x = gap + i * (img_width + gap);
            ctx.fillText(names[i], x + img_width / 2, labels_y);
            ctx.drawImage(img, x, labels_y + 15, img_width, heights[i]);
        });

        download_image(canvas.toDataURL("image/png"), "wynik.png");
    });
});

again_button.addEventListener("click", function () {
    file_input.value = "";
    preview.classList.add("hidden");
    filename_text.textContent = "Nie wybrano pliku";
    recognize_button.disabled = true;

    result.classList.add("hidden");
    upload_box.classList.remove("hidden");
    intro.classList.remove("hidden");

    if (confidence_notice && confidence_notice_text) {
        confidence_notice_text.innerHTML = "";
        confidence_notice.classList.add("hidden");
    }
});