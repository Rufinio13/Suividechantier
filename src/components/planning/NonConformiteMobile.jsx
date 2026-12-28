// Téléphone : une non-conformité en version compacte, comme les actions du chantier.
// Appui sur le libellé : ouvre le point dans le contrôle qualité. Flèche : déplie le détail.
import React, { useState } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { StorageImage } from '@/components/StorageImage.jsx';
import { openStorageFile } from '@/lib/storage';
import { Camera, ChevronDown, ExternalLink } from 'lucide-react';
import { estEnRetard, joursDeRetard, formatDatePrevue } from '@/lib/bureauEtudes';

function Photos({ titre, photos }) {
  if (!photos?.length) return null;
  return (
    <div>
      <p className="mb-1 text-xs font-medium text-slate-600">{titre}</p>
      <div className="flex flex-wrap gap-2">
        {photos.map((photo, i) => (
          <StorageImage key={i} src={photo.url || photo} alt={`${titre} ${i + 1}`}
            className="h-16 w-16 cursor-pointer rounded border object-cover"
            onClick={() => openStorageFile(photo.url || photo)} />
        ))}
      </div>
    </div>
  );
}

export function NonConformiteMobile({ pnc, artisan, onOuvrir, onValider }) {
  const [ouvert, setOuvert] = useState(false);
  const echeance = { date_prevue: String(pnc.dateReprisePrevisionnelle || '').slice(0, 10), checked: false };
  const retard = !pnc.artisan_repris && estEnRetard(echeance);
  const date = formatDatePrevue(echeance.date_prevue);
  const nbPhotos = (pnc.photos?.length || 0) + (pnc.artisan_repris_photos?.length || 0);

  // La non-conformité disparaît de la liste une fois validée : on évite l'appui involontaire
  const valider = () => {
    if (window.confirm(`Valider la reprise de « ${pnc.libelle} » ?\nLe point passera en Conforme.`)) onValider();
  };

  return (
    <li className={`rounded-lg border border-l-4 ${pnc.artisan_repris
      ? 'border-yellow-300 border-l-yellow-500 bg-yellow-50'
      : 'border-red-200 border-l-red-500 bg-red-50'}`}>
      <div className="flex items-start">
        <label className="flex shrink-0 cursor-pointer p-3">
          <Checkbox checked={false} onCheckedChange={valider} aria-label="Valider la reprise" className="h-5 w-5" />
        </label>
        <button type="button" onClick={onOuvrir} className="min-w-0 flex-1 py-2.5 text-left">
          <span className={`break-words text-[15px] font-medium leading-snug text-slate-900 ${ouvert ? 'block' : 'line-clamp-2'}`}>{pnc.libelle}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-600">
            {pnc.artisan_repris && <span className="font-semibold text-yellow-700">Reprise à valider</span>}
            {retard && <span className="font-semibold text-red-700">Retard {joursDeRetard(echeance)} j</span>}
            {!retard && date && <span>{date}</span>}
            {artisan && <span className="min-w-0 break-words">{artisan}</span>}
            {nbPhotos > 0 && <span className="inline-flex items-center gap-1"><Camera size={12} />{nbPhotos}</span>}
          </span>
        </button>
        <button type="button" onClick={() => setOuvert(o => !o)} aria-expanded={ouvert}
          aria-label={ouvert ? 'Refermer le détail' : 'Voir le détail'} className="shrink-0 p-3 text-slate-400">
          <ChevronDown size={18} className={`transition-transform ${ouvert ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {ouvert && (
        <div className="space-y-2 border-t border-slate-200/70 p-3 text-sm text-slate-700">
          <p className="text-xs text-slate-500">{pnc.modeleTitre} &gt; {pnc.categorieNom} &gt; {pnc.sousCategorieNom}</p>
          {pnc.explicationNC && <p className="whitespace-pre-wrap">{pnc.explicationNC}</p>}
          <Photos titre="Photos" photos={pnc.photos} />
          {pnc.artisan_repris_commentaire && <p><span className="font-medium">Artisan :</span> {pnc.artisan_repris_commentaire}</p>}
          <Photos titre="Photos de reprise" photos={pnc.artisan_repris_photos} />
          <p className="text-xs">Reprise au plus tard : {date || 'non définie'}</p>
          {pnc.date_intervention_artisan && (
            <p className="text-xs">Intervention prévue le {formatDatePrevue(String(pnc.date_intervention_artisan).slice(0, 10))}</p>
          )}
          <Button variant="outline" size="sm" onClick={onOuvrir} className="w-full bg-white">
            <ExternalLink size={14} className="mr-1.5" /> Ouvrir la non-conformité
          </Button>
        </div>
      )}
    </li>
  );
}
