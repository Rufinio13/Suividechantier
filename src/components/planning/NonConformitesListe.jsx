// Non-conformités à traiter d'un chantier, avec le même visuel que les commentaires chantier.
// Ordinateur / tablette : tableau. Téléphone : liste compacte, la flèche déplie le détail.
// Un clic sur la désignation ouvre le point dans le contrôle qualité.
import React, { useState } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { StorageImage } from '@/components/StorageImage.jsx';
import { openStorageFile } from '@/lib/storage';
import { Camera, ChevronDown, ExternalLink } from 'lucide-react';
import { useEstMobile } from '@/components/taches/PointsBE.jsx';
import { estEnRetard, joursDeRetard, formatDatePrevue } from '@/lib/bureauEtudes';

// Échéance de reprise. Une reprise déjà faite par l'artisan n'est plus en retard : elle attend la validation
const echeanceDe = (pnc) => {
  const echeance = { date_prevue: String(pnc.dateReprisePrevisionnelle || '').slice(0, 10), checked: false };
  const retard = !pnc.artisan_repris && estEnRetard(echeance);
  return { date: formatDatePrevue(echeance.date_prevue), retard, jours: retard ? joursDeRetard(echeance) : 0 };
};

const jour = (iso) => formatDatePrevue(String(iso || '').slice(0, 10));

// La non-conformité disparaît de la liste une fois validée : on évite le clic involontaire
const confirmerValidation = (pnc, onValider) => {
  if (window.confirm(`Valider la reprise de « ${pnc.libelle} » ?\nLe point passera en Conforme.`)) onValider(pnc);
};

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

function NonConformiteMobile({ pnc, artisan, onOuvrir, onValider }) {
  const [ouvert, setOuvert] = useState(false);
  const { date, retard, jours } = echeanceDe(pnc);
  const nbPhotos = (pnc.photos?.length || 0) + (pnc.artisan_repris_photos?.length || 0);

  return (
    <li className={`rounded-lg border border-l-4 ${pnc.artisan_repris
      ? 'border-yellow-300 border-l-yellow-500 bg-yellow-50'
      : 'border-red-200 border-l-red-500 bg-red-50'}`}>
      <div className="flex items-start">
        <label className="flex shrink-0 cursor-pointer p-3">
          <Checkbox checked={false} onCheckedChange={onValider} aria-label="Valider la reprise" className="h-5 w-5" />
        </label>
        <button type="button" onClick={onOuvrir} className="min-w-0 flex-1 py-2.5 text-left">
          <span className={`break-words text-[15px] font-medium leading-snug text-slate-900 ${ouvert ? 'block' : 'line-clamp-2'}`}>{pnc.libelle}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-600">
            {pnc.artisan_repris && <span className="font-semibold text-yellow-700">Reprise à valider</span>}
            {retard && <span className="font-semibold text-red-700">Retard {jours} j</span>}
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
            <p className="text-xs">Intervention prévue le {jour(pnc.date_intervention_artisan)}</p>
          )}
          <Button variant="outline" size="sm" onClick={onOuvrir} className="w-full bg-white">
            <ExternalLink size={14} className="mr-1.5" /> Ouvrir la non-conformité
          </Button>
        </div>
      )}
    </li>
  );
}

const MAX_VIGNETTES = 3;

function LigneNonConformite({ pnc, artisan, onOuvrir, onValider }) {
  const { date, retard, jours } = echeanceDe(pnc);
  const photos = [...(pnc.photos || []), ...(pnc.artisan_repris_photos || [])];
  const enPlus = photos.length - MAX_VIGNETTES;

  return (
    <tr className={`border-b last:border-0 align-top ${pnc.artisan_repris ? 'bg-yellow-50 border-yellow-100' : retard ? 'bg-red-50 border-red-100' : 'border-slate-100'}`}>
      <td className={`px-3 py-2 ${pnc.artisan_repris ? 'shadow-[inset_4px_0_0_#eab308]' : retard ? 'shadow-[inset_4px_0_0_#ef4444]' : ''}`}>
        <button type="button" onClick={onOuvrir} title="Ouvrir la non-conformité"
          className="break-words text-left font-semibold leading-snug text-slate-900 hover:underline">
          {pnc.libelle}
        </button>
        <p className="mt-0.5 text-[11px] text-slate-500">
          {pnc.categorieNom} &gt; {pnc.sousCategorieNom}{pnc.isChantierSpecific && ' · Point spécifique chantier'}
        </p>
      </td>
      <td className="px-3 py-2">
        <span className={retard ? 'font-semibold text-red-700' : 'text-slate-700'}>{date || <span className="text-slate-400">Non définie</span>}</span>
        {retard && <p className="text-[11px] font-semibold text-red-700">Retard {jours} j</p>}
        {pnc.date_intervention_artisan && <p className="text-[11px] text-blue-700">Intervention le {jour(pnc.date_intervention_artisan)}</p>}
      </td>
      <td className="px-3 py-2">
        <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${pnc.artisan_repris ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-700'}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${pnc.artisan_repris ? 'bg-yellow-500' : 'bg-red-500'}`} />
          {pnc.artisan_repris ? 'À valider' : 'À reprendre'}
        </span>
        {pnc.artisan_repris && pnc.artisan_repris_date && <p className="mt-0.5 text-[11px] text-slate-500">Repris le {jour(pnc.artisan_repris_date)}</p>}
      </td>
      <td className="break-words px-3 py-2 text-slate-800">
        {pnc.explicationNC && <p className="whitespace-pre-wrap">{pnc.explicationNC}</p>}
        {pnc.artisan_repris_commentaire && <p className="text-xs text-slate-600"><span className="font-medium">Artisan :</span> {pnc.artisan_repris_commentaire}</p>}
      </td>
      <td className="break-words px-3 py-2 text-slate-800">{artisan}</td>
      <td className="px-3 py-2">
        <div className="flex flex-wrap gap-1">
          {photos.slice(0, MAX_VIGNETTES).map((photo, i) => (
            <StorageImage key={i} src={photo.url || photo} alt={`Photo ${i + 1}`}
              className="h-9 w-9 cursor-pointer rounded border object-cover hover:opacity-80"
              onClick={() => openStorageFile(photo.url || photo)} />
          ))}
          {enPlus > 0 && (
            <button type="button" onClick={onOuvrir} title="Voir toutes les photos"
              className="h-9 w-9 rounded border bg-white text-xs font-medium text-slate-600 hover:bg-slate-50">+{enPlus}</button>
          )}
        </div>
      </td>
      <td className="px-3 py-2 text-center">
        <Checkbox checked={false} onCheckedChange={onValider} aria-label="Valider la reprise" title="Valider la reprise" />
      </td>
      <td className="py-1.5 pr-2 text-right">
        <button type="button" onClick={onOuvrir} title="Ouvrir la non-conformité" aria-label="Ouvrir la non-conformité"
          className="p-1 text-slate-400 hover:text-slate-800"><ExternalLink size={16} /></button>
      </td>
    </tr>
  );
}

/**
 * - points : non-conformités à traiter
 * - nomArtisan(id) : nom affiché de l'artisan concerné
 * - onOuvrir(pnc) : ouvre le point dans le contrôle qualité
 * - onValider(pnc) : valide la reprise (après confirmation)
 */
export function NonConformitesListe({ points, nomArtisan, onOuvrir, onValider }) {
  const mobile = useEstMobile();
  const Ligne = mobile ? NonConformiteMobile : LigneNonConformite;
  const lignes = points.map((pnc, idx) => (
    <Ligne key={`${pnc.modeleId}-${pnc.pointControleId}-${idx}`} pnc={pnc} artisan={nomArtisan(pnc.soustraitant_id)}
      onOuvrir={() => onOuvrir(pnc)} onValider={() => confirmerValidation(pnc, onValider)} />
  ));

  if (mobile) return <ul className="space-y-2">{lignes}</ul>;

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className="w-full min-w-[900px] table-fixed text-sm">
        <colgroup>
          <col />
          <col className="w-36" />
          <col className="w-32" />
          <col />
          <col className="w-32" />
          <col className="w-36" />
          <col className="w-20" />
          <col className="w-10" />
        </colgroup>
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-medium text-slate-500">
            <th className="px-3 py-2 font-medium">Désignation</th>
            <th className="px-3 py-2 font-medium">Reprise au plus tard</th>
            <th className="px-3 py-2 font-medium">Statut</th>
            <th className="px-3 py-2 font-medium">Commentaire</th>
            <th className="px-3 py-2 font-medium">Qui</th>
            <th className="px-3 py-2 font-medium">Photos</th>
            <th className="px-3 py-2 text-center font-medium">Valider</th>
            <th />
          </tr>
        </thead>
        <tbody>{lignes}</tbody>
      </table>
    </div>
  );
}
