/* PRODEV4 - modification des fiches du référentiel selon le profil connecté
 * Les listes de valeurs reprennent exactement les contraintes de la base (database/02_referentiel_geographique.sql).
 */
(function () {
  const P = window.PRODEV4, e = P.echapper;

  const ETAT = { BON: "Bon état", MOYEN: "État moyen", MAUVAIS: "Mauvais état", HORS_SERVICE: "Hors service", INCONNU: "Inconnu" };
  const OUI_NON = "bool";
  const L = (o) => o;   // lisibilité

  // ---------------------------------------------------------------- formulaires par couche
  const FORMULAIRES = {
    batiments: { titre: "Bâtiment", cle: "code_bat", cleApi: "id_bat", permission: "referentiel.editer", champs: [
      ["num_villa", "N° de villa", "texte"],
      ["plaque_adresse", "Plaque d'adresse", L({ POSEE: "Posée", ABSENTE: "Absente", DEGRADEE: "Dégradée", INCONNU: "Inconnu" })],
      ["type_bat", "Usage principal", L({ HABITATION: "Habitation", ENSEIGNEMENT: "Enseignement", DAARA: "Daara", SANTE: "Santé", COMMERCE: "Commerce", MARCHE: "Marché", RELIGIEUX: "Lieu de culte", ADMINISTRATIF: "Administratif", INDUSTRIEL: "Industriel / artisanal", HOTEL: "Hôtel", SPORT: "Sport", CULTUREL: "Culturel / associatif", RUINE: "Ruine / abandonné", CHANTIER: "En construction", AUTRE: "Autre" })],
      ["usage_secondaire", "Usage secondaire", L({ "": "Aucun", COMMERCE: "Commerce", ADMINISTRATIF: "Administratif", INDUSTRIEL: "Artisanat", CULTUREL: "Associatif" })],
      ["nom", "Nom de l'établissement", "texte"],
      ["statut_occupation", "Occupation", L({ OCCUPE: "Occupé", PARTIELLEMENT_OCCUPE: "Partiellement occupé", VACANT: "Vacant", EN_CHANTIER: "En chantier", ABANDONNE: "Abandonné" })],
      ["nb_niveaux", "Étages au-dessus du RDC", "entier"], ["nb_logements", "Logements", "entier"], ["nb_menages_estime", "Ménages (estimation)", "entier"],
      ["annee_construction", "Année de construction", "entier"],
      ["type_toiture", "Toiture", L({ TERRASSE_BETON: "Terrasse béton", TOLE: "Tôle", TUILES: "Tuiles", MIXTE: "Mixte", AUTRE: "Autre" })],
      ["materiau_murs", "Murs", L({ PARPAING_CIMENT: "Parpaing ciment", BRIQUE: "Brique", BANCO: "Banco", BOIS: "Bois", METAL: "Métal", AUTRE: "Autre" })],
      ["etat", "État", ETAT], ["fissures_visibles", "Fissures visibles", OUI_NON],
      ["raccord_electricite", "Électricité", OUI_NON], ["raccord_eau", "Eau courante", OUI_NON],
      ["assainissement", "Assainissement", L({ TOUT_A_LEGOUT: "Tout-à-l'égout", FOSSE_SEPTIQUE: "Fosse septique", PUISARD: "Puisard", AUCUN: "Aucun", INCONNU: "Inconnu" })],
      ["acces_pmr", "Accès mobilité réduite", OUI_NON]] },

    voirie: { titre: "Voie", cle: "code_voie", cleApi: "id_voie", permission: "referentiel.editer", champs: [
      ["nom_voie", "Nom officiel", "texte"], ["nom_usage", "Nom employé par les habitants", "texte"],
      ["classe", "Classe", L({ AXE_PRINCIPAL: "Axe principal", VOIE_SECONDAIRE: "Voie secondaire", VOIE_TERTIAIRE: "Voie tertiaire", RUE_DESSERTE: "Rue de desserte", RUELLE: "Ruelle / passage", PISTE: "Piste", CHEMIN_PIETON: "Cheminement piéton" })],
      ["revetement", "Revêtement", L({ BITUME: "Bitume", PAVE: "Pavé", BETON: "Béton", SABLE: "Sable", LATERITE: "Latérite", AUTRE: "Autre" })],
      ["etat", "État", ETAT], ["largeur_chaussee_m", "Largeur de chaussée (m)", "decimal"],
      ["sens_circulation", "Circulation", L({ DOUBLE: "Double sens", UNIQUE_DIRECT: "Sens unique", UNIQUE_INVERSE: "Sens unique inverse", PIETON: "Piétonne" })],
      ["trottoirs", "Trottoirs", L({ AUCUN: "Aucun", UN_COTE: "Un côté", DEUX_COTES: "Deux côtés" })], ["trottoirs_encombres", "Trottoirs encombrés", OUI_NON],
      ["caniveau", "Caniveau", L({ AUCUN: "Aucun", OUVERT: "Ouvert", COUVERT: "Couvert" })], ["eclairee", "Éclairée", OUI_NON],
      ["ralentisseurs", "Ralentisseurs", "entier"],
      ["stationnement", "Stationnement", L({ INTERDIT: "Interdit", AUTORISE: "Autorisé", ANARCHIQUE: "Anarchique" })],
      ["ensablement", "Ensablement", L({ AUCUN: "Aucun", LEGER: "Léger", FORT: "Fort" })], ["inondable", "Inondable", OUI_NON],
      ["date_derniere_refection", "Dernière réfection", "date"]] },

    eclairage: { titre: "Poteau / lampadaire", cle: "num_poteau", cleApi: "id_poteau", permission: "referentiel.editer", champs: [
      ["num_poteau", "N° de poteau", "texte"],
      ["type_support", "Support", L({ BETON: "Béton", BOIS: "Bois", METAL: "Métal", CANDELABRE: "Candélabre", FACADE: "Façade" })],
      ["lampadaire", "Porte un lampadaire", OUI_NON],
      ["etat_fonctionnement", "Fonctionnement constaté", L({ ALLUME: "Allumé", ETEINT: "Éteint", CLIGNOTANT: "Clignotant", ALLUME_JOUR: "Allumé le jour", SANS_LAMPE: "Sans lampe" })],
      ["type_lampe", "Lampe", L({ LED: "LED", SODIUM: "Sodium", MERCURE: "Mercure", HALOGENE: "Halogène", INCONNU: "Inconnu" })],
      ["puissance_w", "Puissance (W)", "entier"],
      ["alimentation", "Alimentation", L({ RESEAU: "Réseau", SOLAIRE_AUTONOME: "Solaire autonome", HYBRIDE: "Hybride" })],
      ["etat_support", "État du support", ETAT], ["incline", "Incliné", OUI_NON], ["cables_pendants", "Câbles pendants", OUI_NON],
      ["branchements_sauvages", "Branchements sauvages", OUI_NON], ["gestionnaire", "Gestionnaire", "texte"],
      ["date_derniere_verif", "Dernière vérification", "date"]] },

    reseaux: { titre: "Tronçon de réseau", cle: "code_troncon", cleApi: "id_troncon", permission: "referentiel.editer", champs: [
      ["gestionnaire", "Gestionnaire", "texte"],
      ["mode_pose", "Pose", L({ AERIEN: "Aérien", SOUTERRAIN: "Souterrain", CANIVEAU_OUVERT: "Caniveau ouvert", CANIVEAU_COUVERT: "Caniveau couvert", CONDUITE_ENTERREE: "Conduite enterrée" })],
      ["materiau", "Matériau", "texte"], ["diametre_mm", "Diamètre (mm)", "entier"], ["etat", "État", ETAT],
      ["obstrue", "Obstrué / ensablé", OUI_NON], ["date_dernier_curage", "Dernier curage", "date"]] },

    ouvrages: { titre: "Ouvrage", cle: "code_ouvrage", cleApi: "id_ouvrage", permission: "referentiel.editer", champs: [
      ["couvercle", "Couvercle", L({ "": "Sans objet", PRESENT: "Présent", CASSE: "Cassé", ABSENT: "Absent" })], ["etat", "État", ETAT],
      ["obstrue", "Obstrué", OUI_NON], ["profondeur_m", "Profondeur (m)", "decimal"], ["date_controle", "Date du contrôle", "date"]] },

    stationnement: { titre: "Parking / garage", cle: "nom", cleApi: "id_stat", permission: "referentiel.editer", champs: [
      ["nom", "Nom", "texte"], ["exploitant", "Exploitant", "texte"], ["telephone", "Téléphone", "texte"], ["capacite", "Capacité", "entier"],
      ["payant", "Payant", OUI_NON], ["tarif_fcfa", "Tarif (FCFA)", "entier"],
      ["tarif_unite", "Par", L({ "": "–", HEURE: "Heure", JOUR: "Jour", NUIT: "Nuit", MOIS: "Mois" })], ["horaires", "Horaires", "texte"],
      ["gardiennage", "Gardiennage", OUI_NON], ["eclaire", "Éclairé", OUI_NON], ["nuisances", "Nuisances", "texte"], ["etat", "État", ETAT]] },

    zones_inondables: { titre: "Zone inondable", cle: "nom", cleApi: "id_zi", permission: "referentiel.editer", champs: [
      ["nom", "Nom", "texte"], ["niveau_alea", "Aléa", L({ FAIBLE: "Faible", MOYEN: "Moyen", FORT: "Fort", TRES_FORT: "Très fort" })],
      ["hauteur_max_cm", "Hauteur d'eau max (cm)", "entier"], ["duree_stagnation_j", "Stagnation (jours)", "entier"],
      ["frequence", "Fréquence", L({ CHAQUE_HIVERNAGE: "Chaque hivernage", FORTES_PLUIES: "Fortes pluies", EXCEPTIONNELLE: "Exceptionnelle" })],
      ["cause", "Cause", L({ POINT_BAS: "Point bas", RESEAU_SATURE: "Réseau saturé", REMONTEE_NAPPE: "Remontée de nappe", OBSTRUCTION: "Obstruction", RUISSELLEMENT: "Ruissellement", MULTIPLE: "Multiple" })],
      ["mesures_existantes", "Mesures existantes", "long"], ["mesures_proposees", "Mesures proposées", "long"]] },

    transport_arrets: { titre: "Arrêt de bus", cle: "nom_arret", cleApi: "id_arret", permission: "referentiel.editer", champs: [
      ["nom_arret", "Nom", "texte"], ["abri", "Abri", OUI_NON], ["banc", "Banc", OUI_NON], ["eclaire", "Éclairé", OUI_NON]] },

    equipements: { titre: "Équipement", cle: "nom", cleApi: "id_equip", permission: "referentiel.editer", champs: [
      ["nom", "Nom", "texte"], ["adresse", "Adresse", "texte"], ["telephone", "Téléphone", "texte"], ["horaires", "Horaires", "texte"],
      ["gestionnaire", "Gestionnaire", "texte"], ["etat", "État", ETAT], ["description", "Description", "long"]] },

    arbres: { titre: "Arbre planté", cle: "code_arbre", cleApi: "id_arbre", permission: "referentiel.editer", champs: [
      ["espece", "Espèce", "texte"],
      ["etat", "État", L({ VIVANT: "Vivant", FRAGILE: "Fragile", MORT: "Mort, à remplacer", REMPLACE: "Remplacé", ABATTU: "Abattu" })],
      ["protection", "Protection", L({ AUCUNE: "Aucune", PNEU: "Pneu", GRILLAGE: "Grillage", MURET: "Muret" })],
      ["hauteur_m", "Hauteur (m)", "decimal"], ["tronc_peint", "Tronc peint", OUI_NON],
      ["parrain", "Famille qui arrose (non publié)", "texte"], ["date_derniere_visite", "Dernière visite", "date"],
      ["observations", "Observations", "texte"]] },
    cameras: { titre: "Caméra", cle: "code_camera", cleApi: "code_camera", permission: "camera.superviser", champs: [
      ["nom", "Nom", "texte"], ["statut", "Statut", L({ EN_PROJET: "En projet", EN_LIGNE: "En ligne", HORS_LIGNE: "Hors ligne", MAINTENANCE: "Maintenance" })],
      ["type_camera", "Type", L({ FIXE: "Fixe", DOME: "Dôme", PTZ: "Motorisée (PTZ)", LECTURE_PLAQUE: "Lecture de plaques" })],
      ["orientation_deg", "Orientation (degrés, 0 = nord)", "entier"], ["angle_champ_deg", "Angle de champ (degrés)", "entier"],
      ["portee_m", "Portée (m)", "entier"], ["vision_nocturne", "Vision nocturne", OUI_NON],
      ["flux_url", "Adresse du flux vidéo (HLS .m3u8, réservé aux opérateurs)", "texte"]] }
  };

  const FIABILITE = { A_VERIFIER: "À vérifier", FAIBLE: "Faible", MOYENNE: "Moyenne", BONNE: "Bonne", CERTIFIEE: "Certifiée" };

  P.edition = {
    FORMULAIRES,
    peutModifier: (couche) => !!FORMULAIRES[couche] && P.peut(FORMULAIRES[couche].permission),

    // Ouvre la fiche de modification ; resout avec les nouvelles valeurs, ou null si annulé
    ouvrir(couche, props) {
      const def = FORMULAIRES[couche];
      const cle = P.connecte ? props[def.cleApi] : props[def.cle];
      let d = document.getElementById("modale-edition");
      if (!d) {
        d = document.createElement("dialog");
        d.id = "modale-edition"; d.className = "modale";
        document.body.appendChild(d);
      }
      const ref = props[def.cle] || cle;
      const champ = ([k, lib, t]) => {
        const v = props[k];
        if (t === "bool") return `<label class="case"><input type="checkbox" name="${k}" ${v ? "checked" : ""}> ${lib}</label>`;
        if (typeof t === "object") return `<label class="champ"><span>${lib}</span><select name="${k}">${v == null && !("" in t) ? '<option value="">Non renseigné</option>' : ""}
          ${Object.entries(t).map(([c, l]) => `<option value="${c}" ${String(v ?? "") === c ? "selected" : ""}>${e(l)}</option>`).join("")}</select></label>`;
        if (t === "long") return `<label class="champ" style="grid-column:1/-1"><span>${lib}</span><textarea name="${k}" rows="2">${e(v ?? "")}</textarea></label>`;
        const type = t === "date" ? "date" : (t === "entier" || t === "decimal") ? "number" : "text";
        const val = t === "date" && v ? String(v).slice(0, 10) : (v ?? "");
        return `<label class="champ"><span>${lib}</span><input name="${k}" type="${type}" ${t === "decimal" ? 'step="0.1"' : t === "entier" ? 'step="1"' : ""} value="${e(val)}"></label>`;
      };
      d.innerHTML = `<div class="modale-entete"><h2>${def.titre} ${e(ref)}</h2><button class="fermer" data-fermer aria-label="Fermer"><i data-lucide="x"></i></button></div>
        <form class="modale-corps" method="dialog" novalidate>
          ${props.donnees_fictives ? `<p class="note-fictif"><i data-lucide="flask-conical"></i>Fiche fictive : corrigez-la avec les informations constatées sur le terrain, puis cochez « Vérifié sur le terrain ».</p>` : ""}
          <div class="champs-2">${def.champs.filter(c => c[2] !== "bool").map(champ).join("")}</div>
          <div class="champs-2">${def.champs.filter(c => c[2] === "bool").map(champ).join("")}</div>
          ${couche !== "cameras" ? `<fieldset style="border:1px solid var(--trait);border-radius:8px;padding:.8rem 1rem;margin:.5rem 0 1rem">
            <legend style="font-weight:700;padding:0 .3rem">Qualité de la donnée</legend>
            <div class="champs-2"><label class="champ"><span>Fiabilité</span><select name="fiabilite">${Object.entries(FIABILITE).map(([c, l]) => `<option value="${c}" ${(props.fiabilite || "A_VERIFIER") === c ? "selected" : ""}>${l}</option>`).join("")}</select></label>
            <label class="case" style="margin-top:1.9rem"><input type="checkbox" name="verifie" ${props.donnees_fictives === false ? "checked" : ""}> Vérifié sur le terrain</label></div>
            <p class="aide" style="margin:0">La date du relevé et votre nom sont enregistrés automatiquement.</p></fieldset>` : ""}
          <p class="erreur-form" role="alert"></p>
          <button class="bouton bouton-vert large" type="submit" value="ok"><i data-lucide="save"></i>Enregistrer les modifications</button>
        </form>`;
      P.icones();
      d.showModal();
      return new Promise((ok) => {
        const form = d.querySelector("form");
        d.onclick = (ev) => { if (ev.target.closest("[data-fermer]") || ev.target === d) { d.close(); ok(null); } };
        form.onsubmit = async (ev) => {
          ev.preventDefault();
          const valeurs = {};
          def.champs.forEach(([k, , t]) => {
            const el = form.elements[k];
            if (t === "bool") valeurs[k] = el.checked;
            else if (t === "entier") valeurs[k] = el.value === "" ? null : parseInt(el.value, 10);
            else if (t === "decimal") valeurs[k] = el.value === "" ? null : parseFloat(el.value);
            else valeurs[k] = el.value.trim() === "" ? null : el.value.trim();
          });
          if (couche !== "cameras") {
            valeurs.fiabilite = form.elements.fiabilite.value;
            if (form.elements.verifie.checked) { valeurs.donnees_fictives = false; if (valeurs.fiabilite === "A_VERIFIER") valeurs.fiabilite = "BONNE"; }
          }
          const btn = form.querySelector("button[type=submit]"); btn.disabled = true;
          try {
            await P.majEntite(couche, cle, valeurs);
            d.close(); P.toast("Fiche mise à jour."); ok(valeurs);
          } catch (x) { form.querySelector(".erreur-form").textContent = x.message; }
          finally { btn.disabled = false; }
        };
      });
    }
  };
})();
