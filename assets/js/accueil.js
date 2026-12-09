/* PRODEV4 - page d'accueil */
(async function () {
  const P = window.PRODEV4;
  document.getElementById("lien-presse").href = window.PRODEV4_CONFIG.ARTICLE_PRESSE;

  // ---------- Plan du quartier dessiné à partir de la géométrie réelle ----------
  try {
    const [zone, lieuxTous, ilots] = await Promise.all([P.couche("zone_intervention"), P.couche("equipements"), P.couche("ilots").catch(() => ({ features: [] }))]);
    const lieux = { features: lieuxTous.features.filter(f => !f.properties.donnees_fictives) };
    const svg = document.querySelector("#plan-quartier svg");
    const ring = zone.features[0].geometry.type === "MultiPolygon"
      ? zone.features[0].geometry.coordinates[0][0] : zone.features[0].geometry.coordinates[0];
    // projection équirectangulaire locale (mètres) puis mise à l'échelle dans le cadre
    const lat0 = ring.reduce((s, c) => s + c[1], 0) / ring.length;
    const k = Math.cos(lat0 * Math.PI / 180);
    const proj = ([lon, lat]) => [lon * k, -lat];
    const pts = ring.map(proj);
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const W = 520, H = 440, m = 40;
    const s = Math.min((W - 2 * m) / (x1 - x0), (H - 2 * m) / (y1 - y0));
    const ox = (W - s * (x1 - x0)) / 2, oy = (H - s * (y1 - y0)) / 2;
    const xy = (c) => { const [x, y] = proj(c); return [ox + (x - x0) * s, oy + (y - y0) * s]; };
    const d = ring.map((c, i) => (i ? "L" : "M") + xy(c).map(v => v.toFixed(1)).join(" ")).join("") + "Z";

    let grille = "";
    for (let g = 20; g < W; g += 40) grille += `<line x1="${g}" y1="0" x2="${g}" y2="${H}"/>`;
    for (let g = 20; g < H; g += 40) grille += `<line x1="0" y1="${g}" x2="${W}" y2="${g}"/>`;

    // placement des étiquettes sans chevauchement (essais : droite, gauche, dessus, dessous)
    const pris = [];
    const chevauche = (b) => pris.some(a => b.x < a.x + a.w && a.x < b.x + b.w && b.y < a.y + a.h && a.y < b.y + b.h);
    const points = lieux.features.map(f => ({ nom: f.properties.nom, pos: xy(f.geometry.coordinates) }))
      .sort((a, b) => a.pos[1] - b.pos[1]);
    points.forEach(p => pris.push({ x: p.pos[0] - 8, y: p.pos[1] - 8, w: 16, h: 16 }));
    const anneau = (r) => r.map((c, i) => (i ? "L" : "M") + xy(c).map(v => v.toFixed(1)).join(" ")).join("") + "Z";
    const dIlots = ilots.features.map(f => {
      const g = f.geometry; const polys = g.type === "MultiPolygon" ? g.coordinates : [g.coordinates];
      return polys.map(p => anneau(p[0])).join("");
    }).join("");
    const html = `<g class="grille">${grille}</g>
      <path class="perimetre trace" d="${d}"/>
      <path class="ilot ilots" d="${dIlots}"/>
      ${points.map(({ nom, pos: [x, y] }) => {
        const w = nom.length * 7.2, h = 16;
        const essais = [
          { tx: x + 12, ty: y + 4, a: "start", b: { x: x + 10, y: y - 10, w, h } },
          { tx: x - 12, ty: y + 4, a: "end", b: { x: x - 10 - w, y: y - 10, w, h } },
          { tx: x, ty: y - 14, a: "middle", b: { x: x - w / 2, y: y - 28, w, h } },
          { tx: x, ty: y + 24, a: "middle", b: { x: x - w / 2, y: y + 10, w, h } }
        ].filter(t => t.b.x >= 0 && t.b.x + t.b.w <= W);
        const choix = essais.find(t => !chevauche(t.b)) || essais[0];
        pris.push(choix.b);
        return `<g class="lieu"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="7"/>
          <text x="${choix.tx.toFixed(1)}" y="${choix.ty.toFixed(1)}" text-anchor="${choix.a}">${P.echapper(nom)}</text></g>`;
      }).join("")}`;
    svg.insertAdjacentHTML("beforeend", html);
    const chemin = svg.querySelector(".trace");
    chemin.style.setProperty("--longueur", Math.ceil(chemin.getTotalLength()));
  } catch (e) { console.warn("Plan du quartier indisponible", e); }

  // ---------- Mosaïque de photos (albums réels uniquement) ----------
  try {
    const albums = (await P.phototheque()).filter(x => !x.exemple && x.photos && x.photos.length);
    // sélection « à la une » (champ accueil dans data/phototheque.json), sinon une photo par album à tour de rôle
    let choix = albums.flatMap(al => al.photos.filter(p => p.accueil).map(p => ({ ...p, slug: al.slug }))).sort((x, y) => x.accueil - y.accueil).slice(0, 6);
    for (let i = 0; choix.length < 6 && i < 12; i++) albums.forEach(al => { const p = al.photos[i]; if (p && choix.length < 6 && !choix.some(c => c.fichier === p.fichier)) choix.push({ ...p, slug: al.slug }); });
    const m = document.getElementById("mosaique");
    if (choix.length) m.innerHTML = choix.map((p, i) => `<a href="phototheque.html#${P.echapper(p.slug)}" class="${i === 0 ? "grande" : ""}">
      <img src="${P.echapper(i === 0 ? p.fichier : (p.vignette || p.fichier))}" alt="${P.echapper(p.legende || "Activité PRODEV4")}" loading="lazy"></a>`).join("");
    else m.closest("section").hidden = true;
  } catch (e) { console.warn(e); }

  // ---------- Chiffres clés du référentiel ----------
  try {
    const r = await P.syntheseReferentiel();
    const ch = [
      [r.nb_batiments, "bâtiments recensés"], [r.km_voirie + " km", "de voirie"],
      [r.nb_lampadaires, "lampadaires"], [r.nb_lampadaires_defaillants, "lampadaires à réparer"],
      [r.nb_arbres, "arbres plantés et suivis"], [r.pct_arbres_vivants + " %", "des arbres plantés toujours vivants"]
    ];
    document.getElementById("chiffres").innerHTML = ch.map(([v, l]) => `<div class="chiffre"><b>${v}</b><span>${l}</span></div>`).join("");
    document.getElementById("note-fictif").hidden = !r.contient_donnees_fictives;
  } catch (e) { console.warn(e); }

  // ---------- Aperçu des programmes par pôle ----------
  try {
    const { poles, programmes } = await P.programmes();
    const parPole = {};
    programmes.forEach(p => (parPole[p.pole] = parPole[p.pole] || []).push(p));
    const nbReal = programmes.filter(p => p.statut === "REALISE").length;
    document.getElementById("titre-programmes").textContent = `${programmes.length} programmes, dont ${nbReal} déjà réalisés`;
    document.getElementById("apercu-programmes").innerHTML = Object.entries(parPole).map(([code, liste]) => `
      <div class="pole" style="--couleur:${poles[code].couleur}">
        <h3>${poles[code].libelle}</h3>
        <ul>${liste.map(p => `<li><a href="projets.html#${p.code.toLowerCase()}"><i data-lucide="${p.icone}"></i>${P.echapper(p.nom)}</a></li>`).join("")}</ul>
      </div>`).join("");
  } catch (e) { console.warn(e); }

  // ---------- Prochains rendez-vous ----------
  try {
    const maintenant = Date.now();
    const evts = (await P.evenements())
      .filter(e => new Date(e.date_fin || e.date_debut).getTime() >= maintenant)
      .sort((a, b) => new Date(a.date_debut) - new Date(b.date_debut)).slice(0, 3);
    const ul = document.getElementById("prochains-rdv");
    ul.innerHTML = evts.length ? evts.map(e => `
      <li><div class="date-bloc"><span class="jour">${P.jour(e.date_debut)}</span><span class="mois">${P.moisCourt(e.date_debut)}</span></div>
        <div><h3><a href="agenda.html#${e.slug}">${P.echapper(e.titre)}</a>${e.exemple ? '<span class="badge-exemple">Exemple</span>' : ""}</h3>
        <p class="lieu">${P.heure(e.date_debut)}, ${P.echapper(e.lieu || "")}</p></div></li>`).join("")
      : `<li class="vide">Aucun rendez-vous programmé pour l'instant.</li>`;
  } catch (e) { console.warn(e); }

  P.icones();
})();
