/* PRODEV4 - éléments communs (V2) : en-tête, pied de page, session, couche de données
 *
 * Deux modes, même interface :
 *  - démonstration (API_URL vide) : données lues dans /data, actions conservées dans le navigateur ;
 *  - connecté : tout passe par l'API PostGIS (voir docker-compose.yml).
 */
(function () {
  const C = window.PRODEV4_CONFIG;
  const page = document.body.dataset.page;
  const BASE_API = (C.API_URL || "").replace(/\/$/, "");

  // Profils : identiques à ref.profil (database/05_utilisateurs_securite.sql)
  const PROFILS = {
    RESIDENT: { libelle: "Résident", icone: "house", desc: "Signaler, publier des annonces, suivre ses demandes",
      perm: ["signalement.creer", "annonce.creer", "demande.creer", "compte.lire_siens"] },
    AGENT_TERRAIN: { libelle: "Agent de terrain", icone: "clipboard-list", desc: "Collecte du référentiel et du recensement",
      perm: ["signalement.creer", "annonce.creer", "demande.creer", "compte.lire_siens", "referentiel.editer", "recensement.editer", "signalement.lire_tout"] },
    OPERATEUR_QSAFE: { libelle: "Opérateur Qsafe", icone: "cctv", desc: "Supervision des caméras et journal de sécurité",
      perm: ["signalement.creer", "compte.lire_siens", "camera.superviser", "incident.creer", "signalement.lire_tout"] },
    GESTIONNAIRE: { libelle: "Gestionnaire PRODEV4", icone: "shield-check", desc: "Modération, demandes, tableau de bord, Qsafe",
      perm: ["signalement.creer", "annonce.creer", "demande.creer", "compte.lire_siens", "signalement.lire_tout", "signalement.moderer",
        "annonce.moderer", "demande.traiter", "agenda.editer", "phototheque.editer", "camera.superviser", "incident.creer",
        "tableau_de_bord.lire", "referentiel.editer"] },
    PARTENAIRE_MAIRIE: { libelle: "Partenaire mairie / régie", icone: "landmark", desc: "Reçoit et clôture les signalements transmis",
      perm: ["compte.lire_siens", "signalement.lire_tout", "signalement.traiter", "tableau_de_bord.lire"] },
    ADMINISTRATEUR: { libelle: "Administrateur", icone: "key-round", desc: "Toutes les permissions, gestion des comptes", perm: ["*"] }
  };

  // ------------------------------------------------------------ stockage local
  const LS = {
    lire(cle, defaut) { try { const v = localStorage.getItem("prodev4_" + cle); return v ? JSON.parse(v) : defaut; } catch (e) { return (LS._m || {})[cle] ?? defaut; } },
    ecrire(cle, val) { try { localStorage.setItem("prodev4_" + cle, JSON.stringify(val)); } catch (e) { (LS._m = LS._m || {})[cle] = val; } },
    effacer(cle) { try { localStorage.removeItem("prodev4_" + cle); } catch (e) { if (LS._m) delete LS._m[cle]; } }
  };

  // ------------------------------------------------------------ session
  const session = () => LS.lire("session", null);
  const peut = (perm) => { const s = session(); return !!s && (s.permissions.includes("*") || s.permissions.includes(perm)); };

  // ------------------------------------------------------------ en-tête
  const liens = [
    ["index.html", "accueil", "Accueil"], ["projets.html", "projets", "Projets"], ["agenda.html", "agenda", "Agenda"],
    ["carte.html", "carte", "Carte"], ["annonces.html", "annonces", "Annonces"], ["phototheque.html", "phototheque", "Photos"],
    ["demarches.html", "demarches", "Démarches"]
  ];
  const entete = document.getElementById("entete");
  if (entete) {
    const s = session();
    entete.className = "entete";
    entete.innerHTML = `<div class="conteneur">
      <a class="marque" href="index.html"><img src="assets/img/logo-prodev4-192.png" alt="" width="48" height="48"><span>PRODEV4<small>Unité 04, Parcelles Assainies</small></span></a>
      <button class="menu-mobile" aria-expanded="false" aria-controls="nav-principale" aria-label="Ouvrir le menu"><i data-lucide="menu"></i></button>
      <nav class="nav" id="nav-principale" aria-label="Navigation principale">
        ${liens.map(([h, id, t]) => `<a href="${h}"${id === page ? ' aria-current="page"' : ""}>${t}</a>`).join("")}
        <a class="lien-compte" href="${s ? "espace.html" : "connexion.html"}"${page === "espace" || page === "connexion" ? ' aria-current="page"' : ""}>
          <i data-lucide="${s ? "user-round-check" : "log-in"}"></i>${s ? echapper(s.nom.split(" ")[0]) : "Se connecter"}</a>
        <a class="bouton bouton-signaler" href="carte.html#signaler"><i data-lucide="megaphone"></i>Signaler</a>
      </nav></div>`;
    const btn = entete.querySelector(".menu-mobile"), nav = entete.querySelector(".nav");
    btn.addEventListener("click", () => {
      const o = nav.classList.toggle("ouvert");
      btn.setAttribute("aria-expanded", o);
      btn.setAttribute("aria-label", o ? "Fermer le menu" : "Ouvrir le menu");
    });
  }

  const pied = document.getElementById("pied");
  if (pied) {
    pied.className = "pied";
    pied.innerHTML = `<div class="conteneur">
      <div class="bloc-logo"><img src="assets/img/logo-prodev4-192.png" alt="Logo PRODEV4" width="84" height="84">
        <div><h2>PRODEV4</h2><p>Projet de développement de l'Unité 04, association citoyenne des Parcelles Assainies, commune de Golf Sud (Dakar).<br>S'unir, bâtir, embellir.</p></div></div>
      <div><h2>Le projet</h2><ul><li><a href="projets.html">Projets</a></li><li><a href="agenda.html">Agenda</a></li><li><a href="phototheque.html">Photothèque</a></li></ul></div>
      <div><h2>Services</h2><ul><li><a href="carte.html">Carte du quartier</a></li><li><a href="carte.html#signaler">Signaler un problème</a></li><li><a href="annonces.html">Petites annonces</a></li><li><a href="demarches.html">Démarches</a></li></ul></div>
      <div><h2>Contact</h2><ul><li><a href="mailto:${C.CONTACT_EMAIL}">${C.CONTACT_EMAIL}</a></li><li><a href="connexion.html">Espace membres</a></li>
        <li><a href="${C.ARTICLE_PRESSE}" rel="noopener" target="_blank">PRODEV4 dans la presse</a></li></ul></div>
      <p class="credits">Fonds de carte © contributeurs OpenStreetMap, imagerie Esri. Données du quartier : PRODEV4, WGS 84 (EPSG:4326). Les couches du référentiel urbain contiennent des données fictives en attendant la campagne de collecte.</p>
    </div>`;
  }

  // ------------------------------------------------------------ accès aux données
  async function api(chemin, options = {}) {
    const s = session();
    const h = { ...(options.body && !(options.body instanceof FormData) ? { "Content-Type": "application/json" } : {}), ...(s && s.jeton ? { Authorization: "Bearer " + s.jeton } : {}) };
    const r = await fetch(BASE_API + chemin, { ...options, headers: h });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 && s && s.jeton) { LS.effacer("session"); }
    if (!r.ok) throw new Error(j.detail ? (typeof j.detail === "string" ? j.detail : "Données invalides : vérifiez le formulaire.") : "Le service ne répond pas. Réessayez dans un instant.");
    return j;
  }
  // les médias envoyés (photos) sont servis par le serveur de l'API
  const media = (u) => (u && BASE_API && u.startsWith("/media/")) ? BASE_API + u : u;
  const medias = (o, champs) => { champs.forEach(c => { if (Array.isArray(o[c])) o[c] = o[c].map(media); else if (o[c]) o[c] = media(o[c]); }); return o; };
  const local = (f) => fetch(f).then(r => { if (!r.ok) throw new Error(f); return r.json(); });
  const maintenantISO = () => new Date().toISOString();
  const refDemo = (prefixe, n) => `${prefixe}-LOCAL-${String(n).padStart(4, "0")}`;

  // état de démonstration : créations locales + changements de statut faits dans l'espace admin
  const demo = {
    lire: () => LS.lire("demo", { signalements: [], annonces: [], demandes: [], incidents: [], maj: {} }),
    ecrire: (d) => LS.ecrire("demo", d)
  };

  const FICHIERS = {
    zone_intervention: "data/limites_quartiers.geojson",
    equipements_reels: "data/points_remarquables.geojson",
    quartiers: "data/referentiel/quartiers.geojson",
    ilots: "data/referentiel/ilots.geojson",
    batiments: "data/referentiel/batiments.geojson",
    voirie: "data/referentiel/voirie.geojson",
    eclairage: "data/referentiel/eclairage.geojson",
    reseaux: "data/referentiel/reseaux.geojson",
    ouvrages: "data/referentiel/ouvrages.geojson",
    transport_lignes: "data/referentiel/transport_lignes.geojson",
    transport_arrets: "data/referentiel/transport_arrets.geojson",
    stationnement: "data/referentiel/stationnement.geojson",
    zones_inondables: "data/referentiel/zones_inondables.geojson",
    cameras: "data/referentiel/cameras.geojson",
    arbres: "data/referentiel/arbres.geojson",
    parcelles: "data/referentiel/parcelles.geojson"
  };

  // identifiant de chaque entité en démonstration (codes uniques des fichiers GeoJSON)
  const CLES_DEMO = { batiments: "code_bat", voirie: "code_voie", eclairage: "num_poteau", reseaux: "code_troncon", ouvrages: "code_ouvrage",
    stationnement: "nom", zones_inondables: "nom", transport_arrets: "nom_arret", equipements: "nom", cameras: "code_camera", arbres: "code_arbre" };
  function appliquerMaj(nom, fc) {
    const m = (LS.lire("referentiel_maj", {}))[nom];
    if (!m || !CLES_DEMO[nom]) return fc;
    fc.features.forEach(f => { const x = m[f.properties[CLES_DEMO[nom]]]; if (x) Object.assign(f.properties, x); });
    return fc;
  }
  let seeds = null;   // éléments en attente pour la démonstration de l'administration
  const moderationDemo = async () => seeds || (seeds = await local("data/moderation_demo.json"));

  const P = window.PRODEV4 = {
    connecte: Boolean(BASE_API),
    PROFILS, session, peut, LS,

    // ---------------- contenus
    programmes: () => local("data/programmes.json"),
    demarches: () => local("data/demarches.json"),
    ecoles: () => P.connecte ? api("/api/couches/ecoles").then(fc => Object.fromEntries(fc.features.map(f => [f.properties.nom, f.properties]))) : local("data/referentiel/ecoles.json"),

    async evenements() {
      if (P.connecte) {
        const fc = await api("/api/evenements");
        return fc.features.map(f => ({ ...f.properties, coords: f.geometry ? f.geometry.coordinates : null }));
      }
      return (await local("data/agenda.json")).evenements;
    },

    async couche(nom) {
      if (P.connecte) return api("/api/couches/" + nom);
      if (nom === "equipements") {
        const [a, b] = await Promise.all([local(FICHIERS.equipements_reels), local("data/referentiel/equipements_fictifs.geojson")]);
        return appliquerMaj(nom, { type: "FeatureCollection", features: [...a.features, ...b.features] });
      }
      if (nom === "cameras") {   // public : position et statut uniquement
        const fc = appliquerMaj("cameras", await local(FICHIERS.cameras));
        return { type: "FeatureCollection", features: fc.features.filter(f => f.properties.statut !== "EN_PROJET")
          .map(f => ({ ...f, properties: { code_camera: f.properties.code_camera, nom: f.properties.nom, statut: f.properties.statut, donnees_fictives: true } })) };
      }
      return FICHIERS[nom] ? appliquerMaj(nom, await local(FICHIERS[nom])) : { type: "FeatureCollection", features: [] };
    },

    // Mise à jour d'une fiche du référentiel (droits vérifiés par l'API en mode connecté)
    async majEntite(couche, cle, valeurs) {
      if (P.connecte) return api(`/api/admin/referentiel/${couche}/${encodeURIComponent(cle)}`, { method: "PATCH", body: JSON.stringify(valeurs) });
      const tout = LS.lire("referentiel_maj", {});
      tout[couche] = tout[couche] || {};
      const s = session();
      tout[couche][cle] = { ...(tout[couche][cle] || {}), ...valeurs, date_releve: new Date().toISOString().slice(0, 10), releve_par: s ? s.nom : null };
      LS.ecrire("referentiel_maj", tout);
      journalDemo("referentiel." + couche, String(cle), valeurs);
    },

    // ---------------- signalements
    async signalements() {
      if (P.connecte) { const fc = await api("/api/signalements"); fc.features.forEach(f => medias(f.properties, ["photos", "photo_url"])); return fc; }
      const d = demo.lire();
      const ex = (await local("data/signalements_demo.geojson")).features;
      const tous = [...d.signalements, ...ex].map(f => {
        const m = d.maj[f.properties.reference];
        return m ? { ...f, properties: { ...f.properties, ...m } } : f;
      });
      return { type: "FeatureCollection", features: tous.filter(f => f.properties.statut !== "REJETE") };
    },

    async envoyerPhoto(fichier) {
      if (P.connecte) {
        const fd = new FormData(); fd.append("fichier", fichier);
        return (await api("/api/photos", { method: "POST", body: fd })).url;   // chemin relatif, préfixé à l'affichage
      }
      return compresser(fichier, 900, .72);   // démonstration : image réduite conservée dans le navigateur
    },

    async envoyerSignalement(s) {
      if (P.connecte) return api("/api/signalements", { method: "POST", body: JSON.stringify(s) });
      const d = demo.lire();
      const reference = refDemo("SIG", d.signalements.length + 1);
      d.signalements.unshift({
        type: "Feature", geometry: { type: "Point", coordinates: [s.lon, s.lat] },
        properties: { reference, type_sig: s.type_sig, titre: s.titre, description: s.description, adresse: s.adresse,
          photos: s.photos || [], contact_nom: s.contact_nom, contact_tel: s.contact_tel, statut: "NOUVEAU",
          statut_libelle: "Nouveau", nb_soutiens: 0, date_creation: maintenantISO(), local: true }
      });
      ecrireOuAlerter(d);
      return { reference };
    },

    async suivi(reference) {
      if (P.connecte) return api("/api/signalements/suivi/" + encodeURIComponent(reference.trim()));
      const fc = await P.signalements();
      const f = fc.features.find(x => x.properties.reference.toUpperCase() === reference.trim().toUpperCase());
      if (!f) throw new Error("Aucun signalement ne porte cette référence. Vérifiez-la sur votre reçu.");
      return { ...f.properties, commentaire: f.properties.commentaire_moderation };
    },

    // ---------------- annonces
    async annonces() {
      if (P.connecte) return (await api("/api/annonces")).map(a => medias(a, ["photos"]));
      const d = demo.lire();
      const ex = (await local("data/annonces.json")).annonces.map(a => ({ ...a, statut: "PUBLIEE", exemple: true }));
      return [...d.annonces.map(a => ({ ...a, ...(d.maj[a.reference] || {}) })), ...ex]
        .filter(a => a.statut === "PUBLIEE")
        .sort((a, b) => new Date(b.date_publication || b.date_creation) - new Date(a.date_publication || a.date_creation));
    },
    rubriques: async () => (await local("data/annonces.json")).rubriques,

    async publierAnnonce(a) {
      if (P.connecte) return api("/api/annonces", { method: "POST", body: JSON.stringify(a) });
      const d = demo.lire();
      const reference = refDemo("ANN", d.annonces.length + 1);
      d.annonces.unshift({ ...a, reference, statut: "EN_ATTENTE", date_creation: maintenantISO(), local: true });
      ecrireOuAlerter(d);
      return { reference, statut: "EN_ATTENTE" };
    },

    // ---------------- photothèque
    async phototheque() {
      if (P.connecte) {
        const albums = await api("/api/phototheque");
        return albums.map(a => ({ ...medias(a, ["couverture"]), date: a.date_album, programme: a.code_prog,
          photos: (a.photos || []).map(ph => medias(ph, ["fichier", "vignette"])) }));
      }
      return (await local("data/phototheque.json")).albums;
    },

    // ---------------- démarches
    async envoyerDemande(dm) {
      if (P.connecte) return api("/api/demandes", { method: "POST", body: JSON.stringify(dm) });
      const d = demo.lire();
      const reference = refDemo("DEM", d.demandes.length + 1);
      d.demandes.unshift({ ...dm, reference, statut: "RECUE", date_creation: maintenantISO() });
      ecrireOuAlerter(d);
      return { reference };
    },

    // ---------------- comptes
    async connexion(identifiant, mot_de_passe) {
      const r = await api("/api/auth/connexion", { method: "POST", body: JSON.stringify({ identifiant, mot_de_passe }) });
      LS.ecrire("session", { jeton: r.jeton, nom: r.utilisateur.nom, profil: r.utilisateur.profil, permissions: r.utilisateur.permissions, statut_compte: r.utilisateur.statut_compte });
      return session();
    },
    async inscription(donnees) {
      const r = await api("/api/auth/inscription", { method: "POST", body: JSON.stringify(donnees) });
      LS.ecrire("session", { jeton: r.jeton, nom: r.utilisateur.nom, profil: r.utilisateur.profil, permissions: r.utilisateur.permissions, statut_compte: r.utilisateur.statut_compte });
      return session();
    },
    connexionDemo(profil) {
      const p = PROFILS[profil];
      LS.ecrire("session", { jeton: null, demo: true, nom: { RESIDENT: "Awa Diop", AGENT_TERRAIN: "Moussa Ndiaye", OPERATEUR_QSAFE: "Cheikh Fall",
        GESTIONNAIRE: "Fatou Sarr", PARTENAIRE_MAIRIE: "Service technique", ADMINISTRATEUR: "Administrateur" }[profil] + " (démo)",
        profil, permissions: p.perm });
      return session();
    },
    deconnexion() { LS.effacer("session"); },
    inscriptionDemo(donnees) {
      const d = demo.lire();
      d.comptes = d.comptes || [];
      const id = "DEMO-U" + String(d.comptes.length + 1).padStart(3, "0");
      d.comptes.unshift({ id_utilisateur: id, nom_complet: donnees.nom_complet, email: donnees.email, telephone: donnees.telephone,
        id_quart: donnees.id_quart, num_villa: donnees.num_villa, profil: "RESIDENT", statut_compte: "EN_ATTENTE", actif: true, date_creation: maintenantISO() });
      ecrireOuAlerter(d);
      return id;
    },

    async mesDonnees() {
      if (P.connecte) {
        const [s, a, dm] = await Promise.all([api("/api/moi/signalements"), api("/api/moi/annonces"), api("/api/moi/demandes")]);
        return { signalements: s.features.map(f => f.properties), annonces: a, demandes: dm };
      }
      const d = demo.lire();
      return { signalements: d.signalements.map(f => ({ ...f.properties, ...(d.maj[f.properties.reference] || {}) })),
        annonces: d.annonces.map(a => ({ ...a, ...(d.maj[a.reference] || {}) })),
        demandes: d.demandes.map(x => ({ ...x, ...(d.maj[x.reference] || {}) })) };
    },

    // ---------------- administration
    admin: {
      async signalements() {
        if (P.connecte) return (await api("/api/admin/signalements")).map(x => medias(x, ["photos"]));
        const fc = await P.signalements();
        const d = demo.lire();
        const rejetes = d.signalements.filter(f => (d.maj[f.properties.reference] || {}).statut === "REJETE");
        return [...fc.features, ...rejetes].map(f => ({ ...f.properties, id_sig: f.properties.reference, lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] }));
      },
      async majSignalement(id, statut, commentaire) {
        if (P.connecte) return api("/api/admin/signalements/" + id, { method: "PATCH", body: JSON.stringify({ statut, commentaire }) });
        majLocale(id, { statut, statut_libelle: LIBELLES_STATUT[statut], ...(commentaire ? { commentaire_moderation: commentaire } : {}),
          ...(statut === "RESOLU" ? { date_resolution: maintenantISO() } : {}) }, "signalement.statut");
      },
      async annonces() {
        if (P.connecte) return (await api("/api/admin/annonces")).map(x => medias(x, ["photos"]));
        const d = demo.lire(), sd = await moderationDemo();
        return [...d.annonces, ...sd.annonces].map(a => ({ ...a, id_annonce: a.reference, ...(d.maj[a.reference] || {}) }));
      },
      async majAnnonce(id, statut, motif_refus) {
        if (P.connecte) return api("/api/admin/annonces/" + id, { method: "PATCH", body: JSON.stringify({ statut, motif_refus }) });
        majLocale(id, { statut, motif_refus, ...(statut === "PUBLIEE" ? { date_publication: maintenantISO() } : {}) }, "annonce." + statut.toLowerCase());
      },
      async demandes() {
        if (P.connecte) return api("/api/admin/demandes");
        const d = demo.lire(), sd = await moderationDemo();
        return [...d.demandes, ...sd.demandes].map(x => ({ ...x, id_demande: x.reference, ...(d.maj[x.reference] || {}) }));
      },
      async majDemande(id, statut, reponse) {
        if (P.connecte) return api("/api/admin/demandes/" + id, { method: "PATCH", body: JSON.stringify({ statut, reponse }) });
        majLocale(id, { statut, ...(reponse ? { reponse } : {}) }, "demande.statut");
      },
      async cameras() {
        if (P.connecte) return api("/api/admin/cameras");
        return appliquerMaj("cameras", await local(FICHIERS.cameras));
      },
      async incidents() {
        if (P.connecte) return api("/api/admin/incidents");
        return demo.lire().incidents;
      },
      async nouvelIncident(i) {
        if (P.connecte) return api("/api/admin/incidents", { method: "POST", body: JSON.stringify(i) });
        const d = demo.lire();
        d.incidents.unshift({ ...i, id_incident: d.incidents.length + 1, date_evt: maintenantISO() });
        ecrireOuAlerter(d);
      },
      async tableauDeBord() {
        if (P.connecte) return api("/api/admin/tableau-de-bord");
        const [sig, ann, dem, cams, ref] = await Promise.all([P.admin.signalements(), P.admin.annonces(), P.admin.demandes(), P.admin.cameras(), P.syntheseReferentiel()]);
        const parStatut = {}; sig.forEach(s => parStatut[s.statut] = (parStatut[s.statut] || 0) + 1);
        const c = {}; cams.features.forEach(f => c[f.properties.statut] = (c[f.properties.statut] || 0) + 1);
        const resolus = sig.filter(s => s.date_resolution);
        return { signalements_par_statut: parStatut,
          signalements_30j: sig.filter(s => Date.now() - new Date(s.date_creation) < 30 * 864e5).length,
          delai_moyen_j: resolus.length ? (resolus.reduce((t, s) => t + (new Date(s.date_resolution) - new Date(s.date_creation)) / 864e5, 0) / resolus.length).toFixed(1) : null,
          annonces_en_attente: ann.filter(a => a.statut === "EN_ATTENTE").length,
          demandes_ouvertes: dem.filter(x => ["RECUE", "EN_COURS"].includes(x.statut)).length,
          cameras: c, comptes_actifs: null, comptes_en_attente: (await P.admin.utilisateurs()).filter(u => u.statut_compte === "EN_ATTENTE").length, referentiel: ref };
      },
      async utilisateurs() {
        if (P.connecte) return api("/api/admin/utilisateurs");
        const d = demo.lire(), sd = await moderationDemo();
        return [...(d.comptes || []), ...sd.comptes].map(u => ({ ...u, ...(d.maj[u.id_utilisateur] || {}) }));
      },
      async majUtilisateur(id, m) {
        if (P.connecte) return api("/api/admin/utilisateurs/" + id, { method: "PATCH", body: JSON.stringify(m) });
        majLocale(id, m, "compte.modifier");
      },
      async journal() { return P.connecte ? api("/api/admin/journal") : LS.lire("journal_demo", []); },
      async ajouterAlbum(a) { return api("/api/admin/albums", { method: "POST", body: JSON.stringify(a) }); },
      async ajouterPhoto(slug, fichier, legende) {
        const fd = new FormData(); fd.append("fichier", fichier); if (legende) fd.append("legende", legende);
        return api(`/api/admin/albums/${encodeURIComponent(slug)}/photos`, { method: "POST", body: fd });
      },
      async masquerPhoto(id) { return api(`/api/admin/photos/${id}`, { method: "PATCH", body: JSON.stringify({ publie: false }) }); }
    },

    async syntheseReferentiel() {
      if (P.connecte) return (await api("/api/stats")).referentiel;
      const [bat, voi, ecl, ouv, cam, arb] = await Promise.all(["batiments", "voirie", "eclairage", "ouvrages", "cameras", "arbres"].map(n => n === "arbres" ? P.couche(n) : local(FICHIERS[n])));
      const hab = bat.features.filter(f => f.properties.type_bat === "HABITATION");
      const arbresSuivis = arb.features.filter(f => f.properties.etat !== "REMPLACE");
      const L = voi.features.map(f => [f.properties.etat, longueur(f.geometry)]);
      const total = L.reduce((t, x) => t + x[1], 0);
      const lamp = ecl.features.filter(f => f.properties.lampadaire);
      return { nb_batiments: bat.features.length,
        nb_batiments_inondables: bat.features.filter(f => f.properties.expose_inondation).length,
        km_voirie: (total / 1000).toFixed(1),
        pct_voirie_mauvais_etat: (100 * L.filter(x => x[0] === "MAUVAIS").reduce((t, x) => t + x[1], 0) / total).toFixed(0),
        nb_lampadaires: lamp.length,
        nb_lampadaires_defaillants: lamp.filter(f => f.properties.etat_fonctionnement !== "ALLUME").length,
        nb_ouvrages_obstrues: ouv.features.filter(f => f.properties.obstrue).length,
        nb_cameras_en_ligne: cam.features.filter(f => f.properties.statut === "EN_LIGNE").length,
        nb_arbres: arb.features.filter(f => f.properties.etat !== "ABATTU").length,
        pct_arbres_vivants: (100 * arbresSuivis.filter(f => ["VIVANT", "FRAGILE"].includes(f.properties.etat)).length / arbresSuivis.length).toFixed(0),
        pct_plaques_posees: (100 * hab.filter(f => f.properties.plaque_adresse === "POSEE").length / hab.length).toFixed(0),
        contient_donnees_fictives: true };
    },

    // ------------------------------------------------------------ utilitaires
    dateLongue: (d) => new Date(d).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Dakar" }),
    dateCourte: (d) => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Dakar" }),
    heure: (d) => new Date(d).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Dakar" }),
    jour: (d) => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", timeZone: "Africa/Dakar" }),
    moisCourt: (d) => new Date(d).toLocaleDateString("fr-FR", { month: "short", timeZone: "Africa/Dakar" }).replace(".", ""),
    moisAnnee: (d) => { const s = new Date(d).toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "Africa/Dakar" }); return s[0].toUpperCase() + s.slice(1); },
    media,
    fcfa: (n) => n == null ? "" : new Intl.NumberFormat("fr-FR").format(n) + " FCFA",
    echapper,
    LIBELLES_STATUT: null,

    toast(msg, erreur) {
      const t = document.createElement("div");
      t.className = "toast" + (erreur ? " erreur" : "");
      t.setAttribute("role", erreur ? "alert" : "status");
      t.textContent = msg;
      document.body.appendChild(t);
      setTimeout(() => t.remove(), 5500);
    },
    icones() { if (window.lucide) window.lucide.createIcons(); },

    // Sélecteur de photos réutilisable (signalements, annonces) : max 4, réduites côté navigateur
    selecteurPhotos(conteneur, max = 4) {
      const urls = [];
      const rendre = () => {
        conteneur.innerHTML = urls.map((u, i) => `<figure><img src="${u}" alt="Photo ${i + 1}"><button type="button" data-i="${i}" aria-label="Retirer la photo ${i + 1}"><i data-lucide="x"></i></button></figure>`).join("")
          + (urls.length < max ? `<label class="ajout-photo"><span><i data-lucide="camera"></i>Ajouter</span><input type="file" accept="image/*" capture="environment"></label>` : "");
        P.icones();
      };
      conteneur.addEventListener("click", (e) => { const b = e.target.closest("button[data-i]"); if (b) { urls.splice(+b.dataset.i, 1); rendre(); } });
      conteneur.addEventListener("change", async (e) => {
        const f = e.target.files && e.target.files[0]; if (!f) return;
        if (!f.type.startsWith("image/")) return P.toast("Choisissez une image (photo).", true);
        try { urls.push(await P.envoyerPhoto(f)); rendre(); }
        catch (x) { P.toast(x.message || "La photo n'a pas pu être envoyée.", true); }
      });
      rendre();
      return { valeurs: () => urls.slice(), vider: () => { urls.length = 0; rendre(); } };
    },

    ics(e) {
      const f = (d) => new Date(d).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
      const fin = e.date_fin || new Date(new Date(e.date_debut).getTime() + 2 * 3600e3).toISOString();
      const txt = (s) => String(s || "").replace(/([,;\\])/g, "\\$1").replace(/\n/g, "\\n");
      const contenu = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//PRODEV4//Agenda//FR", "BEGIN:VEVENT",
        `UID:${e.slug}@prodev4`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(e.date_debut)}`, `DTEND:${f(fin)}`,
        `SUMMARY:${txt(e.titre)}`, `LOCATION:${txt((e.lieu || "") + ", Unité 04, Parcelles Assainies, Golf Sud, Dakar")}`,
        `DESCRIPTION:${txt(e.resume)}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([contenu], { type: "text/calendar" }));
      a.download = e.slug + ".ics"; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
  };

  const LIBELLES_STATUT = P.LIBELLES_STATUT = { NOUVEAU: "Nouveau", VALIDE: "Validé par la modération", TRANSMIS: "Transmis au service compétent",
    EN_COURS: "Intervention en cours", RESOLU: "Résolu", REJETE: "Rejeté / doublon" };

  function majLocale(ref, changements, action) {
    const d = demo.lire();
    d.maj[ref] = { ...(d.maj[ref] || {}), ...changements };
    ecrireOuAlerter(d);
    journalDemo(action, ref, changements);
  }
  function journalDemo(action, objet, details) {
    const j = LS.lire("journal_demo", []);
    j.unshift({ date_evt: maintenantISO(), nom_complet: (session() || {}).nom, action, objet, details });
    LS.ecrire("journal_demo", j.slice(0, 200));
  }
  function ecrireOuAlerter(d) {
    try { localStorage.setItem("prodev4_demo", JSON.stringify(d)); }
    catch (e) {
      if (e.name === "QuotaExceededError") {   // photos trop nombreuses pour le stockage du navigateur
        d.signalements.forEach(f => f.properties.photos = (f.properties.photos || []).slice(0, 1));
        try { localStorage.setItem("prodev4_demo", JSON.stringify(d)); return; } catch (e2) { /* mémoire */ }
      }
      LS._m = LS._m || {}; LS._m.demo = d;
    }
  }
  function longueur(g) {
    const lignes = g.type === "MultiLineString" ? g.coordinates : [g.coordinates];
    let t = 0;
    lignes.forEach(l => { for (let i = 1; i < l.length; i++) {
      const k = 111320 * Math.cos(l[i][1] * Math.PI / 180);
      t += Math.hypot((l[i][0] - l[i - 1][0]) * k, (l[i][1] - l[i - 1][1]) * 110574);
    } });
    return t;
  }
  function compresser(fichier, max, qualite) {
    return new Promise((ok, ko) => {
      const img = new Image();
      img.onload = () => {
        const r = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(img.src);
        ok(c.toDataURL("image/jpeg", qualite));   // l'image redessinée ne contient plus d'EXIF (position GPS)
      };
      img.onerror = () => ko(new Error("Image illisible."));
      img.src = URL.createObjectURL(fichier);
    });
  }
  function echapper(s) {
    return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  document.addEventListener("DOMContentLoaded", () => P.icones());
})();
