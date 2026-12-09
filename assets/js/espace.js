/* PRODEV4 - espace membres et administration (rubriques selon le profil) */
(async function () {
  const P = window.PRODEV4, e = P.echapper;
  const s = P.session();
  if (!s) { location.href = "connexion.html?retour=espace.html"; return; }
  document.getElementById("bandeau-demo").hidden = P.connecte;
  document.getElementById("qui-nom").textContent = s.nom;
  document.getElementById("qui-profil").textContent = (P.PROFILS[s.profil] || {}).libelle || s.profil;
  document.getElementById("deconnexion").onclick = () => { P.deconnexion(); location.href = "index.html"; };

  const zone = document.getElementById("espace-contenu");
  const STATUTS_SIG = ["NOUVEAU", "VALIDE", "TRANSMIS", "EN_COURS", "RESOLU", "REJETE"];
  const COUL_SIG = { NOUVEAU: "#F5C518", VALIDE: "#7fb3e0", TRANSMIS: "#4a86c5", EN_COURS: "#1e5fa3", RESOLU: "#6FBF44", REJETE: "#C8432B" };
  const LIB_ANN = { EN_ATTENTE: "En attente", PUBLIEE: "Publiée", REFUSEE: "Refusée", EXPIREE: "Expirée", VENDUE: "Vendue", RETIREE: "Retirée" };
  const LIB_DEM = { RECUE: "Reçue", EN_COURS: "En cours", ACCEPTEE: "Acceptée", REFUSEE: "Refusée", CLOSE: "Close" };
  const LIB_TYPE_DEM = { BOUTIQUE_SOLIDAIRE: "Boutique solidaire", TICKET_SANTE: "Ticket santé", KIT_SCOLAIRE: "Kit scolaire", QHEALTH: "Bilan Qhealth",
    INCLUSION_NUMERIQUE: "Atelier numérique", TOLL_MI: "Toll mi", BRADERIE_EXPOSANT: "Stand braderie", BENEVOLAT: "Bénévolat", DON: "Don / partenariat", PARTENARIAT: "Partenariat", AUTRE: "Autre" };
  const etiquette = (st, lib) => `<span class="etiquette st-${e(st)}">${e(lib || st)}</span>`;

  // ------------------------------------------------------------------ rubriques
  const RUBRIQUES = [
    { id: "activite", titre: "Mon activité", icone: "user-round", groupe: "Mon compte", visible: () => true, rendre: rendreActivite },
    { id: "tableau", titre: "Tableau de bord", icone: "layout-dashboard", groupe: "Gestion", visible: () => P.peut("tableau_de_bord.lire"), rendre: rendreTableau },
    { id: "signalements", titre: "Signalements", icone: "megaphone", groupe: "Gestion", visible: () => P.peut("signalement.lire_tout"), rendre: rendreSignalements, badge: async () => (await P.admin.signalements()).filter(x => x.statut === "NOUVEAU").length },
    { id: "annonces", titre: "Annonces à valider", icone: "store", groupe: "Gestion", visible: () => P.peut("annonce.moderer"), rendre: rendreAnnonces, badge: async () => (await P.admin.annonces()).filter(x => x.statut === "EN_ATTENTE").length },
    { id: "demandes", titre: "Demandes", icone: "inbox", groupe: "Gestion", visible: () => P.peut("demande.traiter"), rendre: rendreDemandes, badge: async () => (await P.admin.demandes()).filter(x => x.statut === "RECUE").length },
    { id: "qsafe", titre: "Supervision Qsafe", icone: "cctv", groupe: "Sécurité", visible: () => P.peut("camera.superviser"), rendre: rendreQsafe },
    { id: "referentiel", titre: "Collecte des données", icone: "clipboard-list", groupe: "Données", visible: () => P.peut("referentiel.editer"), rendre: rendreReferentiel },
    { id: "phototheque", titre: "Photothèque", icone: "images", groupe: "Données", visible: () => P.peut("phototheque.editer"), rendre: rendrePhototheque },
    { id: "comptes", titre: "Comptes et inscriptions", icone: "users", groupe: "Administration", visible: () => P.peut("*"), rendre: rendreComptes,
      badge: async () => (await P.admin.utilisateurs()).filter(u => u.statut_compte === "EN_ATTENTE").length },
    { id: "journal", titre: "Journal d'activité", icone: "history", groupe: "Administration", visible: () => P.peut("*"), rendre: rendreJournal }
  ].filter(r => r.visible());

  const menu = document.getElementById("menu");
  let html = "", groupe = null;
  for (const r of RUBRIQUES) {
    if (r.groupe !== groupe) { html += `<div class="separateur">${r.groupe}</div>`; groupe = r.groupe; }
    html += `<button data-r="${r.id}"><i data-lucide="${r.icone}"></i>${r.titre}<span class="badge" data-badge="${r.id}" hidden></span></button>`;
  }
  menu.innerHTML = html;
  menu.addEventListener("click", (ev) => { const b = ev.target.closest("[data-r]"); if (b) ouvrir(b.dataset.r); });

  async function majBadges() {
    for (const r of RUBRIQUES.filter(x => x.badge)) {
      try { const n = await r.badge(); const b = document.querySelector(`[data-badge="${r.id}"]`); b.textContent = n; b.hidden = !n; } catch (x) { /* rien */ }
    }
  }
  async function ouvrir(id) {
    const r = RUBRIQUES.find(x => x.id === id) || RUBRIQUES[0];
    menu.querySelectorAll("button").forEach(b => b.setAttribute("aria-current", b.dataset.r === r.id));
    history.replaceState(null, "", "#" + r.id);
    zone.innerHTML = `<p class="aide">Chargement…</p>`;
    try { await r.rendre(); } catch (x) { zone.innerHTML = `<h1>${r.titre}</h1><p class="erreur-form">${e(x.message || "Erreur de chargement.")}</p>`; }
    P.icones(); majBadges();
  }

  // ------------------------------------------------------------------ Mon activité
  async function rendreActivite() {
    const m = await P.mesDonnees();
    const bloc = (titre, lignes, vide) => `<h2 style="font-size:1.3rem;margin-top:1.75rem">${titre}</h2>` +
      (lignes.length ? `<div class="liste-admin">${lignes.join("")}</div>` : `<p class="vide">${vide}</p>`);
    zone.innerHTML = `<h1>Bonjour ${e(s.nom.split(" ")[0])}</h1>
      <p class="aide">Retrouvez ici vos signalements, vos annonces et vos demandes, et suivez leur traitement.</p>
      ${s.statut_compte === "EN_ATTENTE" ? `<p class="note-fictif"><i data-lucide="hourglass"></i>Votre compte est en attente de validation par l'équipe PRODEV4. En attendant, vous pouvez signaler un problème et faire des demandes ; la publication d'annonces sera possible après validation.</p>` : ""}
      <p><a class="bouton bouton-signaler petit" href="carte.html#signaler"><i data-lucide="megaphone"></i>Nouveau signalement</a>
         <a class="bouton bouton-contour petit" href="annonces.html"><i data-lucide="store"></i>Publier une annonce</a>
         <a class="bouton bouton-contour petit" href="demarches.html"><i data-lucide="file-check"></i>Faire une demande</a></p>` +
      bloc("Mes signalements", m.signalements.map(x => `<div class="ligne-admin"><div><h3>${e(x.titre || x.description)}</h3>
          <div class="meta-l"><span>${e(x.reference)}</span><span>${P.dateCourte(x.date_creation)}</span></div>
          ${x.commentaire_moderation ? `<p>PRODEV4 : ${e(x.commentaire_moderation)}</p>` : ""}</div>
          <div>${etiquette(x.statut, P.LIBELLES_STATUT[x.statut])}<p><a class="lien-action" href="carte.html#suivi=${encodeURIComponent(x.reference)}">Suivre</a></p></div></div>`),
        "Vous n'avez pas encore envoyé de signalement depuis ce compte.") +
      bloc("Mes annonces", m.annonces.map(x => `<div class="ligne-admin"><div><h3>${e(x.titre)}</h3>
          <div class="meta-l"><span>${e(x.reference)}</span>${x.prix_fcfa != null ? `<span>${P.fcfa(x.prix_fcfa)}</span>` : ""}</div>
          ${x.motif_refus ? `<p>Motif : ${e(x.motif_refus)}</p>` : ""}</div><div>${etiquette(x.statut, LIB_ANN[x.statut])}</div></div>`),
        "Aucune annonce publiée.") +
      bloc("Mes demandes", m.demandes.map(x => `<div class="ligne-admin"><div><h3>${e(LIB_TYPE_DEM[x.type_demande] || x.type_demande)}</h3>
          <div class="meta-l"><span>${e(x.reference)}</span><span>${P.dateCourte(x.date_creation)}</span></div>
          ${x.reponse ? `<p>Réponse : ${e(x.reponse)}</p>` : ""}</div><div>${etiquette(x.statut, LIB_DEM[x.statut])}</div></div>`),
        "Aucune demande en cours.");
  }

  // ------------------------------------------------------------------ Tableau de bord
  async function rendreTableau() {
    const t = await P.admin.tableauDeBord();
    const r = t.referentiel || {};
    const parS = t.signalements_par_statut || {};
    const total = Object.values(parS).reduce((a, b) => a + b, 0) || 1;
    const cam = t.cameras || {};
    zone.innerHTML = `<h1>Tableau de bord</h1>
      <div class="kpis">
        <div class="kpi"><span>Signalements (30 derniers jours)</span><b>${t.signalements_30j ?? 0}</b></div>
        <div class="kpi alerte"><span>À traiter (nouveaux)</span><b>${parS.NOUVEAU || 0}</b></div>
        <div class="kpi"><span>Délai moyen de résolution</span><b>${t.delai_moyen_j ?? "–"}${t.delai_moyen_j ? " j" : ""}</b></div>
        <div class="kpi"><span>Annonces à valider</span><b>${t.annonces_en_attente ?? 0}</b></div>
        <div class="kpi"><span>Demandes ouvertes</span><b>${t.demandes_ouvertes ?? 0}</b></div>
        <div class="kpi"><span>Caméras en ligne</span><b>${cam.EN_LIGNE || 0} / ${Object.values(cam).reduce((a, b) => a + b, 0)}</b></div>
        ${P.peut("*") ? `<div class="kpi alerte"><span>Inscriptions à valider</span><b>${t.comptes_en_attente ?? (await P.admin.utilisateurs()).filter(u => u.statut_compte === "EN_ATTENTE").length}</b></div>` : ""}
      </div>
      <h2 style="font-size:1.25rem">Signalements par statut</h2>
      <div class="barre-statuts" role="img" aria-label="Répartition des signalements par statut">
        ${STATUTS_SIG.filter(k => parS[k]).map(k => `<span style="width:${100 * parS[k] / total}%;background:${COUL_SIG[k]}" title="${P.LIBELLES_STATUT[k]} : ${parS[k]}"></span>`).join("")}</div>
      <div class="legende-statuts">${STATUTS_SIG.filter(k => parS[k]).map(k => `<span><i style="background:${COUL_SIG[k]}"></i>${P.LIBELLES_STATUT[k]} : ${parS[k]}</span>`).join("")}</div>
      <h2 style="font-size:1.25rem;margin-top:2rem">État du quartier</h2>
      <div class="kpis">
        <div class="kpi alerte"><span>Lampadaires défaillants</span><b>${r.nb_lampadaires_defaillants ?? "–"}</b><span>sur ${r.nb_lampadaires ?? "–"}</span></div>
        <div class="kpi"><span>Voirie en mauvais état</span><b>${r.pct_voirie_mauvais_etat ?? "–"} %</b><span>de ${r.km_voirie ?? "–"} km</span></div>
        <div class="kpi alerte"><span>Regards et avaloirs obstrués</span><b>${r.nb_ouvrages_obstrues ?? "–"}</b></div>
        <div class="kpi"><span>Bâtiments en zone inondable</span><b>${r.nb_batiments_inondables ?? "–"}</b><span>sur ${r.nb_batiments ?? "–"}</span></div>
        <div class="kpi"><span>Arbres plantés encore vivants</span><b>${r.pct_arbres_vivants ?? "–"} %</b><span>sur ${r.nb_arbres ?? "–"} arbres suivis</span></div>
        <div class="kpi"><span>Maisons avec plaque d'adresse</span><b>${r.pct_plaques_posees ?? "–"} %</b></div>
      </div>
      ${r.contient_donnees_fictives ? `<p class="note-fictif"><i data-lucide="flask-conical"></i>Indicateurs du quartier calculés sur le référentiel fictif : ils deviendront réels après la campagne de collecte.</p>` : ""}`;
  }

  // ------------------------------------------------------------------ Signalements
  async function rendreSignalements(filtre = "A_TRAITER") {
    const liste = await P.admin.signalements();
    const moderer = P.peut("signalement.moderer");
    const options = moderer ? STATUTS_SIG : ["EN_COURS", "RESOLU"];
    const f = liste.filter(x => filtre === "TOUS" || (filtre === "A_TRAITER" ? !["RESOLU", "REJETE"].includes(x.statut) : x.statut === filtre));
    zone.innerHTML = `<h1>Signalements</h1>
      <p class="aide">${moderer ? "Validez, transmettez au service compétent (mairie, régie de quartier, ONAS, SENELEC…) puis clôturez." : "Passez en cours puis en résolu les signalements transmis à votre service."}</p>
      <fieldset class="filtres" id="f-sig">${[["A_TRAITER", "À traiter"], ...STATUTS_SIG.map(k => [k, P.LIBELLES_STATUT[k]]), ["TOUS", "Tous"]]
        .map(([k, l]) => `<button type="button" class="puce" data-v="${k}" aria-pressed="${k === filtre}">${l}</button>`).join("")}</fieldset>
      <div class="liste-admin">${f.length ? f.map(x => `
        <div class="ligne-admin">
          <div><h3>${e(x.titre || x.type_libelle || x.type_sig)}</h3>
            <div class="meta-l"><span>${e(x.reference)}</span><span>${P.dateCourte(x.date_creation)}</span><span>${e(x.type_libelle || x.type_sig)}</span>
              ${x.service ? `<span>Service : ${e(x.service)}</span>` : ""}${x.nb_soutiens ? `<span>${x.nb_soutiens} soutien(s)</span>` : ""}</div>
            <p>${e(x.description)}</p>
            ${(x.photos || []).length ? `<div class="vignettes">${x.photos.map(u => `<a href="${e(u)}" target="_blank" rel="noopener"><img src="${e(u)}" alt="Photo"></a>`).join("")}</div>` : ""}
            ${x.contact_nom || x.contact_tel ? `<p><span class="prive"><i data-lucide="lock"></i>Contact</span> ${e(x.contact_nom || "")} ${e(x.contact_tel || "")}</p>` : ""}
            <p><a class="lien-action" href="carte.html#suivi=${encodeURIComponent(x.reference)}"><i data-lucide="map-pin"></i>Voir sur la carte</a></p>
          </div>
          <div class="actions-l">${etiquette(x.statut, P.LIBELLES_STATUT[x.statut])}
            <select data-statut="${e(x.id_sig)}" aria-label="Nouveau statut">${options.map(k => `<option value="${k}" ${k === x.statut ? "selected" : ""}>${P.LIBELLES_STATUT[k]}</option>`).join("")}</select>
            <input data-comm="${e(x.id_sig)}" placeholder="Commentaire public (facultatif)" maxlength="300">
            <button class="bouton bouton-vert petit" data-maj="${e(x.id_sig)}">Enregistrer</button></div>
        </div>`).join("") : `<p class="vide">Aucun signalement dans cette catégorie.</p>`}</div>`;
    zone.querySelector("#f-sig").onclick = (ev) => { const b = ev.target.closest(".puce"); if (b) rendreSignalements(b.dataset.v).then(() => P.icones()); };
    zone.querySelectorAll("[data-maj]").forEach(b => b.onclick = async () => {
      const id = b.dataset.maj;
      try {
        await P.admin.majSignalement(id, zone.querySelector(`[data-statut="${CSS.escape(id)}"]`).value, zone.querySelector(`[data-comm="${CSS.escape(id)}"]`).value.trim() || null);
        P.toast("Statut enregistré."); await rendreSignalements(filtre); P.icones(); majBadges();
      } catch (x) { P.toast(x.message, true); }
    });
  }

  // ------------------------------------------------------------------ Annonces
  async function rendreAnnonces() {
    const liste = (await P.admin.annonces()).sort((a, b) => (a.statut === "EN_ATTENTE" ? -1 : 1) - (b.statut === "EN_ATTENTE" ? -1 : 1));
    zone.innerHTML = `<h1>Annonces à valider</h1>
      <p class="aide">Vérifiez que l'annonce respecte la charte : pas de contenu illégal ou trompeur, un vrai contact, une description claire.</p>
      <div class="liste-admin">${liste.length ? liste.map(a => `
        <div class="ligne-admin"><div><h3>${e(a.titre)}</h3>
          <div class="meta-l"><span>${e(a.reference)}</span><span>${e(a.type_annonce)}</span>${a.prix_fcfa != null ? `<span>${P.fcfa(a.prix_fcfa)}</span>` : ""}<span>${e(a.nom_contact)}, ${e(a.telephone)}</span></div>
          <p>${e(a.description)}</p>
          ${(a.photos || []).length ? `<div class="vignettes">${a.photos.map(u => `<img src="${e(u)}" alt="Photo">`).join("")}</div>` : ""}</div>
          <div class="actions-l">${etiquette(a.statut, LIB_ANN[a.statut])}
            ${a.statut === "EN_ATTENTE" ? `<button class="bouton bouton-vert petit" data-pub="${e(a.id_annonce)}"><i data-lucide="check"></i>Publier</button>
            <input data-motif="${e(a.id_annonce)}" placeholder="Motif du refus" maxlength="300">
            <button class="bouton bouton-contour petit" data-ref="${e(a.id_annonce)}">Refuser</button>`
            : a.statut === "PUBLIEE" ? `<button class="bouton bouton-contour petit" data-ret="${e(a.id_annonce)}">Retirer</button>` : ""}</div></div>`).join("")
        : `<p class="vide">Aucune annonce déposée${P.connecte ? "" : " depuis ce navigateur"}. Les nouvelles annonces apparaîtront ici avant publication.</p>`}</div>`;
    const agir = async (id, statut, motif) => { try { await P.admin.majAnnonce(id, statut, motif); P.toast("Annonce mise à jour."); await rendreAnnonces(); P.icones(); majBadges(); } catch (x) { P.toast(x.message, true); } };
    zone.querySelectorAll("[data-pub]").forEach(b => b.onclick = () => agir(b.dataset.pub, "PUBLIEE"));
    zone.querySelectorAll("[data-ret]").forEach(b => b.onclick = () => agir(b.dataset.ret, "RETIREE"));
    zone.querySelectorAll("[data-ref]").forEach(b => b.onclick = () => {
      const m = zone.querySelector(`[data-motif="${CSS.escape(b.dataset.ref)}"]`).value.trim();
      if (!m) return P.toast("Indiquez le motif du refus : il sera communiqué à l'annonceur.", true);
      agir(b.dataset.ref, "REFUSEE", m);
    });
  }

  // ------------------------------------------------------------------ Demandes
  async function rendreDemandes() {
    const liste = await P.admin.demandes();
    zone.innerHTML = `<h1>Demandes des habitants</h1>
      <p class="aide">Inscriptions aux programmes, bénévolat, dons. <span class="prive"><i data-lucide="lock"></i>Données personnelles</span> : ne pas diffuser.</p>
      <div class="liste-admin">${liste.length ? liste.map(x => `
        <div class="ligne-admin"><div><h3>${e(LIB_TYPE_DEM[x.type_demande] || x.type_demande)} : ${e(x.nom)}</h3>
          <div class="meta-l"><span>${e(x.reference)}</span><span>${P.dateCourte(x.date_creation)}</span><span>${e(x.telephone)}</span>
            ${x.num_villa ? `<span>Villa ${e(x.num_villa)}</span>` : ""}${x.nb_personnes ? `<span>${x.nb_personnes} pers.</span>` : ""}</div>
          ${x.message ? `<p>${e(x.message)}</p>` : ""}</div>
          <div class="actions-l">${etiquette(x.statut, LIB_DEM[x.statut])}
            <select data-st="${e(x.id_demande)}">${["EN_COURS", "ACCEPTEE", "REFUSEE", "CLOSE"].map(k => `<option value="${k}" ${k === x.statut ? "selected" : ""}>${LIB_DEM[k]}</option>`).join("")}</select>
            <input data-rep="${e(x.id_demande)}" placeholder="Réponse au demandeur" maxlength="300">
            <button class="bouton bouton-vert petit" data-ok="${e(x.id_demande)}">Enregistrer</button></div></div>`).join("")
        : `<p class="vide">Aucune demande${P.connecte ? "" : " depuis ce navigateur"}. Testez avec la page Démarches.</p>`}</div>`;
    zone.querySelectorAll("[data-ok]").forEach(b => b.onclick = async () => {
      const id = b.dataset.ok;
      try { await P.admin.majDemande(id, zone.querySelector(`[data-st="${CSS.escape(id)}"]`).value, zone.querySelector(`[data-rep="${CSS.escape(id)}"]`).value.trim() || null);
        P.toast("Demande mise à jour."); await rendreDemandes(); P.icones(); majBadges(); } catch (x) { P.toast(x.message, true); }
    });
  }

  // ------------------------------------------------------------------ Qsafe
  let carteQ = null;
  async function rendreQsafe() {
    const [cams, incidents] = await Promise.all([P.admin.cameras(), P.admin.incidents()]);
    const CAM = { EN_LIGNE: ["En ligne", "#2e8b57"], HORS_LIGNE: ["Hors ligne", "#c8432b"], MAINTENANCE: ["Maintenance", "#e0a800"], EN_PROJET: ["En projet", "#8a8f86"] };
    const NATURES = { RONDE: "Ronde", VOL: "Vol", AGRESSION: "Agression", RIXE: "Rixe", INCENDIE: "Incendie", ACCIDENT: "Accident", VANDALISME: "Vandalisme", PANNE_CAMERA: "Panne de caméra", AUTRE: "Autre" };
    const actives = cams.features.filter(f => f.properties.statut !== "EN_PROJET");
    zone.innerHTML = `<h1>Supervision Qsafe</h1>
      <p class="aide">Carte du parc de caméras, mur d'images et journal des rondes et incidents. Les flux vidéo seront raccordés lors de l'installation (lecteur HLS ou WebRTC).</p>
      <div class="kpis">${Object.entries(CAM).map(([k, [l, c]]) => `<div class="kpi"><span>${l}</span><b style="color:${c}">${cams.features.filter(f => f.properties.statut === k).length}</b></div>`).join("")}</div>
      <div class="qsafe">
        <div id="carte-qsafe" aria-label="Carte des caméras"></div>
        <div class="mur">${actives.slice(0, 6).map(f => { const p = f.properties; const cls = { HORS_LIGNE: "hors", MAINTENANCE: "maintenance" }[p.statut] || "";
          const video = p.statut === "EN_LIGNE" && p.flux_url;
          return `<div class="ecran ${cls}"><span class="tag">${e(p.code_camera)}</span><span class="point"></span>
            ${video ? `<video data-flux="${e(p.flux_url)}" muted autoplay playsinline style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover"></video>`
              : `<span>${p.statut === "EN_LIGNE" ? "Flux vidéo à raccorder" : e(CAM[p.statut][0])}<br><small>${e(p.nom || "")}</small></span>`}</div>`; }).join("")}</div>
      </div>
      <h2 style="font-size:1.25rem;margin-top:2rem">Parc de caméras</h2>
      <table class="tableau"><thead><tr><th scope="col">Caméra</th><th scope="col">Emplacement</th><th scope="col">Statut</th><th scope="col">Flux</th><th scope="col"></th></tr></thead>
        <tbody>${cams.features.map((f, i) => { const p = f.properties; return `<tr><td>${e(p.code_camera)}</td><td>${e(p.nom || "")}</td>
          <td>${etiquette(p.statut, CAM[p.statut][0])}</td><td>${p.flux_url ? "Raccordé" : "À raccorder"}</td>
          <td>${P.edition.peutModifier("cameras") ? `<button class="lien-action" data-cam="${i}"><i data-lucide="pencil"></i>Modifier</button>` : ""}</td></tr>`; }).join("")}</tbody></table>
      ${P.peut("incident.creer") ? `<h2 style="font-size:1.25rem;margin-top:2rem">Consigner une ronde ou un incident</h2>
      <form id="form-incident" class="champs-2" style="align-items:end">
        <label class="champ"><span>Nature</span><select id="i-nature">${Object.entries(NATURES).map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select></label>
        <label class="champ"><span>Caméra concernée</span><select id="i-cam"><option value="">Aucune</option>${cams.features.map(f => `<option>${e(f.properties.code_camera)}</option>`).join("")}</select></label>
        <label class="champ"><span>Gravité</span><select id="i-grav"><option value="1">Faible</option><option value="2">Moyenne</option><option value="3">Élevée</option></select></label>
        <label class="champ"><span>Suite donnée</span><select id="i-suite"><option value="AUCUNE">Aucune</option><option value="RESOLU_SUR_PLACE">Résolu sur place</option><option value="POLICE_PREVENUE">Police prévenue</option><option value="POMPIERS_PREVENUS">Pompiers prévenus</option><option value="SAMU_PREVENU">SAMU prévenu</option><option value="MAIRIE_PREVENUE">Mairie prévenue</option></select></label>
        <label class="champ" style="grid-column:1/-1"><span>Description</span><textarea id="i-desc" rows="2" maxlength="1500" required></textarea></label>
        <button class="bouton bouton-vert" type="submit"><i data-lucide="save"></i>Consigner</button>
      </form>` : ""}
      <h2 style="font-size:1.25rem;margin-top:2rem">Journal</h2>
      <div class="liste-admin">${incidents.length ? incidents.map(i => `<div class="ligne-admin"><div><h3>${e(NATURES[i.nature] || i.nature)}${i.code_camera ? ` (${e(i.code_camera)})` : ""}</h3>
        <div class="meta-l"><span>${P.dateCourte(i.date_evt)} ${P.heure(i.date_evt)}</span><span>Gravité ${i.gravite}</span>${i.suite_donnee ? `<span>${e(i.suite_donnee.replace(/_/g, " ").toLowerCase())}</span>` : ""}</div>
        <p>${e(i.description)}</p></div></div>`).join("") : `<p class="vide">Aucune entrée dans le journal.</p>`}</div>`;

    if (carteQ) { carteQ.remove(); carteQ = null; }
    carteQ = L.map("carte-qsafe", { scrollWheelZoom: false });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 20, maxNativeZoom: 19, attribution: "© OpenStreetMap" }).addTo(carteQ);
    const zoneF = await P.couche("zone_intervention");
    const zl = L.geoJSON(zoneF, { style: { color: "#18211A", weight: 2, fillOpacity: .04, dashArray: "6 5" } }).addTo(carteQ);
    carteQ.fitBounds(zl.getBounds(), { padding: [10, 10] });
    cams.features.forEach(f => {
      const p = f.properties, [lon, lat] = f.geometry.coordinates, c = (CAM[p.statut] || CAM.EN_PROJET)[1];
      if (p.orientation_deg != null && p.angle_champ_deg && p.angle_champ_deg < 360 && p.statut !== "EN_PROJET") {   // champ de vision
        const pts = [[lat, lon]], r = (p.portee_m || 50) / 111320;
        for (let a = p.orientation_deg - p.angle_champ_deg / 2; a <= p.orientation_deg + p.angle_champ_deg / 2; a += 10) {
          const rad = a * Math.PI / 180; pts.push([lat + r * Math.cos(rad), lon + r * Math.sin(rad) / Math.cos(lat * Math.PI / 180)]);
        }
        L.polygon(pts, { color: c, weight: 1, fillOpacity: .15, interactive: false }).addTo(carteQ);
      }
      L.circleMarker([lat, lon], { radius: 7, color: "#fff", weight: 2, fillColor: c, fillOpacity: 1 }).addTo(carteQ)
        .bindPopup(`<strong>${e(p.code_camera)}</strong><br>${e(p.nom || "")}<br>${e(CAM[p.statut][0])}${p.type_camera ? "<br>Type : " + e(p.type_camera.toLowerCase()) : ""}`);
    });
    zone.querySelectorAll("[data-cam]").forEach(b => b.onclick = async () => {
      if (await P.edition.ouvrir("cameras", cams.features[+b.dataset.cam].properties)) { await rendreQsafe(); P.icones(); }
    });
    // lecture des flux HLS (.m3u8) : lecteur natif (Safari) ou hls.js chargé à la demande
    const videos = [...zone.querySelectorAll("video[data-flux]")];
    if (videos.length) {
      const natif = document.createElement("video").canPlayType("application/vnd.apple.mpegurl");
      if (!natif && !window.Hls) await new Promise(ok => { const sc = document.createElement("script"); sc.src = "https://cdn.jsdelivr.net/npm/hls.js@1.5.17/dist/hls.min.js"; sc.onload = ok; sc.onerror = ok; document.head.appendChild(sc); });
      videos.forEach(v => {
        const url = v.dataset.flux;
        if (natif || !/\.m3u8/.test(url)) v.src = url;
        else if (window.Hls && window.Hls.isSupported()) { const h = new window.Hls(); h.loadSource(url); h.attachMedia(v); }
      });
    }
    const fi = zone.querySelector("#form-incident");
    if (fi) fi.onsubmit = async (ev) => {
      ev.preventDefault();
      const desc = zone.querySelector("#i-desc").value.trim();
      if (desc.length < 5) return P.toast("Décrivez la ronde ou l'incident.", true);
      try {
        await P.admin.nouvelIncident({ nature: zone.querySelector("#i-nature").value, gravite: +zone.querySelector("#i-grav").value,
          description: desc, code_camera: zone.querySelector("#i-cam").value || null, suite_donnee: zone.querySelector("#i-suite").value });
        P.toast("Entrée consignée au journal."); await rendreQsafe(); P.icones();
      } catch (x) { P.toast(x.message, true); }
    };
  }

  // ------------------------------------------------------------------ Collecte du référentiel
  async function rendreReferentiel() {
    const r = await P.syntheseReferentiel();
    const couches = [["batiments", "Bâti"], ["voirie", "Voirie"], ["eclairage", "Poteaux et lampadaires"], ["reseaux", "Réseaux"], ["ouvrages", "Ouvrages"],
      ["transport_lignes", "Lignes de bus"], ["transport_arrets", "Arrêts de bus"], ["stationnement", "Parkings et garages"], ["zones_inondables", "Zones inondables"], ["cameras", "Caméras"]];
    zone.innerHTML = `<h1>Collecte des données</h1>
      <p class="aide">Le référentiel urbain contient aujourd'hui des données fictives qui illustrent la structure attendue. Objectif : les remplacer par des relevés de terrain ou par les données de la mairie et des régies de quartier.</p>
      <div class="kpis">
        <div class="kpi"><span>Bâtiments à vérifier</span><b>${r.nb_batiments}</b></div>
        <div class="kpi"><span>Voirie à parcourir</span><b>${r.km_voirie} km</b></div>
        <div class="kpi"><span>Poteaux à relever</span><b>${r.nb_lampadaires}+</b></div>
      </div>
      <h2 style="font-size:1.25rem">Organiser la campagne</h2>
      <ol>
        <li>Récupérer auprès de la mairie et des régies de quartier les données existantes (plans de voirie, éclairage public, assainissement).</li>
        <li>Former les agents de terrain et répartir les îlots par binôme.</li>
        <li>Relever sur smartphone avec QField (formulaires générés depuis la base PostGIS), photo à l'appui.</li>
        <li>Contrôler, puis basculer chaque entité en fiabilité « Bonne » et retirer la mention fictive.</li>
      </ol>
      <p class="note-fictif"><i data-lucide="pencil"></i>Pour corriger une fiche : ouvrez la <a href="carte.html">carte</a>, cliquez sur un bâtiment, un lampadaire, une voie… puis « Modifier la fiche ». Cochez « Vérifié sur le terrain » une fois l'information contrôlée.</p>
      <h2 style="font-size:1.25rem;margin-top:1.5rem">Couches de travail (GeoJSON, WGS 84)</h2>
      <table class="tableau"><thead><tr><th scope="col">Couche</th><th scope="col">Fichier</th></tr></thead>
        <tbody>${couches.map(([k, l]) => `<tr><td>${l}</td><td><a href="data/referentiel/${k}.geojson" download>${k}.geojson</a></td></tr>`).join("")}</tbody></table>
      <p class="aide" style="margin-top:1rem">Le dictionnaire des données détaille chaque champ : <a href="https://github.com/bathie18/prodev4/blob/main/docs/dictionnaire-donnees.md" target="_blank" rel="noopener">docs/dictionnaire-donnees.md</a>.</p>`;
  }

  // ------------------------------------------------------------------ Comptes
  async function rendreComptes(filtre = "EN_ATTENTE") {
    const tous = await P.admin.utilisateurs();
    const LIB_ST = { EN_ATTENTE: "En attente", VALIDE: "Validé", SUSPENDU: "Suspendu" };
    const liste = tous.filter(u => filtre === "TOUS" || u.statut_compte === filtre);
    const nb = (st) => tous.filter(u => u.statut_compte === st).length;
    zone.innerHTML = `<h1>Comptes et inscriptions</h1>
      <p class="aide">Validez les inscriptions des résidents (vérifiez qu'ils habitent bien le quartier), attribuez les profils de l'équipe et suspendez les comptes en cas d'abus.</p>
      <fieldset class="filtres" id="f-comptes">${[["EN_ATTENTE", `À valider (${nb("EN_ATTENTE")})`], ["VALIDE", `Validés (${nb("VALIDE")})`], ["SUSPENDU", `Suspendus (${nb("SUSPENDU")})`], ["TOUS", "Tous"]]
        .map(([k, l]) => `<button type="button" class="puce" data-v="${k}" aria-pressed="${k === filtre}">${l}</button>`).join("")}</fieldset>
      <div class="liste-admin">${liste.length ? liste.map(u => `
        <div class="ligne-admin"><div><h3>${e(u.nom_complet)}</h3>
          <div class="meta-l"><span>${e(u.telephone || "")}</span><span>${e(u.email || "")}</span>
            ${u.id_quart ? `<span>${u.id_quart === "parc_ass_03" ? "Unité 03" : "Unité 04"}${u.num_villa ? ", villa " + e(u.num_villa) : ""}</span>` : ""}
            <span>Inscrit le ${P.dateCourte(u.date_creation)}</span></div></div>
          <div class="actions-l">${etiquette(u.statut_compte === "VALIDE" ? "ACCEPTEE" : u.statut_compte === "SUSPENDU" ? "REFUSEE" : "EN_ATTENTE", LIB_ST[u.statut_compte])}
            <select data-profil="${e(u.id_utilisateur)}" aria-label="Profil">${Object.entries(P.PROFILS).map(([k, p]) => `<option value="${k}" ${k === u.profil ? "selected" : ""}>${e(p.libelle)}</option>`).join("")}</select>
            ${u.statut_compte !== "VALIDE" ? `<button class="bouton bouton-vert petit" data-statut="VALIDE" data-u="${e(u.id_utilisateur)}"><i data-lucide="check"></i>${u.statut_compte === "SUSPENDU" ? "Réactiver" : "Valider l'inscription"}</button>` : ""}
            <button class="bouton bouton-contour petit" data-statut="" data-u="${e(u.id_utilisateur)}">Enregistrer le profil</button>
            ${u.statut_compte !== "SUSPENDU" ? `<button class="lien-action" data-statut="SUSPENDU" data-u="${e(u.id_utilisateur)}">Suspendre</button>` : ""}</div></div>`).join("")
        : `<p class="vide">Aucun compte dans cette catégorie.</p>`}</div>
      ${P.connecte ? "" : `<p class="aide" style="margin-top:1rem">Démonstration : les comptes sont fictifs. Créez-en un depuis la page de connexion (« Créer un compte ») pour le voir apparaître ici.</p>`}`;
    zone.querySelector("#f-comptes").onclick = (ev) => { const b = ev.target.closest(".puce"); if (b) rendreComptes(b.dataset.v).then(() => P.icones()); };
    zone.querySelectorAll("[data-u]").forEach(b => b.onclick = async () => {
      const id = b.dataset.u, m = { profil: zone.querySelector(`[data-profil="${CSS.escape(id)}"]`).value };
      if (b.dataset.statut) m.statut_compte = b.dataset.statut;
      try {
        await P.admin.majUtilisateur(id, m);
        P.toast(m.statut_compte === "VALIDE" ? "Inscription validée." : m.statut_compte === "SUSPENDU" ? "Compte suspendu." : "Profil enregistré.");
        await rendreComptes(filtre); P.icones(); majBadges();
      } catch (x) { P.toast(x.message, true); }
    });
  }

  // ------------------------------------------------------------------ Photothèque
  async function rendrePhototheque() {
    const albums = await P.phototheque();
    const { programmes } = await P.programmes();
    if (!P.connecte) {
      zone.innerHTML = `<h1>Photothèque</h1>
        <p>En mode connecté, cette rubrique permet de créer un album et d'y déposer des photos directement depuis le navigateur, sans passer par un développeur.</p>
        <p>Sur la version de démonstration, les photos s'ajoutent avec le script <code>scripts/importer_photos.py</code> (voir le README), puis le site est republié.</p>
        <h2 style="font-size:1.25rem">Albums actuels</h2>
        <table class="tableau"><thead><tr><th scope="col">Album</th><th scope="col">Date</th><th scope="col">Photos</th></tr></thead>
        <tbody>${albums.map(a => `<tr><td>${e(a.titre)}${a.exemple ? ' <span class="badge-exemple">Exemple</span>' : ""}</td><td>${a.date ? P.dateCourte(a.date) : ""}</td><td>${a.photos.length}</td></tr>`).join("")}</tbody></table>`;
      return;
    }
    zone.innerHTML = `<h1>Photothèque</h1>
      <h2 style="font-size:1.25rem">Ajouter des photos</h2>
      <form id="f-photos" class="champs-2" style="align-items:end">
        <label class="champ"><span>Album</span><select id="p-album"><option value="">Nouvel album…</option>${albums.map(a => `<option value="${e(a.slug)}">${e(a.titre)}</option>`).join("")}</select></label>
        <label class="champ"><span>Légende commune <em>(facultatif)</em></span><input id="p-legende" maxlength="300"></label>
        <div id="nouvel-album" class="champs-2" style="grid-column:1/-1">
          <label class="champ"><span>Titre du nouvel album</span><input id="a-titre" maxlength="120" placeholder="Ex. : Sét Séttal de décembre"></label>
          <label class="champ"><span>Date de l'activité</span><input id="a-date" type="date"></label>
          <label class="champ"><span>Programme</span><select id="a-prog"><option value="">Aucun</option>${programmes.map(p => `<option value="${p.code}">${e(p.nom)}</option>`).join("")}</select></label>
          <label class="champ"><span>Description <em>(facultatif)</em></span><input id="a-desc" maxlength="600"></label>
        </div>
        <label class="champ" style="grid-column:1/-1"><span>Photos (vous pouvez en sélectionner plusieurs)</span><input id="p-fichiers" type="file" accept="image/*" multiple></label>
        <p class="aide" style="grid-column:1/-1">Les photos sont redimensionnées et leurs métadonnées (dont la position GPS) supprimées. Ne publiez que des photos dont les personnes reconnaissables ont donné leur accord.</p>
        <button class="bouton bouton-vert" type="submit"><i data-lucide="upload"></i>Envoyer les photos</button>
        <p id="p-progres" class="aide" aria-live="polite"></p>
      </form>
      <h2 style="font-size:1.25rem;margin-top:2rem">Albums</h2>
      <div class="liste-admin">${albums.map(a => `<div class="ligne-admin"><div><h3>${e(a.titre)}</h3>
        <div class="meta-l"><span>${a.date ? P.dateCourte(a.date) : ""}</span><span>${a.photos.length} photo(s)</span></div>
        <div class="vignettes">${a.photos.slice(0, 8).map(ph => `<img src="${e(ph.vignette || ph.fichier)}" alt="${e(ph.legende || "")}">`).join("")}</div></div>
        <div class="actions-l"><a class="bouton bouton-contour petit" href="phototheque.html#${e(a.slug)}" target="_blank">Voir l'album</a></div></div>`).join("")}</div>`;
    const sel = zone.querySelector("#p-album"), bloc = zone.querySelector("#nouvel-album");
    sel.onchange = () => bloc.hidden = !!sel.value;
    zone.querySelector("#f-photos").onsubmit = async (ev) => {
      ev.preventDefault();
      const fichiers = [...zone.querySelector("#p-fichiers").files];
      const prog = zone.querySelector("#p-progres");
      if (!fichiers.length) return P.toast("Sélectionnez au moins une photo.", true);
      let slug = sel.value;
      try {
        if (!slug) {
          const titre = zone.querySelector("#a-titre").value.trim();
          if (titre.length < 3) return P.toast("Donnez un titre au nouvel album.", true);
          slug = titre.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50);
          await P.admin.ajouterAlbum({ slug, titre, date_album: zone.querySelector("#a-date").value || null,
            code_prog: zone.querySelector("#a-prog").value || null, description: zone.querySelector("#a-desc").value.trim() || null });
        }
        const leg = zone.querySelector("#p-legende").value.trim() || null;
        for (let i = 0; i < fichiers.length; i++) {
          prog.textContent = `Envoi ${i + 1} sur ${fichiers.length}…`;
          await P.admin.ajouterPhoto(slug, fichiers[i], leg);
        }
        P.toast(`${fichiers.length} photo(s) ajoutée(s).`); await rendrePhototheque(); P.icones();
      } catch (x) { prog.textContent = ""; P.toast(x.message, true); }
    };
  }

  async function rendreJournal() {
    const j = await P.admin.journal();
    zone.innerHTML = `<h1>Journal d'activité</h1><p class="aide">Traçabilité des connexions et des décisions de modération.</p>
      <table class="tableau"><thead><tr><th scope="col">Date</th><th scope="col">Qui</th><th scope="col">Action</th><th scope="col">Objet</th></tr></thead><tbody>
      ${j.length ? j.map(x => `<tr><td>${P.dateCourte(x.date_evt)} ${P.heure(x.date_evt)}</td><td>${e(x.nom_complet || "")}</td><td>${e(x.action)}</td><td>${e(x.objet || "")}</td></tr>`).join("")
        : `<tr><td colspan="4">Aucune action enregistrée.</td></tr>`}</tbody></table>`;
  }

  window.addEventListener("hashchange", () => { const id = location.hash.slice(1); if (RUBRIQUES.some(r => r.id === id)) ouvrir(id); });
  await ouvrir(location.hash.slice(1) || (RUBRIQUES.find(r => r.id === "tableau") ? "tableau" : "activite"));
})();
