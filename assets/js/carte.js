/* PRODEV4 - portail cartographique (Leaflet) - V2 */
(async function () {
  const P = window.PRODEV4, e = P.echapper, C = window.PRODEV4_CONFIG;
  const ECOLES = await P.ecoles().catch(() => ({}));   // fiches détaillées des établissements scolaires

  // ================================================================ nomenclatures et styles
  const FAMILLES = {
    enseignement: { libelle: "Enseignement", couleur: "#2f6fd6", icone: "school" },
    sante: { libelle: "Santé", couleur: "#d64545", icone: "cross" },
    commerce: { libelle: "Commerces et marchés", couleur: "#d9770f", icone: "store" },
    culte: { libelle: "Lieux de culte", couleur: "#0f8a8a", icone: "landmark" },
    sport_loisir: { libelle: "Sport, loisirs, espaces verts", couleur: "#2e8b57", icone: "trees" },
    mobilier: { libelle: "Mobilier urbain", couleur: "#6b6f86", icone: "armchair" },
    securite: { libelle: "Sécurité", couleur: "#5b4bc4", icone: "cctv" },
    administratif: { libelle: "Administration", couleur: "#1E4D2B", icone: "building-2" },
    autre: { libelle: "Autres lieux", couleur: "#6b6f86", icone: "map-pin" }
  };
  const TYPE_EQUIP = {
    ECOLE: ["enseignement", "school"], COLLEGE: ["enseignement", "school"], PRESCOLAIRE: ["enseignement", "baby"], DAARA: ["enseignement", "book-open"],
    PHARMACIE: ["sante", "pill"], POSTE_SANTE: ["sante", "cross"], MARCHE: ["commerce", "shopping-basket"], LIEU_VIE: ["commerce", "store"],
    MOSQUEE: ["culte", "moon-star"], EGLISE: ["culte", "church"], TERRAIN_SPORT: ["sport_loisir", "goal"], AIRE_JEUX: ["sport_loisir", "puzzle"],
    PARC: ["sport_loisir", "trees"], JARDIN: ["sport_loisir", "sprout"], BANC: ["mobilier", "armchair"], POINT_EAU: ["mobilier", "droplet"],
    BAC_ORDURES: ["mobilier", "trash-2"], CAMERA: ["securite", "cctv"], ADMINISTRATION: ["administratif", "building-2"],
    MAISON_JEUNES: ["sport_loisir", "music"], CASERNE_POMPIERS: ["administratif", "flame"], COMMISSARIAT: ["administratif", "shield"],
    POSTE_VEILLE: ["administratif", "shield-check"]
  };
  const CATEGORIE_REELLE = { enseignement: "ECOLE", sante: "PHARMACIE", marche: "MARCHE", lieu_vie: "LIEU_VIE" };
  const LIB_EQUIP = { ECOLE: "École", COLLEGE: "Collège / lycée", PRESCOLAIRE: "Case des tout-petits", DAARA: "Daara", PHARMACIE: "Pharmacie",
    POSTE_SANTE: "Poste de santé", MARCHE: "Marché", LIEU_VIE: "Lieu de vie / commerce", MOSQUEE: "Mosquée", EGLISE: "Église",
    TERRAIN_SPORT: "Terrain de sport", AIRE_JEUX: "Aire de jeux", PARC: "Parc", JARDIN: "Jardin", BANC: "Banc public",
    POINT_EAU: "Point d'eau", BAC_ORDURES: "Point de collecte des déchets" };

  let TYPES_SIG = [
    { code: "DEPOT_SAUVAGE", libelle: "Dépôt sauvage d'ordures", couleur: "#8d5524", icone: "trash-2" },
    { code: "ENCOMBRANT", libelle: "Objet encombrant sur la voie", couleur: "#b5651d", icone: "package" },
    { code: "LAMPADAIRE", libelle: "Lampadaire défectueux", couleur: "#c99400", icone: "lightbulb-off" },
    { code: "BATIMENT_RUINE", libelle: "Bâtiment en ruine / dangereux", couleur: "#6d4c41", icone: "house" },
    { code: "INONDATION", libelle: "Eaux stagnantes / inondation", couleur: "#1e88e5", icone: "waves" },
    { code: "ASSAINISSEMENT", libelle: "Regard ou canalisation bouché(e)", couleur: "#00838f", icone: "circle-dot" },
    { code: "VOIRIE", libelle: "Nid-de-poule / voirie dégradée", couleur: "#757575", icone: "construction" },
    { code: "SECURITE", libelle: "Problème de sécurité (Qsafe)", couleur: "#c62828", icone: "shield-alert" },
    { code: "ESPACE_VERT", libelle: "Espace vert / arbre à entretenir", couleur: "#2e7d32", icone: "tree-deciduous" },
    { code: "AUTRE", libelle: "Autre", couleur: "#455a64", icone: "circle-help" }
  ];
  const typeSig = (c) => TYPES_SIG.find(t => t.code === c) || TYPES_SIG[TYPES_SIG.length - 1];

  const BATI = { HABITATION: ["Habitation", "#c9cfc2"], ENSEIGNEMENT: ["Enseignement", "#2f6fd6"], DAARA: ["Daara", "#5b4bc4"],
    SANTE: ["Santé", "#d64545"], COMMERCE: ["Commerce", "#e08a1e"], MARCHE: ["Marché", "#d9770f"], RELIGIEUX: ["Lieu de culte", "#0f8a8a"],
    ADMINISTRATIF: ["Administratif", "#1E4D2B"], RUINE: ["Ruine / abandonné", "#6d4c41"], CHANTIER: ["En construction", "#e6c86e"], AUTRE: ["Autre", "#9aa39a"] };
  const VOIE = { AXE_PRINCIPAL: ["Axe principal", "#b23a1d", 7], VOIE_SECONDAIRE: ["Voie secondaire", "#e08a1e", 5], VOIE_TERTIAIRE: ["Voie tertiaire", "#e9b44c", 4],
    RUE_DESSERTE: ["Rue de desserte", "#7c8577", 3], RUELLE: ["Ruelle / passage", "#a9b0a4", 2], PISTE: ["Piste", "#c2a27a", 2], CHEMIN_PIETON: ["Cheminement piéton", "#a9b0a4", 1.5] };
  const RESEAU = { ELEC_MT: ["Électricité MT", "#8e24aa", "8 5"], ELEC_BT: ["Électricité BT", "#d4a106", "5 4"], ECLAIRAGE: ["Éclairage public", "#f5c518", null],
    ASS_EU: ["Eaux usées", "#6d4c41", null], ASS_EP: ["Eaux pluviales (caniveaux)", "#1e88e5", null], EAU_POTABLE: ["Eau potable", "#0277bd", null] };
  const ALEA = { FAIBLE: ["Faible", "#a6cee3"], MOYEN: ["Moyen", "#5b9bd5"], FORT: ["Fort", "#2166ac"], TRES_FORT: ["Très fort", "#08306b"] };
  const LAMPE = { ALLUME: ["Lampadaire allumé", "#f5c518"], ETEINT: ["Lampadaire éteint", "#c8432b"], CLIGNOTANT: ["Clignotant", "#f08c00"],
    ALLUME_JOUR: ["Allumé le jour", "#9c27b0"], SANS: ["Poteau sans lampe", "#7c8577"] };
  const CAM = { EN_LIGNE: ["En ligne", "#2e8b57"], HORS_LIGNE: ["Hors ligne", "#c8432b"], MAINTENANCE: ["Maintenance", "#e0a800"], EN_PROJET: ["En projet", "#8a8f86"] };

  // libellés des attributs dans les fiches
  const LIBELLES = {
    code_bat: "Code", num_villa: "Villa n°", type_libelle: "Type", type_bat: "Type", usage_secondaire: "Usage secondaire", nom: "Nom",
    statut_occupation: "Occupation", nb_logements: "Logements", nb_menages_estime: "Ménages (estimation)", presence_commerce: "Commerce",
    nb_niveaux: "Étages (au-dessus du RDC)", hauteur_m: "Hauteur (m)", type_toiture: "Toiture", materiau_murs: "Murs", annee_construction: "Construit en",
    etat: "État", fissures_visibles: "Fissures visibles", raccord_electricite: "Électricité", raccord_eau: "Eau courante", assainissement: "Assainissement",
    acces_pmr: "Accès mobilité réduite", expose_inondation: "Exposé aux inondations", surface_m2: "Emprise (m²)", id_quart: "Quartier", id_ilot: "Îlot",
    code_voie: "Code", nom_voie: "Nom", classe: "Classe", classe_libelle: "Classe", statut_juridique: "Statut", gestionnaire: "Gestionnaire",
    largeur_chaussee_m: "Largeur chaussée (m)", largeur_emprise_m: "Emprise (m)", nb_voies: "Voies", sens_circulation: "Circulation",
    revetement: "Revêtement", trottoirs: "Trottoirs", trottoirs_encombres: "Trottoirs encombrés", caniveau: "Caniveau", eclairee: "Éclairée",
    ralentisseurs: "Ralentisseurs", vitesse_limite_kmh: "Vitesse (km/h)", stationnement: "Stationnement", ensablement: "Ensablement",
    inondable: "Inondable", date_derniere_refection: "Dernière réfection", longueur_m: "Longueur (m)",
    num_poteau: "N° poteau", type_support: "Support", usage: "Usage", lampadaire: "Lampadaire", nb_foyers: "Foyers", type_lampe: "Lampe",
    puissance_w: "Puissance (W)", alimentation: "Alimentation", etat_fonctionnement: "Fonctionnement", etat_support: "État du support",
    incline: "Incliné", cables_pendants: "Câbles pendants", branchements_sauvages: "Branchements sauvages", date_pose: "Posé le",
    date_derniere_verif: "Dernière vérification",
    code_troncon: "Code", type_reseau: "Réseau", mode_pose: "Pose", materiau: "Matériau", section_mm2: "Section (mm²)", tension_v: "Tension (V)",
    diametre_mm: "Diamètre (mm)", pente_pct: "Pente (%)", annee_pose: "Posé en", obstrue: "Obstrué", date_dernier_curage: "Dernier curage",
    code_ouvrage: "Code", nature: "Nature", puissance_kva: "Puissance (kVA)", profondeur_m: "Profondeur (m)", couvercle: "Couvercle", date_controle: "Contrôlé le",
    operateur: "Opérateur", numero: "Ligne", nom_ligne: "Nom", terminus_a: "Terminus A", terminus_b: "Terminus B", frequence_min: "Fréquence (min)",
    nom_arret: "Arrêt", abri: "Abri", banc: "Banc", eclaire: "Éclairé", lignes: "Lignes",
    type_stat: "Type", exploitant: "Exploitant", capacite: "Capacité", vehicules: "Véhicules", payant: "Payant", tarif_fcfa: "Tarif (FCFA)",
    tarif_unite: "Par", horaires: "Horaires", gardiennage: "Gardiennage", activite: "Activité", nuisances: "Nuisances",
    niveau_alea: "Aléa", alea_libelle: "Aléa", hauteur_max_cm: "Hauteur d'eau max (cm)", duree_stagnation_j: "Stagnation (jours)", frequence: "Fréquence",
    cause: "Cause", annee_reference: "Épisode de référence", nb_batiments_exposes: "Bâtiments exposés", population_exposee_estimee: "Habitants exposés (estimation)",
    mesures_existantes: "Mesures existantes", mesures_proposees: "Mesures proposées", surface_m2_zi: "Surface (m²)",
    plaque_adresse: "Plaque d'adresse", code_parcelle: "Parcelle", num_lot: "N° de lot", statut_foncier: "Statut foncier",
    superficie_acte_m2: "Superficie à l'acte (m²)", code_arbre: "Arbre", espece: "Espèce", campagne: "Campagne", date_plantation: "Planté le",
    partenaire: "Partenaire", protection: "Protection", tronc_peint: "Tronc peint", date_derniere_visite: "Dernière visite", observations: "Observations",
    niveaux: "Niveaux", nb_classes: "Classes", effectif_total: "Élèves", effectif_filles: "dont filles", nb_enseignants: "Enseignants",
    toilettes_fonctionnelles: "Toilettes fonctionnelles", point_eau: "Point d'eau", electricite: "Électricité", bibliotheque: "Bibliothèque",
    aire_de_jeux: "Aire de jeux", cantine: "Cantine", annee_scolaire: "Année scolaire",
    code_camera: "Caméra", statut: "Statut", fiabilite: "Fiabilité", date_releve: "Relevé le", source: "Source"
  };
  const MASQUES = new Set(["donnees_fictives", "id_bat", "id_voie", "id_troncon", "id_ouvrage", "id_poteau", "id_stat", "id_zi", "id_arret", "ordre", "mode_releve", "releve_par", "couleur", "id_ligne"]);
  const QUARTIERS = { parc_ass_03: "Unité 03", parc_ass_04: "Unité 04" };
  // libellés des valeurs codées, repris des formulaires de modification (assets/js/edition.js)
  const LIB_VALEURS = {};
  Object.values((P.edition || {}).FORMULAIRES || {}).forEach(f => f.champs.forEach(([k, , t]) => {
    if (t && typeof t === "object") LIB_VALEURS[k] = { ...(LIB_VALEURS[k] || {}), ...t };
  }));
  Object.assign(LIB_VALEURS, {
    type_reseau: { ELEC_BT: "Électricité basse tension", ELEC_MT: "Électricité moyenne tension", ECLAIRAGE: "Éclairage public", ASS_EU: "Eaux usées", ASS_EP: "Eaux pluviales", EAU_POTABLE: "Eau potable", TELECOM: "Télécoms" },
    nature: { TRANSFORMATEUR: "Transformateur", REGARD: "Regard", AVALOIR: "Avaloir", BORNE_FONTAINE: "Borne fontaine", COFFRET: "Coffret", ARMOIRE_ECLAIRAGE: "Armoire d'éclairage" },
    statut_juridique: { NATIONALE: "Nationale", DEPARTEMENTALE: "Départementale", COMMUNALE: "Communale", PRIVEE: "Privée", NON_CLASSEE: "Non classée" },
    usage: { DISTRIBUTION: "Distribution", ECLAIRAGE: "Éclairage", MIXTE: "Mixte" },
    type_stat: { PARKING: "Parking", GARAGE_MECANIQUE: "Garage mécanique", GARAGE_PRIVE: "Garage privé", GARE_ROUTIERE: "Gare routière", STATION_TAXI: "Station de taxis", STATION_CLANDO: "Station de clandos", STATIONNEMENT_RUE: "Stationnement de rue" },
    vehicules: { VOITURES: "Voitures", DEUX_ROUES: "Deux-roues", POIDS_LOURDS: "Poids lourds", TAXIS: "Taxis", MIXTE: "Tous véhicules" },
    fiabilite: { A_VERIFIER: "À vérifier", FAIBLE: "Faible", MOYENNE: "Moyenne", BONNE: "Bonne", CERTIFIEE: "Certifiée" },
    expose_inondation: { FAIBLE: "Aléa faible", MOYEN: "Aléa moyen", FORT: "Aléa fort", TRES_FORT: "Aléa très fort" },
    statut: { EN_LIGNE: "En ligne", HORS_LIGNE: "Hors ligne", MAINTENANCE: "Maintenance", EN_PROJET: "En projet",
      PUBLIC: "Public", PRIVE_LAIC: "Privé laïc", PRIVE_CONFESSIONNEL: "Privé confessionnel", COMMUNAUTAIRE: "Communautaire" },
    statut_foncier: { TITRE_FONCIER: "Titre foncier", BAIL: "Bail", PERMIS_OCCUPER: "Permis d'occuper", DELIBERATION: "Délibération", INCONNU: "Inconnu" },
    plaque_adresse: { POSEE: "Posée", ABSENTE: "Absente", DEGRADEE: "Dégradée", INCONNU: "Inconnu" }
  });
  Object.assign(LIB_VALEURS.usage, { BATI: "Bâti", NON_BATI: "Non bâti", EQUIPEMENT: "Équipement", ESPACE_PUBLIC: "Espace public" });
  const ARBRE = { VIVANT: ["Vivant", "#2e8b57"], FRAGILE: ["Fragile", "#e0a800"], MORT: ["Mort, à remplacer", "#c8432b"], REMPLACE: ["Remplacé", "#8a8f86"], ABATTU: ["Abattu", "#5d6659"] };
  const valeur = (k, v) => {
    if (LIB_VALEURS[k] && typeof v === "string" && LIB_VALEURS[k][v]) return LIB_VALEURS[k][v];
    if (v === true) return "Oui";
    if (v === false) return "Non";
    if (Array.isArray(v)) return v.join(", ");
    if (k === "id_quart") return QUARTIERS[v] || v;
    if (k.startsWith("date_") && /^\d{4}-\d{2}-\d{2}/.test(v)) return P.dateCourte(v);
    if (typeof v === "number") return new Intl.NumberFormat("fr-FR").format(v);
    if (typeof v === "string" && /^[A-Z0-9_]+$/.test(v) && v.length > 2 && !/^[A-Z]{1,4}\d/.test(v) && !k.startsWith("code") && k !== "numero")
      return (v.charAt(0) + v.slice(1).toLowerCase()).replace(/_/g, " ");
    return v;
  };
  const tableAttributs = (p, exclure = []) => {
    const lignes = Object.entries(p).filter(([k, v]) => v !== null && v !== "" && !MASQUES.has(k) && !exclure.includes(k) && LIBELLES[k])
      .map(([k, v]) => `<tr><th>${LIBELLES[k]}</th><td>${e(valeur(k, v))}</td></tr>`).join("");
    return `<div class="popup-defile"><table class="popup-attr">${lignes}</table></div>`;
  };
  const fictif = (p) => p.donnees_fictives ? ' <span class="badge-fictif">Fictif</span>' : "";

  const svgIcone = (nom) => {
    const L_ = window.lucide;
    const cle = nom.split("-").map(s => s[0].toUpperCase() + s.slice(1)).join("");
    const def = L_ && (L_.icons[cle] || L_.icons.MapPin);
    return def ? L_.createElement(def).outerHTML : "";
  };
  const marqueur = (couleur, icone, classe = "") => {
    const t = classe.includes("petit") ? 22 : 30;
    return L.divIcon({ className: "", iconSize: [t, t], iconAnchor: classe.includes("sig") ? [t / 2, t] : [t / 2, t / 2], popupAnchor: [0, -t / 2],
      html: `<div class="marqueur ${classe}" style="background:${couleur}">${svgIcone(icone)}</div>` });
  };

  // ================================================================ carte
  const carte = L.map("carte", { zoomControl: true, minZoom: 13, maxZoom: 21, preferCanvas: true }).setView(C.CENTRE, C.ZOOM);
  window.__carte = carte;   // accès console pour le débogage
  const fonds = {
    plan: L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 21, maxNativeZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }),
    vide: L.layerGroup(),   // fond blanc : seules les couches du quartier sont affichées
    satellite: L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 21, maxNativeZoom: 19, attribution: "Imagerie © Esri, Maxar, Earthstar Geographics" })
  };
  fonds.plan.addTo(carte);
  document.getElementById("fonds").addEventListener("change", (ev) => {
    Object.values(fonds).forEach(f => carte.removeLayer(f));
    fonds[ev.target.value].addTo(carte);
    carte.getContainer().classList.toggle("fond-vide", ev.target.value === "vide");
  });
  L.control.scale({ imperial: false }).addTo(carte);
  // Un seul canevas pour toutes les couches vectorielles : avec plusieurs canevas superposés,
  // celui du dessus interceptait les clics destinés aux couches du dessous (bâti notamment).
  const R = L.canvas({ padding: .5, tolerance: 6 });

  document.getElementById("mode-info").innerHTML = P.connecte
    ? "Données en direct depuis la base PRODEV4."
    : "Version de démonstration : vos signalements restent sur cet appareil. Ils seront transmis à PRODEV4 une fois la base en ligne connectée.";

  // ================================================================ définition des couches
  const lieux = [];
  let perimetre = null;
  const indexer = (nom, detail, couleur, couche, cle) => lieux.push({ nom, detail, couleur, couche, cle });

  const COUCHES = [
    { groupe: "Territoire", id: "zone_intervention", libelle: "Périmètre PRODEV4", symbole: "surface", couleur: "#6FBF44", actif: true,
      construire: (fc) => { perimetre = fc; return L.geoJSON(fc, { renderer: R, interactive: false, style: { color: "#18211A", weight: 3, fillColor: "#6FBF44", fillOpacity: .08, dashArray: "8 6" } }); } },
    { groupe: "Territoire", id: "quartiers", libelle: "Unités 03 et 04", symbole: "surface", couleur: "#ffffff", fictif: true,
      construire: (fc) => L.geoJSON(fc, { renderer: R, style: { color: "#1E4D2B", weight: 2, fillOpacity: 0, dashArray: "2 6" },
        onEachFeature: (f, l) => l.bindTooltip(f.properties.nom_quart, { permanent: true, direction: "center", className: "etiquette-quartier" }) }) },

    { groupe: "Lieux du quartier", id: "equipements", libelle: "Équipements et lieux", symbole: "point", couleur: "#2f6fd6", actif: true,
      legende: Object.values(FAMILLES).slice(0, 6).map(f => [f.libelle, f.couleur]),
      construire: (fc) => L.geoJSON(fc, {
        pointToLayer: (f, ll) => {
          const p = f.properties, t = p.type_equip || CATEGORIE_REELLE[p.categorie] || "AUTRE";
          const [fam, ic] = TYPE_EQUIP[t] || ["autre", "map-pin"];
          const petit = ["BANC", "BAC_ORDURES", "POINT_EAU"].includes(t);
          const m = L.marker(ll, { icon: marqueur(FAMILLES[fam].couleur, ic, petit ? "petit" : ""), title: p.nom });
          indexer(p.nom, p.type_libelle || LIB_EQUIP[t] || FAMILLES[fam].libelle, FAMILLES[fam].couleur, m);
          return m;
        },
        onEachFeature: (f, l) => { const p = f.properties, t = p.type_equip || CATEGORIE_REELLE[p.categorie];
          l.bindPopup(`<h3>${e(p.nom)}${fictif(p)}</h3><p class="popup-meta">${e(p.type_libelle || LIB_EQUIP[t] || "")}</p>
            ${p.description ? `<p>${e(p.description)}</p>` : ""}${p.horaires ? `<p>Horaires : ${e(p.horaires)}</p>` : ""}
            ${p.telephone ? `<p><a href="tel:${e(p.telephone)}">${e(p.telephone)}</a></p>` : ""}
            ${ECOLES[p.nom] ? `<p class="popup-meta" style="margin-top:.5rem">Fiche école${ECOLES[p.nom].annee_scolaire ? " " + e(ECOLES[p.nom].annee_scolaire) : ""} <span class="badge-fictif">Fictif</span></p>${tableAttributs(ECOLES[p.nom], ["annee_scolaire"])}` : ""}`, { maxWidth: 320 }); }
      }) },

    { groupe: "Vie citoyenne", id: "signalements", libelle: "Signalements des habitants", symbole: "point", couleur: "#C8432B", actif: true,
      legende: TYPES_SIG.map(t => [t.libelle, t.couleur]),
      charger: () => P.signalements(),
      construire: (fc) => L.geoJSON(fc, {
        pointToLayer: (f, ll) => {
          const t = typeSig(f.properties.type_sig);
          const m = L.marker(ll, { icon: marqueur(t.couleur, t.icone, "sig"), title: t.libelle });
          indexer(f.properties.titre || t.libelle, f.properties.reference, t.couleur, m);
          return m;
        },
        onEachFeature: (f, l) => l.bindPopup(popupSignalement(f.properties), { maxWidth: 320 })
      }) },
    { groupe: "Vie citoyenne", id: "evenements", libelle: "Rendez-vous de l'agenda", symbole: "point", couleur: "#1E4D2B",
      charger: async () => ({ type: "FeatureCollection", features: (await P.evenements()).filter(x => x.coords).map(x => ({ type: "Feature", properties: x, geometry: { type: "Point", coordinates: x.coords } })) }),
      construire: (fc) => L.geoJSON(fc, {
        pointToLayer: (f, ll) => { const m = L.marker(ll, { icon: marqueur("#1E4D2B", "calendar-days", "carre"), title: f.properties.titre }); m.slug = f.properties.slug; return m; },
        onEachFeature: (f, l) => { const x = f.properties; l.bindPopup(`<h3>${e(x.titre)}</h3><p class="popup-meta">${P.dateLongue(x.date_debut)}, ${P.heure(x.date_debut)}</p><p>${e(x.lieu || "")}</p><p><a href="agenda.html#${x.slug}">Voir dans l'agenda</a></p>`); }
      }) },

    { groupe: "Référentiel urbain", id: "parcelles", libelle: "Parcellaire (cadastre)", symbole: "surface", couleur: "#ffffff", fictif: true,
      construire: (fc) => L.geoJSON(fc, { renderer: R,
        style: (f) => ({ color: "#8a6d3b", weight: .8, dashArray: "3 3", fillColor: f.properties.usage === "NON_BATI" ? "#e9d8a6" : "#ffffff", fillOpacity: f.properties.usage === "NON_BATI" ? .55 : 0 }),
        onEachFeature: (f, l) => { const p = f.properties;
          l.bindPopup(`<h3>Parcelle ${e(p.code_parcelle)}${fictif(p)}</h3><p class="popup-meta">Le n° de titre foncier reste réservé aux gestionnaires.</p>${tableAttributs(p, ["code_parcelle", "titre_foncier", "source"])}`, { maxWidth: 320 }); } }) },
    { groupe: "Référentiel urbain", id: "batiments", libelle: "Bâti", symbole: "surface", couleur: "#c9cfc2", fictif: true, actif: true,
      legende: Object.values(BATI).filter(b => b[0] !== "Autre").map(b => [b[0], b[1], "s"]),
      construire: (fc) => L.geoJSON(fc, { renderer: R,
        style: (f) => ({ color: "#5d6659", weight: .6, fillColor: (BATI[f.properties.type_bat] || BATI.AUTRE)[1], fillOpacity: f.properties.type_bat === "HABITATION" ? .65 : .9 }),
        onEachFeature: (f, l) => { const p = f.properties;
          l.bindPopup(`<h3>${e(p.nom || (BATI[p.type_bat] || BATI.AUTRE)[0])}${fictif(p)}</h3><p class="popup-meta">Villa ${e(p.num_villa || "?")}, ${e(QUARTIERS[p.id_quart] || "")}</p>${tableAttributs(p, ["nom", "num_villa", "type_libelle"])}`, { maxWidth: 320 });
          if (p.nom) indexer(p.nom, (BATI[p.type_bat] || BATI.AUTRE)[0], (BATI[p.type_bat] || BATI.AUTRE)[1], l); } }) },

    { groupe: "Référentiel urbain", id: "voirie", libelle: "Voirie", symbole: "ligne", couleur: "#e08a1e", fictif: true, actif: true,
      legende: [...["AXE_PRINCIPAL", "VOIE_SECONDAIRE", "RUE_DESSERTE", "RUELLE"].map(k => [VOIE[k][0], VOIE[k][1], "l"]), ["Tracé en pointillés : mauvais état", "repeating-linear-gradient(90deg,#7c8577 0 3px,transparent 3px 6px)", "l"]],
      construire: (fc) => L.geoJSON(fc, { renderer: R,
        style: (f) => { const v = VOIE[f.properties.classe] || VOIE.RUE_DESSERTE; return { color: v[1], weight: v[2], opacity: .85, dashArray: f.properties.etat === "MAUVAIS" ? "1 6" : null, lineCap: "round" }; },
        onEachFeature: (f, l) => { const p = f.properties;
          l.bindPopup(`<h3>${e(p.nom_voie || p.code_voie)}${fictif(p)}</h3><p class="popup-meta">${e((VOIE[p.classe] || [""])[0])}</p>${tableAttributs(p, ["nom_voie", "classe", "classe_libelle"])}`, { maxWidth: 320 });
          indexer(p.nom_voie || p.code_voie, (VOIE[p.classe] || [""])[0], (VOIE[p.classe] || ["", "#777"])[1], l); } }) },

    { groupe: "Référentiel urbain", id: "eclairage", libelle: "Poteaux et lampadaires", symbole: "point", couleur: "#f5c518", fictif: true,
      legende: Object.values(LAMPE).map(x => [x[0], x[1]]),
      construire: (fc) => L.geoJSON(fc, {
        pointToLayer: (f, ll) => { const p = f.properties, k = p.lampadaire ? (p.etat_fonctionnement || "ALLUME") : "SANS";
          return L.circleMarker(ll, { renderer: R, radius: p.lampadaire ? 5 : 3.5, color: "#18211A", weight: 1, fillColor: LAMPE[k][1], fillOpacity: 1 }); },
        onEachFeature: (f, l) => { const p = f.properties;
          l.bindPopup(`<h3>${p.lampadaire ? "Lampadaire" : "Poteau"} ${e(p.num_poteau || "")}${fictif(p)}</h3>${tableAttributs(p, ["num_poteau"])}
            ${p.lampadaire && p.etat_fonctionnement !== "ALLUME" ? `<p><button class="lien-action" data-signaler="LAMPADAIRE" data-lat="${f.geometry.coordinates[1]}" data-lon="${f.geometry.coordinates[0]}">Signaler ce lampadaire</button></p>` : ""}`, { maxWidth: 320 }); } }) },

    { groupe: "Référentiel urbain", id: "reseaux", libelle: "Réseaux (électricité, assainissement)", symbole: "ligne", couleur: "#6d4c41", fictif: true,
      legende: Object.values(RESEAU).slice(0, 5).map(r => [r[0], r[1], "l"]),
      construire: (fc) => L.geoJSON(fc, { renderer: R,
        style: (f) => { const r = RESEAU[f.properties.type_reseau] || ["", "#555", null]; return { color: r[1], weight: f.properties.obstrue ? 4 : 2.2, dashArray: r[2], opacity: .9 }; },
        onEachFeature: (f, l) => { const p = f.properties; l.bindPopup(`<h3>${e((RESEAU[p.type_reseau] || [p.type_reseau])[0])}${fictif(p)}</h3>${tableAttributs(p, ["type_reseau", "type_libelle"])}`, { maxWidth: 320 }); } }) },
    { groupe: "Référentiel urbain", id: "ouvrages", libelle: "Regards, avaloirs, transformateurs", symbole: "point", couleur: "#00838f", fictif: true,
      legende: [["Regard (eaux usées)", "#6d4c41"], ["Avaloir (eaux pluviales)", "#1e88e5"], ["Transformateur", "#8e24aa"], ["Borne fontaine", "#0277bd"], ["Obstrué (contour rouge)", "#c8432b"]],
      construire: (fc) => L.geoJSON(fc, {
        pointToLayer: (f, ll) => { const p = f.properties, c = { REGARD: "#6d4c41", AVALOIR: "#1e88e5", TRANSFORMATEUR: "#8e24aa", BORNE_FONTAINE: "#0277bd" }[p.nature] || "#555";
          const gros = ["TRANSFORMATEUR", "BORNE_FONTAINE"].includes(p.nature);
          return gros ? L.marker(ll, { icon: marqueur(c, p.nature === "TRANSFORMATEUR" ? "zap" : "droplet", "petit carre") })
            : L.circleMarker(ll, { renderer: R, radius: 3.5, color: p.obstrue ? "#c8432b" : "#fff", weight: p.obstrue ? 2 : 1, fillColor: c, fillOpacity: 1 }); },
        onEachFeature: (f, l) => { const p = f.properties; l.bindPopup(`<h3>${e(valeur("nature", p.nature))} ${e(p.code_ouvrage || "")}${fictif(p)}</h3>${tableAttributs(p, ["nature", "code_ouvrage", "type_libelle"])}`, { maxWidth: 320 }); } }) },

    { groupe: "Cadre de vie", id: "arbres", libelle: "Arbres plantés par PRODEV4", symbole: "point", couleur: "#2e8b57", fictif: true,
      legende: ["VIVANT", "FRAGILE", "MORT"].map(k => [ARBRE[k][0], ARBRE[k][1]]),
      construire: (fc) => L.geoJSON(fc, {
        pointToLayer: (f, ll) => { const p = f.properties, a = ARBRE[p.etat] || ARBRE.VIVANT;
          return L.circleMarker(ll, { renderer: R, radius: p.etat === "MORT" ? 4 : 5.5, color: "#143820", weight: 1, fillColor: a[1], fillOpacity: .95 }); },
        onEachFeature: (f, l) => { const p = f.properties;
          l.bindPopup(`<h3>${e(p.espece || "Arbre")} ${e(p.code_arbre || "")}${fictif(p)}</h3><p class="popup-meta">${e((ARBRE[p.etat] || [p.etat])[0])}</p>${tableAttributs(p, ["code_arbre", "espece", "etat", "source"])}
            ${p.etat === "MORT" || p.etat === "FRAGILE" ? `<p><button class="lien-action" data-signaler="ESPACE_VERT" data-lat="${f.geometry.coordinates[1]}" data-lon="${f.geometry.coordinates[0]}">Signaler cet arbre</button></p>` : ""}`, { maxWidth: 320 }); } }) },

    { groupe: "Mobilité", id: "transport_lignes", libelle: "Lignes de bus", symbole: "ligne", couleur: "#1565c0", fictif: true,
      construire: (fc) => L.geoJSON(fc, { renderer: R, style: (f) => ({ color: f.properties.couleur || "#1565c0", weight: 5, opacity: .75 }),
        onEachFeature: (f, l) => { const p = f.properties; l.bindPopup(`<h3>${e(p.nom_ligne)}${fictif(p)}</h3>${tableAttributs(p, ["nom_ligne"])}`); } }) },
    { groupe: "Mobilité", id: "transport_arrets", libelle: "Arrêts de bus", symbole: "point", couleur: "#1565c0", fictif: true,
      construire: (fc) => L.geoJSON(fc, {
        pointToLayer: (f, ll) => { const m = L.marker(ll, { icon: marqueur("#1565c0", "bus", "petit carre"), title: f.properties.nom_arret });
          indexer(f.properties.nom_arret, "Arrêt de bus", "#1565c0", m); return m; },
        onEachFeature: (f, l) => { const p = f.properties; l.bindPopup(`<h3>${e(p.nom_arret)}${fictif(p)}</h3>${tableAttributs(p, ["nom_arret"])}`); } }) },
    { groupe: "Mobilité", id: "stationnement", libelle: "Parkings et garages", symbole: "point", couleur: "#455a64", fictif: true,
      legende: [["Parking", "#455a64"], ["Garage mécanique", "#795548"], ["Station taxis", "#f08c00"]],
      construire: (fc) => L.geoJSON(fc, { renderer: R,
        style: { color: "#455a64", weight: 1.5, fillColor: "#90a4ae", fillOpacity: .5 },
        pointToLayer: (f, ll) => { const t = f.properties.type_stat;
          const [c, ic] = t.startsWith("GARAGE") ? ["#795548", "wrench"] : t.startsWith("STATION") ? ["#f08c00", "car-taxi-front"] : ["#455a64", "square-parking"];
          return L.marker(ll, { icon: marqueur(c, ic, "petit carre"), title: f.properties.nom }); },
        onEachFeature: (f, l) => { const p = f.properties; indexer(p.nom, valeur("type_stat", p.type_stat), "#455a64", l);
          l.bindPopup(`<h3>${e(p.nom)}${fictif(p)}</h3>${tableAttributs(p, ["nom"])}`, { maxWidth: 320 }); } }) },

    { groupe: "Risques et sécurité", id: "zones_inondables", libelle: "Zones inondables", symbole: "surface", couleur: "#2166ac", fictif: true,
      legende: Object.values(ALEA).map(a => ["Aléa " + a[0].toLowerCase(), a[1], "s"]),
      construire: (fc) => L.geoJSON(fc, { renderer: R,
        style: (f) => ({ color: (ALEA[f.properties.niveau_alea] || ALEA.MOYEN)[1], weight: 1.5, fillColor: (ALEA[f.properties.niveau_alea] || ALEA.MOYEN)[1], fillOpacity: .42 }),
        onEachFeature: (f, l) => { const p = f.properties; l.bindPopup(`<h3>${e(p.nom || "Zone inondable")}${fictif(p)}</h3>${tableAttributs({ ...p, surface_m2_zi: p.surface_m2 }, ["nom", "alea_libelle"])}`, { maxWidth: 330 }); } }) },
    { groupe: "Risques et sécurité", id: "cameras", libelle: "Caméras Qsafe", symbole: "point", couleur: "#5b4bc4", fictif: true,
      legende: ["EN_LIGNE", "HORS_LIGNE", "MAINTENANCE"].map(k => [CAM[k][0], CAM[k][1]]),
      construire: (fc) => L.geoJSON(fc, {
        pointToLayer: (f, ll) => L.marker(ll, { icon: marqueur((CAM[f.properties.statut] || CAM.EN_PROJET)[1], "cctv", "petit"), title: f.properties.code_camera }),
        onEachFeature: (f, l) => { const p = f.properties; l.bindPopup(`<h3>${e(p.nom || p.code_camera)}${fictif(p)}</h3><p class="popup-meta">${e(p.code_camera)}, ${e((CAM[p.statut] || [p.statut])[0])}</p><p>Les images ne sont visibles que par les opérateurs habilités.</p>`); } }) }
  ];

  const etat = {};   // id -> { calque, nb, charge }
  async function charger(def) {
    if (etat[def.id] && etat[def.id].charge) return etat[def.id];
    const fc = def.charger ? await def.charger() : await P.couche(def.id);
    const calque = def.construire(fc);
    if (P.edition && P.edition.peutModifier(def.id)) {
      calque.eachLayer(l => { const pp = l.getPopup && l.getPopup();
        if (pp) l.setPopupContent(pp.getContent() + `<p style="margin-top:.6rem"><button class="bouton bouton-vert petit" data-modifier="${def.id}"><i data-lucide="pencil"></i>Modifier la fiche</button></p>`); });
    }
    if (def.id === "signalements" && P.peut("signalement.moderer")) {
      calque.eachLayer(l => { const pp = l.getPopup && l.getPopup();
        if (pp) l.setPopupContent(pp.getContent() + `<p style="margin-top:.6rem"><a class="bouton bouton-vert petit" href="espace.html#signalements">Traiter ce signalement</a></p>`); });
    }
    etat[def.id] = { calque, nb: fc.features.length, charge: true };
    const nb = document.querySelector(`[data-nb="${def.id}"]`);
    if (nb) nb.textContent = fc.features.length;
    return etat[def.id];
  }

  // ---------------------------------------------------------------- panneau des couches
  const liste = document.getElementById("liste-couches");
  const groupes = {};
  for (const def of COUCHES) {
    if (!groupes[def.groupe]) {
      const g = document.createElement("details");
      g.className = "groupe-couches";
      g.open = ["Territoire", "Lieux du quartier", "Vie citoyenne", "Référentiel urbain"].includes(def.groupe);
      g.innerHTML = `<summary><i data-lucide="chevron-right" class="chevron"></i>${def.groupe}${["Référentiel urbain", "Cadre de vie", "Mobilité", "Risques et sécurité"].includes(def.groupe) ? '<span class="badge-fictif">Données fictives</span>' : ""}</summary>`;
      liste.appendChild(g);
      groupes[def.groupe] = g;
    }
    const lab = document.createElement("label");
    lab.className = "couche";
    lab.innerHTML = `<input type="checkbox" ${def.actif ? "checked" : ""} data-id="${def.id}">
      <span class="symbole ${def.symbole}" style="background:${def.couleur}"></span>
      <span>${def.libelle}</span><span class="nb" data-nb="${def.id}">…</span>`;
    groupes[def.groupe].appendChild(lab);
    if (def.legende) {
      const ul = document.createElement("ul");
      ul.className = "legende"; ul.dataset.legende = def.id; ul.hidden = !def.actif;
      ul.innerHTML = def.legende.map(([l, c, f]) => `<li><span class="${f || ""}" style="background:${c}"></span>${e(l)}</li>`).join("");
      groupes[def.groupe].appendChild(ul);
    }
  }
  P.icones();

  // chargement initial des couches actives
  await Promise.all(COUCHES.filter(d => d.actif).map(async def => {
    try { (await charger(def)).calque.addTo(carte); } catch (err) { console.warn(def.id, err); }
  }));
  if (etat.zone_intervention) carte.fitBounds(etat.zone_intervention.calque.getBounds(), { padding: [30, 30] });
  majBandeau();

  liste.addEventListener("change", async (ev) => {
    const id = ev.target.dataset.id; if (!id) return;
    const def = COUCHES.find(d => d.id === id);
    const leg = document.querySelector(`[data-legende="${id}"]`);
    if (ev.target.checked) {
      try { (await charger(def)).calque.addTo(carte); if (leg) leg.hidden = false; }
      catch (err) { ev.target.checked = false; P.toast("Cette couche n'a pas pu être chargée.", true); }
    } else { if (etat[id]) carte.removeLayer(etat[id].calque); if (leg) leg.hidden = true; }
    majBandeau();
    rendreLieux(document.getElementById("recherche").value);
  });
  // compteurs des couches non chargées (en arrière-plan)
  COUCHES.filter(d => !d.actif).forEach(def => charger(def).catch(() => { document.querySelector(`[data-nb="${def.id}"]`).textContent = "–"; }));

  // ordre d'affichage sur le canevas commun : surfaces, puis lignes, puis points
  const ORDRE = ["zone_intervention", "quartiers", "zones_inondables", "parcelles", "batiments", "stationnement", "voirie", "reseaux", "transport_lignes", "eclairage", "ouvrages", "arbres"];
  function reordonner() {
    ORDRE.forEach(id => { const st = etat[id]; if (st && carte.hasLayer(st.calque) && st.calque.bringToFront) st.calque.bringToFront(); });
  }
  carte.on("layeradd", () => { clearTimeout(reordonner.t); reordonner.t = setTimeout(reordonner, 30); });

  function majBandeau() {
    const actifFictif = COUCHES.some(d => d.fictif && etat[d.id] && carte.hasLayer(etat[d.id].calque));
    document.getElementById("bandeau-fictif").hidden = !actifFictif;
  }

  // ================================================================ recherche de lieux
  const ulLieux = document.getElementById("liste-lieux");
  const sansAccent = (s) => String(s || "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  function rendreLieux(filtre = "") {
    const f = sansAccent(filtre);
    const res = lieux.filter(l => sansAccent(l.nom + " " + l.detail).includes(f)).slice(0, 80);
    ulLieux.innerHTML = res.length ? res.map(l => `<li><button data-i="${lieux.indexOf(l)}"><span class="pt" style="background:${l.couleur}"></span>
      <span>${e(l.nom)}<small>${e(l.detail || "")}</small></span></button></li>`).join("")
      : `<li class="aide">Aucun lieu ne correspond. Essayez un autre mot ou activez d'autres couches.</li>`;
  }
  rendreLieux();
  document.getElementById("recherche").addEventListener("input", (ev) => rendreLieux(ev.target.value));
  ulLieux.addEventListener("click", (ev) => {
    const b = ev.target.closest("button[data-i]"); if (!b) return;
    const l = lieux[b.dataset.i].couche;
    const pos = l.getLatLng ? l.getLatLng() : l.getBounds().getCenter();
    carte.setView(pos, 19); l.openPopup(pos);
    if (window.matchMedia("(max-width: 860px)").matches) panneau.classList.add("replie");
  });

  // ================================================================ onglets
  const panneau = document.getElementById("panneau");
  let vue = "couches";
  function ouvrir(v, depuisOnglet) {
    if (depuisOnglet && v === vue && window.matchMedia("(max-width: 860px)").matches) { panneau.classList.toggle("replie"); return; }
    panneau.classList.remove("replie");
    vue = v;
    document.querySelectorAll(".panneau-onglets button").forEach(b => b.setAttribute("aria-selected", b.dataset.vue === v));
    document.querySelectorAll(".vue").forEach(s => s.hidden = s.dataset.vue !== v);
    document.getElementById("carte").classList.toggle("mode-pointage", v === "signaler");
    setTimeout(() => carte.invalidateSize(), 60);
  }
  document.querySelector(".panneau-onglets").addEventListener("click", (ev) => {
    const b = ev.target.closest("button[data-vue]"); if (b) ouvrir(b.dataset.vue, true);
  });
  document.getElementById("btn-signaler-flottant").addEventListener("click", () => ouvrir("signaler"));

  // ================================================================ signalement
  function popupSignalement(p) {
    const t = typeSig(p.type_sig);
    const photos = (p.photos || []).filter(Boolean);
    return `<h3>${e(p.titre || t.libelle)}${p.exemple ? ' <span class="badge-fictif">Exemple</span>' : ""}</h3>
      <p class="popup-meta">${e(p.reference || "")}, ${P.dateCourte(p.date_creation)}</p>
      ${photos.length ? `<div class="popup-photos">${photos.map(u => `<a href="${e(u)}" target="_blank" rel="noopener"><img src="${e(u)}" alt="Photo du signalement"></a>`).join("")}</div>` : ""}
      <p>${e(p.description)}</p>${p.adresse ? `<p class="popup-meta">${e(p.adresse)}</p>` : ""}
      <p><span class="popup-statut">${e(p.statut_libelle || P.LIBELLES_STATUT[p.statut] || p.statut)}</span>
      ${p.nb_soutiens ? `<span class="popup-meta"> ${p.nb_soutiens} habitant(s) l'ont aussi constaté</span>` : ""}</p>
      ${p.commentaire_moderation ? `<p class="popup-meta">PRODEV4 : ${e(p.commentaire_moderation)}</p>` : ""}`;
  }

  const sel = document.getElementById("sig-type");
  if (P.connecte) {
    try {
      const t = await fetch(C.API_URL.replace(/\/$/, "") + "/api/types-signalement").then(r => r.json());
      TYPES_SIG = t.map(x => ({ ...x, icone: (TYPES_SIG.find(y => y.code === x.code) || {}).icone || "circle-help" }));
    } catch (err) { /* nomenclature locale conservée */ }
  }
  sel.innerHTML = `<option value="">Choisissez un type</option>` + TYPES_SIG.map(t => `<option value="${t.code}">${e(t.libelle)}</option>`).join("");
  const photos = P.selecteurPhotos(document.getElementById("sig-photos"));

  let position = null, repere = null;
  const affPos = document.getElementById("position-choisie");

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
    if (distancePerimetre(ll) > 300) {
      P.toast("Ce point est hors du périmètre PRODEV4 (Unités 03 et 04). Placez-le dans la zone délimitée.", true);
      return;
    }
    position = ll;
    if (!repere) {
      repere = L.marker(ll, { icon: marqueur("#C8432B", "megaphone", "nouveau"), draggable: true, title: "Emplacement du signalement", zIndexOffset: 1000 }).addTo(carte);
      repere.on("dragend", () => placer(repere.getLatLng(), "glisser"));
    } else repere.setLatLng(ll);
    affPos.hidden = false;
    affPos.textContent = (source === "gps" ? "Votre position est retenue. " : "Emplacement retenu. ") + "Vous pouvez déplacer le repère pour l'ajuster.";
  }

  carte.on("click", (ev) => { if (vue === "signaler") placer(ev.latlng, "carte"); });
  // « Modifier la fiche » (profils autorisés)
  carte.on("popupopen", (ev) => {
    P.icones();
    const b = ev.popup.getElement().querySelector("[data-modifier]");
    if (!b) return;
    b.addEventListener("click", async () => {
      const couche = b.dataset.modifier, couches = ev.popup._source;
      const props = couches && couches.feature ? couches.feature.properties : null;
      if (!props) return;
      carte.closePopup();
      const r = await P.edition.ouvrir(couche, props);
      if (!r) return;
      const def = COUCHES.find(d => d.id === couche);
      carte.removeLayer(etat[couche].calque);
      for (let i = lieux.length - 1; i >= 0; i--) if (lieux[i].couche && lieux[i].couche.feature && etat[couche].calque.hasLayer(lieux[i].couche)) lieux.splice(i, 1);
      etat[couche] = null;
      (await charger(def)).calque.addTo(carte);
      rendreLieux(document.getElementById("recherche").value);
    });
  });
  // « Signaler ce lampadaire » depuis une fiche
  carte.on("popupopen", (ev) => {
    const b = ev.popup.getElement().querySelector("[data-signaler]");
    if (b) b.addEventListener("click", () => {
      carte.closePopup(); ouvrir("signaler");
      sel.value = b.dataset.signaler;
      placer(L.latLng(+b.dataset.lat, +b.dataset.lon), "fiche");
      document.getElementById("sig-description").focus();
    });
  });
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
    const btn = ev.target.querySelector("button[type=submit]");
    btn.disabled = true;
    try {
      const r = await P.envoyerSignalement({
        type_sig: sel.value, description: desc.value.trim(),
        lon: +position.lng.toFixed(7), lat: +position.lat.toFixed(7), photos: photos.valeurs(),
        adresse: document.getElementById("sig-adresse").value.trim() || null,
        contact_nom: document.getElementById("sig-nom").value.trim() || null,
        contact_tel: document.getElementById("sig-tel").value.trim() || null
      });
      const recu = document.getElementById("recu");
      recu.hidden = false;
      recu.innerHTML = `Signalement envoyé. Votre référence :<strong>${e(r.reference)}</strong>Notez-la pour suivre son traitement dans l'onglet Suivi.`;
      recu.scrollIntoView({ block: "nearest" });
      ev.target.reset(); photos.vider(); affPos.hidden = true; position = null;
      if (repere) { carte.removeLayer(repere); repere = null; }
      // rechargement de la couche
      if (etat.signalements) carte.removeLayer(etat.signalements.calque);
      for (let i = lieux.length - 1; i >= 0; i--) if (/^(SIG)-/.test(lieux[i].detail || "")) lieux.splice(i, 1);
      etat.signalements = null;
      (await charger(COUCHES.find(c => c.id === "signalements"))).calque.addTo(carte);
      document.querySelector('[data-id="signalements"]').checked = true;
      rendreLieux();
    } catch (x) {
      err.textContent = x.message || "Le signalement n'a pas pu être envoyé. Réessayez dans un instant.";
    } finally { btn.disabled = false; }
  });

  // ================================================================ suivi
  document.getElementById("form-suivi").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const zone = document.getElementById("suivi-resultat");
    const ref = document.getElementById("suivi-ref").value;
    if (!ref.trim()) return;
    try {
      const s = await P.suivi(ref);
      const histo = s.historique && s.historique.length ? s.historique : [{ statut: s.statut, date: s.date_creation }];
      zone.innerHTML = `<p><strong>${e(s.reference)}</strong> : ${e(s.type_libelle || typeSig(s.type_sig).libelle)}</p>
        <p><span class="etiquette st-${e(s.statut)}">${e(s.statut_libelle || P.LIBELLES_STATUT[s.statut])}</span></p>
        ${s.commentaire ? `<p class="aide">PRODEV4 : ${e(s.commentaire)}</p>` : ""}
        <ol class="chrono">${[{ statut: "DEPOSE", date: s.date_creation }, ...histo.filter(h => h.statut !== "NOUVEAU")]
          .map(h => `<li>${h.statut === "DEPOSE" ? "Signalement déposé" : e(P.LIBELLES_STATUT[h.statut] || h.statut)}<small>${P.dateCourte(h.date)}</small></li>`).join("")}</ol>`;
    } catch (x) { zone.innerHTML = `<p class="erreur-form">${e(x.message)}</p>`; }
  });

  // ================================================================ liens directs
  function suivreAdresse() {
    const h = location.hash;
    if (h === "#signaler") ouvrir("signaler");
    const m = h.match(/^#evt=(.+)$/);
    if (m) {
      const def = COUCHES.find(d => d.id === "evenements");
      charger(def).then(st => {
        st.calque.addTo(carte);
        document.querySelector('[data-id="evenements"]').checked = true;
        st.calque.eachLayer(l => { if (l.slug === m[1]) { carte.setView(l.getLatLng(), 18); l.openPopup(); } });
      });
    }
    const s = h.match(/^#suivi=(.+)$/);
    if (s) { ouvrir("suivi"); document.getElementById("suivi-ref").value = decodeURIComponent(s[1]); document.getElementById("form-suivi").requestSubmit(); }
  }
  window.addEventListener("hashchange", suivreAdresse);
  suivreAdresse();
  P.icones();
})();
