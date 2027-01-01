/* Noms affichés des exercices. Les noms internes restent ceux des versions précédentes :
   l’historique, les notes et les paliers du téléphone y sont rattachés, ne les renomme pas. */
const Names = (() => {
  // nom interne → nom usuel. Un exercice absent s’affiche sous son nom interne.
  // « Nom, variante » : sans entrée propre, seul le nom avant la virgule est traduit.
  const LABELS = {
    "Planche, un pied levé": "Planche, une jambe levée",
    "Planche, coudes avancés": "Long lever plank",
    "Planche côté": "Planche latérale",
    "Planche côté gauche": "Planche latérale gauche",
    "Planche côté droit": "Planche latérale droite",
    "Enroulement inversé": "Reverse crunch",
    "Pont avec mini-bande": "Pont fessier avec mini-bande",
    "Pont maintien court": "Pont fessier isométrique",
    "Bird dog, coude au genou": "Bird dog crunch",
    "Bird dog, coude au genou et pause": "Bird dog crunch, pause",
    "Touches d’épaules": "Shoulder taps",
    "Touches à quatre pattes": "Shoulder taps à quatre pattes",
    "Marche sur le dos": "Supine march",
    "Marche sur le dos, pieds en l’air": "Heel taps",
    "Marche sur le dos, jambe tendue": "Dead bug, jambes seules",
    "Roue à genoux": "Ab wheel rollout",
    "Abdos sur ballon": "Lean back sur swiss ball",
    "Dead bug bras seuls": "Dead bug, bras seuls",
    "Dead bug talons alternés": "Dead bug, heel taps",
    "Bird dog bras seuls": "Bird dog, bras seuls",
    "Bird dog jambes seules": "Bird dog, jambes seules",
    "Respiration allongée": "Respiration diaphragmatique",
    "Glissé du talon": "Heel slides",
    "Ouverture du genou": "Bent knee fallout",
    "Pression mains-cuisses": "Single-leg abdominal press",
    "Recul à quatre pattes": "Rock back",
    "Dos rond doux": "Cat stretch",
    "Assis-debout": "Sit-to-stand",
    "Montée sur pointes": "Calf raises",
    "Abduction debout": "Abduction de hanche debout",
    "Coquillage sans bande": "Clamshell",
    "Coquillage avec mini-bande": "Clamshell avec mini-bande",
    "Serrage de coussin": "Adductor squeeze",
    "Ouverture des bras debout": "Chest opener",
    "Tirage bande sous les pieds": "Rowing assis avec élastique",
    "Flexion de coude légère": "Curl biceps",
  };
  const own = (name) => Object.hasOwn(LABELS, name) && LABELS[name];
  function of(name) {
    const [base, ...variant] = name.split(", ");
    return own(name) || [own(base) || base, ...variant].join(", ");
  }
  return { of };
})();
