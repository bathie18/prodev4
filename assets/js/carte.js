/* PRODEV4 - portail cartographique (Leaflet) */
(async function () {
  const P = window.PRODEV4, e = P.echapper, C = window.PRODEV4_CONFIG;

  // ---------------------------------------------------------------- styles
  const FAMILLES = {
    enseignement: { libelle: "Enseignement", couleur: "#2f6fd6", icone: "school" },
    sante: { libelle: "Santé", couleur: "#d64545", icone: "cross" },
    commerce: { libelle: "Commerces et marchés", couleur: "#d9770f", icone: "store" },
    culte: { libelle: "Lieux de culte", couleur: "#0f8a8a", icone: "landmark" },
    sport_loisir: { libelle: "Sport, loisirs, espaces verts", couleur: "#2e8b57", icone: "trees" },
    mobilier: { libelle: "Mobilier urbain", couleur: "#6b6f86", icone: "armchair" },
    securite: { libelle: "Sécurité (Qsafe)", couleur: "#5b4bc4", icone: "cctv" },
    administratif: { libelle: "Administration", couleur: "#22307F", icone: "building-2" },
    autre: { libelle: "Autres lieux", couleur: "#6b6f86", icone: "map-pin" }
  };
  const CATEGORIE_FAMILLE = { enseignement: "enseignement", sante: "sante", marche: "commerce", lieu_vie: "commerce" };
  const ICONE_TYPE = { ECOLE: "school", PHARMACIE: "pill", MARCHE: "shopping-basket", LIEU_VIE: "store" };

  // Nomenclature identique à ref.type_signalement (base PostGIS)
  let TYPES_SIG = [
    { code: "DEPOT_SAUVAGE", libelle: "Dépôt sauvage d'ordures", couleur: "#8d5524", icone: "trash-2" },
    { code: "ENCOMBRANT", libelle: "Objet encombrant sur la voie", couleur: "#b5651d", icone: "package" },
    { code: "LAMPADAIRE", libelle: "Lampadaire défectueux", couleur: "#d4a106", icone: "lightbulb-off" },
    { code: "BATIMENT_RUINE", libelle: "Bâtiment en ruine / dangereux", couleur: "#6d4c41", icone: "house" },
    { code: "INONDATION", libelle: "Eaux stagnantes / inondation", couleur: "#1e88e5", icone: "waves" },
    { code: "ASSAINISSEMENT", libelle: "Regard ou canalisation bouché(e)", couleur: "#00838f", icone: "circle-dot" },
    { code: "VOIRIE", libelle: "Nid-de-poule / voirie dégradée", couleur: "#757575", icone: "construction" },
    { code: "SECURITE", libelle: "Problème de sécurité (Qsafe)", couleur: "#c62828", icone: "shield-alert" },
    { code: "ESPACE_VERT", libelle: "Espace vert / arbre à entretenir", couleur: "#2e7d32", icone: "tree-deciduous" },
    { code: "AUTRE", libelle: "Autre", couleur: "#455a64", icone: "circle-help" }
  ];
  const typeSig = (c) => TYPES_SIG.find(t => t.code === c) || TYPES_SIG[TYPES_SIG.length - 1];

  const svg = (nom) => {
    const L_ = window.lucide;
    const cle = nom.split("-").map(s => s[0].toUpperCase() + s.slice(1)).join("");
    const def = L_ && (L_.icons[cle] || L_.icons.MapPin);
    return def ? L_.createElement(def).outerHTML : "";
  };
  const marqueur = (couleur, icone, classe = "") => L.divIcon({
    className: "", iconSize: [30, 30], iconAnchor: classe.includes("sig") ? [15, 30] : [15, 15], popupAnchor: [0, -14],
    html: `<div class="marqueur ${classe}" style="background:${couleur}">${svg(icone)}</div>`
  });

  // ---------------------------------------------------------------- carte
  const carte = L.map("carte", { zoomControl: true, minZoom: 13, maxZoom: 20 }).setView(C.CENTRE, C.ZOOM);
  const fonds = {
    plan: L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 20, maxNativeZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }),
    satellite: L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
      maxZoom: 20, maxNativeZoom: 19, attribution: "Imagerie © Esri, Maxar, Earthstar Geographics" })
  };
  fonds.plan.addTo(carte);
  document.getElementById("fonds").addEventListener("change", (ev) => {
    Object.values(fonds).forEach(f => carte.removeLayer(f));
    fonds[ev.target.value].addTo(carte).bringToBack();
  });
  L.control.scale({ imperial: false }).addTo(carte);

  document.getElementById("mode-info").innerHTML = P.connecte
    ? "Données en direct depuis la base PRODEV4."
    : "Version de démonstration : vos signalements sont enregistrés sur cet appareil uniquement. Ils seront transmis à PRODEV4 une fois la base en ligne connectée.";

  // ---------------------------------------------------------------- couches
  const COUCHES = [
    { groupe: "Territoire", id: "zone_intervention", libelle: "Périmètre PRODEV4 (U3 et U4)", symbole: "surface", couleur: "#F5C518", actif: true },
    { groupe: "Lieux du quartier", id: "equipements", libelle: "Équipements et lieux", symbole: "point", couleur: "#2f6fd6", actif: true },
    { groupe: "Vie citoyenne", id: "signalements", libelle: "Signalements des habitants", symbole: "point", couleur: "#B8235A", actif: true },
    { groupe: "Vie citoyenne", id: "evenements", libelle: "Rendez-vous de l'agenda", symbole: "point", couleur: "#22307F", actif: false },
    { groupe: "Référentiel urbain", id: "batiments", libelle: "Bâti", symbole: "surface", couleur: "#9e9ab8" },
    { groupe: "Référentiel urbain", id: "voirie", libelle: "Voirie", symbole: "ligne", couleur: "#5c5f75" },
    { groupe: "Référentiel urbain", id: "eclairage", libelle: "Poteaux et lampadaires", symbole: "point", couleur: "#d4a106" },
    { groupe: "Référentiel urbain", id: "reseaux", libelle: "Réseaux (électricité, assainissement)", symbole: "ligne", couleur: "#00838f" },
    { groupe: "Référentiel urbain", id: "transport_lignes", libelle: "Lignes de bus", symbole: "ligne", couleur: "#c2410c" },
    { groupe: "Référentiel urbain", id: "transport_arrets", libelle: "Arrêts de bus", symbole: "point", couleur: "#c2410c" },
    { groupe: "Référentiel urbain", id: "stationnement", libelle: "Parkings et garages", symbole: "point", couleur: "#455a64" },
    { groupe: "Référentiel urbain", id: "zones_inondables", libelle: "Zones inondables", symbole: "surface", couleur: "#1e88e5" }
  ];
  const calques = {};
  const lieux = [];   // index pour la recherche
  let perimetre = null;

  const popupEquip = (p) => {
    const fam = FAMILLES[p.famille || CATEGORIE_FAMILLE[p.categorie] || "autre"] || FAMILLES.autre;
    return `<h3>${e(p.nom)}</h3><p class="popup-meta">${e(p.type_libelle || p.type || fam.libelle)}</p>
      ${p.adresse ? `<p>${e(p.adresse)}</p>` : ""}${p.horaires ? `<p>Horaires : ${e(p.horaires)}</p>` : ""}
      ${p.telephone ? `<p><a href="tel:${e(p.telephone)}">${e(p.telephone)}</a></p>` : ""}`;
  };
  const popupSig = (p) => `<h3>${e(p.titre || typeSig(p.type_sig).libelle)}</h3>
      <p class="popup-meta">${e(p.reference || "")}, ${new Date(p.date_creation).toLocaleDateString("fr-FR")}</p>
      <p>${e(p.description)}</p>${p.adresse ? `<p class="popup-meta">${e(p.adresse)}</p>` : ""}
      <span class="popup-statut">${e(p.statut_libelle || p.statut)}</span>`;

  async function construire(def) {
    if (def.id === "evenements") {
      const evts = (await P.evenements()).filter(x => x.coords);
      const g = L.layerGroup(evts.map(x => {
        const m = L.marker([x.coords[1], x.coords[0]], { icon: marqueur("#22307F", "calendar-days", "evt"), title: x.titre });
        m.bindPopup(`<h3>${e(x.titre)}</h3><p class="popup-meta">${P.dateLongue(x.date_debut)}, ${P.heure(x.date_debut)}</p>
          <p>${e(x.lieu || "")}</p><p><a href="agenda.html#${x.slug}">Voir dans l'agenda</a></p>`);
        m.slug = x.slug;
        return m;
      }));
      return { calque: g, nb: evts.length };
    }
    const fc = def.id === "signalements" ? await P.signalements() : await P.couche(def.id);
    const n = fc.features.length;
    let calque;
    if (def.id === "zone_intervention") {
      calque = L.geoJSON(fc, { style: { color: "#16182B", weight: 3, fillColor: "#F5C518", fillOpacity: .18, dashArray: "8 6" }, interactive: false });
      perimetre = fc;
    } else if (def.id === "equipements") {
      calque = L.geoJSON(fc, {
        pointToLayer: (f, ll) => {
          const p = f.properties;
          const fam = FAMILLES[p.famille || CATEGORIE_FAMILLE[p.categorie] || "autre"] || FAMILLES.autre;
          const m = L.marker(ll, { icon: marqueur(fam.couleur, ICONE_TYPE[p.type_equip] || fam.icone), title: p.nom });
          lieux.push({ nom: p.nom, detail: p.type_libelle || p.type || fam.libelle, couleur: fam.couleur, couche: m });
          return m;
        },
        onEachFeature: (f, l) => l.bindPopup(popupEquip(f.properties))
      });
    } else if (def.id === "signalements") {
      calque = L.geoJSON(fc, {
        pointToLayer: (f, ll) => {
          const t = typeSig(f.properties.type_sig);
          const m = L.marker(ll, { icon: marqueur(t.couleur, t.icone, "sig"), title: t.libelle });
          lieux.push({ nom: f.properties.titre || t.libelle, detail: f.properties.reference, couleur: t.couleur, couche: m });
          return m;
        },
        onEachFeature: (f, l) => l.bindPopup(popupSig(f.properties))
      });
    } else {
      calque = L.geoJSON(fc, {
        style: () => ({ color: def.couleur, weight: def.symbole === "ligne" ? 3 : 1.5, fillOpacity: .35 }),
        pointToLayer: (f, ll) => L.circleMarker(ll, { radius: 6, color: "#fff", weight: 2, fillColor: def.couleur, fillOpacity: 1 }),
        onEachFeature: (f, l) => l.bindPopup(`<h3>${e(def.libelle)}</h3>` + Object.entries(f.properties)
          .filter(([k, v]) => v !== null && !k.startsWith("id_")).slice(0, 8)
          .map(([k, v]) => `<p class="popup-meta"><strong>${e(k.replace(/_/g, " "))}</strong> : ${e(v)}</p>`).join(""))
      });
    }
    return { calque, nb: n };
  }

  // Construction du panneau des couches
  const liste = document.getElementById("liste-couches");
  const groupes = {};
  for (const def of COUCHES) {
    if (!groupes[def.groupe]) {
      groupes[def.groupe] = document.createElement("div");
      groupes[def.groupe].className = "groupe-couches";
      groupes[def.groupe].innerHTML = `<p>${def.groupe}</p>`;
      liste.appendChild(groupes[def.groupe]);
    }
    let res = { calque: null, nb: 0 };
    try { res = await construire(def); } catch (err) { console.warn(def.id, err); }
    calques[def.id] = res.calque;
    const dispo = res.nb > 0 || def.id === "signalements";
    const lab = document.createElement("label");
    lab.className = "couche" + (dispo ? "" : " indisponible");
    lab.innerHTML = `<input type="checkbox" ${dispo && def.actif ? "checked" : ""} ${dispo ? "" : "disabled"} data-id="${def.id}">
      <span class="symbole ${def.symbole}" style="background:${def.couleur}"></span>
      <span>${def.libelle}</span><span class="nb" data-nb="${def.id}">${dispo ? res.nb : "à collecter"}</span>`;
    groupes[def.groupe].appendChild(lab);
    if (def.id === "signalements") {
      groupes[def.groupe].insertAdjacentHTML("beforeend",
        `<ul class="legende-types">${TYPES_SIG.map(t => `<li><span style="background:${t.couleur}"></span>${t.libelle}</li>`).join("")}</ul>`);
    }
    if (dispo && def.actif && res.calque) res.calque.addTo(carte);
  }
  liste.addEventListener("change", (ev) => {
    const c = calques[ev.target.dataset.id];
    if (c) ev.target.checked ? c.addTo(carte) : carte.removeLayer(c);
  });
  if (calques.zone_intervention) carte.fitBounds(calques.zone_intervention.getBounds(), { padding: [30, 30] });

  // ---------------------------------------------------------------- lieux
  const ulLieux = document.getElementById("liste-lieux");
  function rendreLieux(filtre = "") {
    const f = filtre.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
    const res = lieux.filter(l => (l.nom + " " + l.detail).normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().includes(f));
    ulLieux.innerHTML = res.length ? res.map((l, i) => `<li><button data-i="${lieux.indexOf(l)}"><span class="pt" style="background:${l.couleur}"></span>
      <span>${e(l.nom)}<small>${e(l.detail || "")}</small></span></button></li>`).join("")
      : `<li class="aide">Aucun lieu ne correspond. Essayez un autre mot.</li>`;
  }
  rendreLieux();
  document.getElementById("recherche").addEventListener("input", (ev) => rendreLieux(ev.target.value));
  ulLieux.addEventListener("click", (ev) => {
    const b = ev.target.closest("button[data-i]"); if (!b) return;
    const m = lieux[b.dataset.i].couche;
    carte.setView(m.getLatLng(), 18); m.openPopup();
  });

  // ---------------------------------------------------------------- onglets
  const panneau = document.getElementById("panneau");
  let vue = "couches";
  function ouvrir(v) {
    if (v === vue && window.matchMedia("(max-width: 860px)").matches) { panneau.classList.toggle("replie"); return; }
    panneau.classList.remove("replie");
    vue = v;
    document.querySelectorAll(".panneau-onglets button").forEach(b => b.setAttribute("aria-selected", b.dataset.vue === v));
    document.querySelectorAll(".vue").forEach(s => s.hidden = s.dataset.vue !== v);
    document.getElementById("carte").classList.toggle("mode-pointage", v === "signaler");
    setTimeout(() => carte.invalidateSize(), 50);
  }
  document.querySelector(".panneau-onglets").addEventListener("click", (ev) => {
    const b = ev.target.closest("button[data-vue]"); if (b) ouvrir(b.dataset.vue);
  });
  document.getElementById("btn-signaler-flottant").addEventListener("click", () => { vue = ""; ouvrir("signaler"); });

  // ---------------------------------------------------------------- signalement
  const sel = document.getElementById("sig-type");
  if (P.connecte) {
    try {
      const t = await fetch(C.API_URL.replace(/\/$/, "") + "/api/types-signalement").then(r => r.json());
      TYPES_SIG = t.map(x => ({ ...x, icone: (TYPES_SIG.find(y => y.code === x.code) || {}).icone || "circle-help" }));
    } catch (err) { /* nomenclature locale conservée */ }
  }
  sel.innerHTML = `<option value="">Choisissez un type</option>` + TYPES_SIG.map(t => `<option value="${t.code}">${e(t.libelle)}</option>`).join("");

  let position = null, repere = null;
  const affPos = document.getElementById("position-choisie");

  // distance (m) d'un point au périmètre ; 0 si à l'intérieur
  function distancePerimetre(ll) {
    if (!perimetre) return 0;
    const g = perimetre.features[0].geometry;
    const ring = g.type === "MultiPolygon" ? g.coordinates[0][0] : g.coordinates[0];
    let dedans = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if ((yi > ll.lat) !== (yj > ll.lat) && ll.lng < (xj - xi) * (ll.lat - yi) / (yj - yi) + xi) dedans = !dedans;
    }
    if (dedans) return 0;
    const k = 111320 * Math.cos(ll.lat * Math.PI / 180), kl = 110574;
    let min = Infinity;
    for (let i = 0; i < ring.length - 1; i++) {
      const ax = (ring[i][0] - ll.lng) * k, ay = (ring[i][1] - ll.lat) * kl;
      const bx = (ring[i + 1][0] - ll.lng) * k, by = (ring[i + 1][1] - ll.lat) * kl;
      const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
      min = Math.min(min, Math.hypot(ax + t * dx, ay + t * dy));
    }
    return min;
  }

  function placer(ll, source) {
    const d = distancePerimetre(ll);
    if (d > 300) {
      P.toast("Ce point est hors du périmètre PRODEV4 (Unités 03 et 04). Placez-le dans la zone jaune.", true);
      return;
    }
    position = ll;
    if (!repere) {
      repere = L.marker(ll, { icon: marqueur("#B8235A", "megaphone", "nouveau"), draggable: true, title: "Emplacement du signalement" }).addTo(carte);
      repere.on("dragend", () => placer(repere.getLatLng(), "glisser"));
    } else repere.setLatLng(ll);
    affPos.hidden = false;
    affPos.textContent = (source === "gps" ? "Votre position est retenue. " : "Emplacement retenu. ") + "Vous pouvez déplacer le repère pour l'ajuster.";
  }

  carte.on("click", (ev) => { if (vue === "signaler") placer(ev.latlng, "carte"); });
  document.getElementById("ma-position").addEventListener("click", () => {
    if (!navigator.geolocation) return P.toast("Votre appareil ne permet pas la géolocalisation. Touchez la carte à la place.", true);
    navigator.geolocation.getCurrentPosition(
      (pos) => { const ll = L.latLng(pos.coords.latitude, pos.coords.longitude); carte.setView(ll, 18); placer(ll, "gps"); },
      () => P.toast("Position indisponible. Autorisez la localisation ou touchez la carte.", true),
      { enableHighAccuracy: true, timeout: 10000 });
  });

  document.getElementById("form-signalement").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const err = document.getElementById("erreur-form");
    const desc = document.getElementById("sig-description");
    err.textContent = "";
    [sel, desc].forEach(x => x.removeAttribute("aria-invalid"));
    if (!position) { err.textContent = "Indiquez l'endroit : touchez la carte ou utilisez votre position."; return; }
    if (!sel.value) { sel.setAttribute("aria-invalid", "true"); sel.focus(); err.textContent = "Choisissez le type de problème."; return; }
    if (desc.value.trim().length < 5) { desc.setAttribute("aria-invalid", "true"); desc.focus(); err.textContent = "Décrivez le problème en quelques mots."; return; }
    const btn = ev.submitter || ev.target.querySelector("button[type=submit]");
    btn.disabled = true;
    try {
      const r = await P.envoyerSignalement({
        type_sig: sel.value, description: desc.value.trim(),
        lon: +position.lng.toFixed(7), lat: +position.lat.toFixed(7),
        adresse: document.getElementById("sig-adresse").value.trim() || null,
        contact_nom: document.getElementById("sig-nom").value.trim() || null,
        contact_tel: document.getElementById("sig-tel").value.trim() || null
      });
      P.toast(`Signalement envoyé, référence ${r.reference}. Merci pour le quartier !`);
      ev.target.reset(); affPos.hidden = true; position = null;
      if (repere) { carte.removeLayer(repere); repere = null; }
      // recharger la couche des signalements
      if (calques.signalements) carte.removeLayer(calques.signalements);
      for (let i = lieux.length - 1; i >= 0; i--) if (lieux[i].detail && /^(SIG|DEMO)-/.test(lieux[i].detail)) lieux.splice(i, 1);
      const res = await construire(COUCHES.find(c => c.id === "signalements"));
      calques.signalements = res.calque.addTo(carte);
      document.querySelector('[data-id="signalements"]').checked = true;
      document.querySelector('[data-nb="signalements"]').textContent = res.nb;
      rendreLieux();
    } catch (x) {
      err.textContent = x.message || "Le signalement n'a pas pu être envoyé. Réessayez dans un instant.";
    } finally { btn.disabled = false; }
  });

  // ---------------------------------------------------------------- liens directs
  function suivreAdresse() {
    if (location.hash === "#signaler") { vue = ""; ouvrir("signaler"); }
    const m = location.hash.match(/^#evt=(.+)$/);
    if (m && calques.evenements) {
      calques.evenements.addTo(carte);
      document.querySelector('[data-id="evenements"]').checked = true;
      calques.evenements.eachLayer(l => { if (l.slug === m[1]) { carte.setView(l.getLatLng(), 18); l.openPopup(); } });
    }
  }
  window.addEventListener("hashchange", suivreAdresse);
  suivreAdresse();
  P.icones();
})();
