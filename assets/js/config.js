/*
 * Configuration de la plateforme PRODEV4
 *
 * API_URL vide  -> mode démonstration : données lues dans /data (GeoJSON/JSON),
 *                  signalements conservés dans le navigateur du visiteur.
 * API_URL rempli -> mode connecté : données et signalements servis par l'API
 *                  PostGIS (voir docker-compose.yml), ex. "https://api.prodev4.sn".
 */
window.PRODEV4_CONFIG = {
  API_URL: "",
  CENTRE: [14.7662, -17.4215],
  ZOOM: 16,
  NUMERO_VEILLE: "",   // numéro unique de veille Qsafe (ex. "+221 77 000 00 00"), affiché dès qu'il est renseigné
  CONTACT_EMAIL: "contact@prodev4.sn",
  ARTICLE_PRESSE: "https://www.seneweb.com/fr/news/Societe/parcelles-assainies-ces-jeunes-qui-changent-le-visage-de-leur-cite-a-travers-l-action-citoyenne_n_367849.html"
};
