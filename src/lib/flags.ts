// Interrupteurs (feature flags) de l'app.
// Une variable NEXT_PUBLIC_ est recopiée dans le code envoyé au navigateur au moment du build :
// le menu (composant client) peut donc la lire. Elle ne contient aucun secret.

/**
 * Mode MVP Guichet-Emplois : NEXT_PUBLIC_MVP_MODE=1.
 * Masque, sans les supprimer, les pages Rapports, Mes Documents, Mon Profil et Aide,
 * et les fenêtres « Lancer une collecte » et « Générer un rapport ».
 * Absent (comme dans la CI) : l'app d'avant, avec ses données factices.
 */
export const isMvpMode = process.env.NEXT_PUBLIC_MVP_MODE === '1'
