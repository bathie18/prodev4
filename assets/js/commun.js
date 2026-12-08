/* PRODEV4 - éléments communs : en-tête, pied de page, données, utilitaires */
(function () {
  const C = window.PRODEV4_CONFIG;
  const page = document.body.dataset.page;

  const LOGO = `<svg viewBox="0 0 40 40" aria-hidden="true">
    <rect width="40" height="40" rx="8" fill="#22307F"/>
    <path d="M9 28 L14 11 L31 16 L29 25 L22 24 L21 29 Z" fill="#F5C518" stroke="#16182B" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="19" cy="20" r="3" fill="#B8235A"/></svg>`;

  const liens = [
    ["index.html", "accueil", "Accueil"],
    ["projets.html", "projets", "Projets"],
    ["agenda.html", "agenda", "Agenda"],
    ["carte.html", "carte", "Carte du quartier"]
  ];

  const entete = document.getElementById("entete");
  if (entete) {
    entete.className = "entete";
    entete.innerHTML = `<div class="conteneur">
      <a class="marque" href="index.html">${LOGO}<span>PRODEV4</span></a>
      <button class="menu-mobile" aria-expanded="false" aria-controls="nav-principale" aria-label="Ouvrir le menu"><i data-lucide="menu"></i></button>
      <nav class="nav" id="nav-principale" aria-label="Navigation principale">
        ${liens.map(([h, id, t]) => `<a href="${h}"${id === page ? ' aria-current="page"' : ""}>${t}</a>`).join("")}
        <a class="bouton bouton-signaler" href="carte.html#signaler"><i data-lucide="megaphone"></i>Signaler un problème</a>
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
      <div><h2>PRODEV4</h2>
        <p>Association citoyenne de l'Unité 04 des Parcelles Assainies, Dakar.<br>S'unir, bâtir, embellir.</p></div>
      <div><h2>La plateforme</h2><ul>${liens.map(([h, , t]) => `<li><a href="${h}">${t}</a></li>`).join("")}</ul></div>
      <div><h2>Nous rejoindre</h2><ul>
        <li><a href="mailto:${C.CONTACT_EMAIL}">${C.CONTACT_EMAIL}</a></li>
        <li><a href="carte.html#signaler">Signaler un problème</a></li>
        <li><a href="${C.ARTICLE_PRESSE}" rel="noopener" target="_blank">PRODEV4 dans la presse</a></li></ul></div>
      <p class="credits">Fonds de carte © contributeurs OpenStreetMap, imagerie Esri. Données du quartier : PRODEV4 (WGS 84 / EPSG:4326).</p>
    </div>`;
  }

  // ------------------------------------------------------------- données
  const api = (chemin) => fetch(C.API_URL.replace(/\/$/, "") + chemin).then(r => {
    if (!r.ok) throw new Error(r.status); return r.json();
  });
  const local = (f) => fetch(f).then(r => { if (!r.ok) throw new Error(f); return r.json(); });

  const P = window.PRODEV4 = {
    connecte: Boolean(C.API_URL),

    programmes: () => local("data/programmes.json"),

    async evenements() {
      if (P.connecte) {
        const fc = await api("/api/evenements");
        return fc.features.map(f => ({ ...f.properties, coords: f.geometry ? f.geometry.coordinates : null }));
      }
      return (await local("data/agenda.json")).evenements;
    },

    couche(nom) {
      const fichiers = { zone_intervention: "data/limites_quartiers.geojson", equipements: "data/points_remarquables.geojson" };
      if (P.connecte) return api("/api/couches/" + nom);
      return fichiers[nom] ? local(fichiers[nom]) : Promise.resolve({ type: "FeatureCollection", features: [] });
    },

    // Signalements : API, ou stockage du navigateur en mode démonstration
    async signalements() {
      if (P.connecte) return api("/api/signalements");
      return { type: "FeatureCollection", features: lireLocal() };
    },
    async envoyerSignalement(s) {
      if (P.connecte) {
        const r = await fetch(C.API_URL.replace(/\/$/, "") + "/api/signalements", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(s)
        });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.detail || "Le signalement n'a pas pu être envoyé.");
        return j;
      }
      const liste = lireLocal();
      const reference = "DEMO-" + String(liste.length + 1).padStart(4, "0");
      liste.unshift({
        type: "Feature", geometry: { type: "Point", coordinates: [s.lon, s.lat] },
        properties: { reference, type_sig: s.type_sig, titre: s.titre, description: s.description, adresse: s.adresse,
          statut: "NOUVEAU", statut_libelle: "Nouveau", nb_soutiens: 0, date_creation: new Date().toISOString() }
      });
      try { localStorage.setItem("prodev4_signalements", JSON.stringify(liste)); } catch (e) { P._memoire = liste; }
      return { reference };
    },

    // ------------------------------------------------------- utilitaires
    dateLongue: (d) => new Date(d).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Dakar" }),
    heure: (d) => new Date(d).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Dakar" }),
    jour: (d) => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", timeZone: "Africa/Dakar" }),
    moisCourt: (d) => new Date(d).toLocaleDateString("fr-FR", { month: "short", timeZone: "Africa/Dakar" }).replace(".", ""),
    moisAnnee: (d) => { const s = new Date(d).toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "Africa/Dakar" }); return s[0].toUpperCase() + s.slice(1); },
    echapper: (s) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])),

    toast(msg, erreur) {
      const t = document.createElement("div");
      t.className = "toast" + (erreur ? " erreur" : "");
      t.setAttribute("role", erreur ? "alert" : "status");
      t.textContent = msg;
      document.body.appendChild(t);
      setTimeout(() => t.remove(), 5000);
    },

    icones() { if (window.lucide) window.lucide.createIcons(); },

    // Fichier .ics pour ajouter un événement à son agenda
    ics(e) {
      const f = (d) => new Date(d).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
      const fin = e.date_fin || new Date(new Date(e.date_debut).getTime() + 2 * 3600e3).toISOString();
      const txt = (s) => String(s || "").replace(/([,;\\])/g, "\\$1").replace(/\n/g, "\\n");
      const contenu = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//PRODEV4//Agenda//FR", "BEGIN:VEVENT",
        `UID:${e.slug}@prodev4`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(e.date_debut)}`, `DTEND:${f(fin)}`,
        `SUMMARY:${txt(e.titre)}`, `LOCATION:${txt((e.lieu || "") + ", Parcelles Assainies, Dakar")}`,
        `DESCRIPTION:${txt(e.resume)}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([contenu], { type: "text/calendar" }));
      a.download = e.slug + ".ics"; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
  };

  function lireLocal() {
    try { return JSON.parse(localStorage.getItem("prodev4_signalements") || "[]"); }
    catch (e) { return P._memoire || []; }
  }

  document.addEventListener("DOMContentLoaded", () => P.icones());
})();
