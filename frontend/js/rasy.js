(function () {
    const breed_grid = document.querySelector(".breed_grid");
    const intro_section = document.querySelector(".breed_text");
    if (!breed_grid) return;

    function normalize_name(text) {
        return (text || "").replace(/_/g, " ").trim().toLowerCase();
    }

    function match_breed(card, breeds_list) {
        const img = card.querySelector("img");
        const heading = card.querySelector(".breed_desc h2");
        const img_src = img ? img.getAttribute("src") || "" : "";
        const file_match = img_src.match(/\/([^/]+)\.[^.]+$/);
        const file_id = file_match ? file_match[1] : "";
        const heading_text = heading ? heading.textContent : "";

        return breeds_list.find(function (breed) {
            return normalize_name(breed.id) === normalize_name(file_id) ||
                normalize_name(breed.name_en) === normalize_name(heading_text) ||
                normalize_name(breed.name_pl) === normalize_name(heading_text);
        }) || null;
    }

    fetch("/api/breeds-info")
        .then(function (response) {
            if (!response.ok) return null;
            return response.json();
        })
        .then(function (data) {
            if (!data) return;

            if (data.data_disclaimer && intro_section) {
                const note_box = document.createElement("div");
                note_box.className = "breeds_data_note";
                note_box.innerHTML = `
                    <p>${data.data_disclaimer.similar_breeds_note || ""}</p>
                    <p>${data.data_disclaimer.lifespan_note || ""}</p>
                `;
                intro_section.appendChild(note_box);
            }

            if (!Array.isArray(data.breeds)) return;

            const cards = breed_grid.querySelectorAll("li.breed");
            cards.forEach(function (card) {
                const breed_data = match_breed(card, data.breeds);
                const desc_box = card.querySelector(".breed_desc");
                if (!breed_data || !desc_box) return;

                if (Array.isArray(breed_data.similar_breeds) && breed_data.similar_breeds.length > 0) {
                    const sim_p = document.createElement("p");
                    sim_p.className = "breed_similar";
                    sim_p.innerHTML = `<strong>Podobne rasy:</strong> ${breed_data.similar_breeds.join(", ")}`;
                    desc_box.appendChild(sim_p);
                }

                if ((Array.isArray(breed_data.facts) && breed_data.facts.length > 0) ||
                    (Array.isArray(breed_data.sources) && breed_data.sources.length > 0)) {

                    const more_btn = document.createElement("button");
                    more_btn.className = "breed_more";
                    more_btn.textContent = "Szczegóły";

                    const dialog = document.createElement("dialog");
                    dialog.className = "breed_dialog";

                    const title = document.createElement("h2");
                    title.textContent = card.querySelector(".breed_desc h2").textContent;
                    dialog.appendChild(title);

                    if (Array.isArray(breed_data.facts) && breed_data.facts.length > 0) {
                        const facts_title = document.createElement("h3");
                        facts_title.textContent = "Ciekawostki";
                        dialog.appendChild(facts_title);

                        const ul = document.createElement("ul");
                        ul.className = "breed_facts_list";
                        breed_data.facts.forEach(function (fact) {
                            const li = document.createElement("li");
                            li.textContent = fact;
                            ul.appendChild(li);
                        });
                        dialog.appendChild(ul);
                    }

                    if (Array.isArray(breed_data.sources) && breed_data.sources.length > 0) {
                        const src_title = document.createElement("h3");
                        src_title.textContent = "Źródła";
                        dialog.appendChild(src_title);

                        const src_ul = document.createElement("ul");
                        src_ul.className = "breed_sources_list";
                        breed_data.sources.forEach(function (src) {
                            const li = document.createElement("li");
                            const a = document.createElement("a");
                            a.href = src.url;
                            a.textContent = src.title || src.url;
                            a.target = "_blank";
                            a.rel = "noopener noreferrer";
                            li.appendChild(a);
                            src_ul.appendChild(li);
                        });
                        dialog.appendChild(src_ul);
                    }

                    const close_btn = document.createElement("button");
                    close_btn.className = "breed_close";
                    close_btn.textContent = "Zamknij";
                    close_btn.addEventListener("click", function () {
                        dialog.close();
                    });
                    dialog.appendChild(close_btn);

                    more_btn.addEventListener("click", function () {
                        dialog.showModal();
                        dialog.scrollTop = 0;
                    });

                    desc_box.appendChild(more_btn);
                    desc_box.appendChild(dialog);
                }
            });
        })
        .catch(function () {
            // W razie błędu pobierania karty pozostają w bazowej wersji HTML
        });
})();