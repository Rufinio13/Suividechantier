import { rgb, StandardFonts } from 'pdf-lib';

// Repère, dans un marché de travaux, les cases à remplir par l'artisan, grâce aux
// libellés imprimés (et non à des positions fixes : elles bougent selon le contenu).
//   « POUR L'ENTREPRISE »          → signature, sous le nom
//   « A : ..... »  « le : ..... »  → lieu et date, sur les pointillés
//   « Fait à : »   « Le : »        → lieu et date à la suite, signature dessous
// Unités : points PDF, origine en bas à gauche.

const NOIR = rgb(0, 0, 0);
const GRIS = rgb(0.4, 0.4, 0.4);
const LARGEUR_CASE = 225;

const normaliser = (s) => s.replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();

/**
 * @returns {Promise<Array<{page, signatures, lieux, dates}>>} pages à remplir ;
 * tableau vide si ce n'est pas un document de ce modèle.
 */
export async function trouverZones(pdfjs, donnees) {
  const pdf = await pdfjs.getDocument({ data: donnees, isEvalSupported: false }).promise;
  try {
    const pages = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const contenu = await (await pdf.getPage(n)).getTextContent();
      const textes = contenu.items
        .filter(i => i.str?.trim())
        .map(i => ({ t: normaliser(i.str), x: i.transform[4], y: i.transform[5], w: i.width, taille: Math.abs(i.transform[3]) || 9 }));
      const zone = { page: n - 1, signatures: [], lieux: [], dates: [] };

      // Début des pointillés (largeur du point en Helvetica : 0,278 × taille)
      const surPointilles = (i) => {
        const nb = i.t.match(/\.+$/)[0].length;
        const largeur = nb * 0.278 * i.taille;
        return { x: i.x + i.w - largeur + 2, y: i.y + 2, largeur: largeur - 2 };
      };
      const aLaSuite = (i) => ({ x: i.x + i.w + 4, y: i.y, largeur: LARGEUR_CASE - i.w - 4 });

      const entreprise = textes.find(i => /^POUR L'ENTREPRISE$/i.test(i.t));
      if (entreprise) {
        const nom = textes.find(i => Math.abs(i.x - entreprise.x) < 2 && i.y < entreprise.y && entreprise.y - i.y < 20);
        zone.signatures.push({ x: entreprise.x, haut: (nom || entreprise).y - 5, largeur: LARGEUR_CASE, hauteur: 48 });
        const lieu = textes.find(i => /^[AÀ] ?: ?\.{5,}$/.test(i.t));
        const date = textes.find(i => /^le ?: ?\.{5,}$/i.test(i.t));
        if (lieu) zone.lieux.push(surPointilles(lieu));
        if (date) zone.dates.push(surPointilles(date));
      }

      for (const fait of textes.filter(i => /^Fait à ?:$/i.test(i.t))) {
        const dessous = textes.filter(i => i.y < fait.y && fait.y - i.y < 30 && i.x >= fait.x - 2 && i.x < fait.x + 30);
        const date = dessous.find(i => /^Le ?:$/i.test(i.t));
        zone.lieux.push(aLaSuite(fait));
        if (date) zone.dates.push(aLaSuite(date));
        const bas = Math.min(fait.y, ...dessous.map(i => i.y));
        zone.signatures.push({ x: fait.x, haut: bas - 5, largeur: LARGEUR_CASE, hauteur: 37 });
      }

      if (zone.signatures.length) pages.push(zone);
    }
    return pages;
  } finally {
    pdf.destroy();
  }
}

/** Remplit les cases repérées : signature, lieu, date (+ mention discrète sur chaque page). */
export async function remplirZones(pdfDoc, zones, { image, ratio, lieu, date, mention }) {
  const police = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const ecrire = (page, texte, { x, y, largeur }) => {
    // Un nom de ville long est réduit pour tenir dans la zone
    const taille = Math.min(9, 9 * largeur / police.widthOfTextAtSize(texte, 9));
    page.drawText(texte, { x, y, size: taille, font: police, color: NOIR });
  };

  const pages = pdfDoc.getPages();
  for (const zone of zones) {
    const page = pages[zone.page];
    zone.lieux.forEach(z => ecrire(page, lieu, z));
    zone.dates.forEach(z => ecrire(page, date, z));
    zone.signatures.forEach(({ x, haut, largeur, hauteur }) => {
      const maxL = Math.min(largeur, 170);
      const l = Math.min(maxL, hauteur * ratio);
      const h = l / ratio;
      page.drawImage(image, { x: x + (largeur - l) / 2, y: haut - hauteur + (hauteur - h) / 2, width: l, height: h });
    });
  }

  // Trace sur toutes les pages, juste au-dessus du pied de page
  pages.forEach(page => {
    const l = police.widthOfTextAtSize(mention, 6);
    page.drawText(mention, { x: page.getWidth() - 35 - l, y: 48, size: 6, font: police, color: GRIS });
  });
}
