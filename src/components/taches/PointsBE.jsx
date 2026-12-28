// Tâches d'une note (journal des commentaires ou Bureau d'Études) :
// Désignation · Date prévisionnelle · Priorité · Action / commentaire · Qui · Terminé
// Ordinateur / tablette : tableau. Téléphone : liste compacte, on appuie sur une tâche pour l'ouvrir.
// Utilisé par le Planning (journal + Bureau d'Études) et par l'onglet BE.
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { ChevronDown, X, Plus, MessageSquare, Trash2 } from 'lucide-react';
import { pourLaTache, formatDateHeure } from '@/components/taches/TachesInline.jsx';
import { IMPORTANCES, importanceDe, estEnRetard, joursDeRetard, estPourAujourdhui, formatDatePrevue } from '@/lib/bureauEtudes';

// Date ISO → JJ/MM/AAAA (heure locale)
const formatJour = (iso) => {
  const d = new Date(iso);
  return isNaN(d) ? '' : d.toLocaleDateString('fr-FR');
};

// Affichage téléphone (sous 768 px)
const REQUETE_MOBILE = '(max-width: 767px)';
export function useEstMobile() {
  const [mobile, setMobile] = useState(() => typeof window !== 'undefined' && window.matchMedia(REQUETE_MOBILE).matches);
  useEffect(() => {
    const mq = window.matchMedia(REQUETE_MOBILE);
    const surChangement = (e) => setMobile(e.matches);
    mq.addEventListener('change', surChangement);
    return () => mq.removeEventListener('change', surChangement);
  }, []);
  return mobile;
}

// Sur téléphone, texte en 16 px : en dessous, l'iPhone zoome tout seul quand on touche le champ
const CHAMP = 'w-full rounded-md border border-transparent bg-transparent px-2 py-1 text-base md:text-sm hover:border-slate-200 focus:border-slate-300 focus:bg-white focus:outline-none disabled:hover:border-transparent';

// Zone de texte dont la hauteur suit exactement son contenu (le texte revient à la ligne).
// Recalculée quand le texte change ET quand la largeur change (rotation du téléphone,
// onglet affiché après coup, animation d'ouverture…), sinon la hauteur reste figée trop grande.
export function TexteAuto({ className = '', ...props }) {
  const ref = useRef(null);

  const ajuster = () => {
    const el = ref.current;
    if (!el || !el.offsetWidth) return; // invisible : on attend d'avoir une vraie largeur
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  };

  useLayoutEffect(ajuster, [props.value]);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let largeur = el.offsetWidth;
    const ro = new ResizeObserver(() => {
      if (el.offsetWidth !== largeur) { largeur = el.offsetWidth; ajuster(); }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return <textarea ref={ref} rows={1} {...props} className={`block resize-none overflow-hidden leading-snug ${className}`} />;
}

// Texte modifiable sur place : enregistré en quittant le champ ou sur Entrée, Échap annule
function ChampTexte({ valeur, placeholder, onEnregistrer, disabled, className = '', obligatoire = false }) {
  const [texte, setTexte] = useState(valeur || '');
  useEffect(() => { setTexte(valeur || ''); }, [valeur]);

  const enregistrer = () => {
    const t = texte.trim();
    if (obligatoire && !t) { setTexte(valeur || ''); return; }
    if (t !== (valeur || '').trim()) onEnregistrer(t);
  };

  return (
    <TexteAuto value={texte} placeholder={placeholder} disabled={disabled}
      onChange={(e) => setTexte(e.target.value)}
      onBlur={enregistrer}
      onKeyDown={(e) => {
        if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
        if (e.key === 'Escape') { setTexte(valeur || ''); e.currentTarget.blur(); }
      }}
      className={`${CHAMP} placeholder:text-slate-400 ${className}`} />
  );
}

export function PastillePriorite({ valeur, onChange, disabled }) {
  const imp = importanceDe(valeur || 'normale');
  return (
    <span className={`relative inline-flex items-center gap-1.5 whitespace-nowrap rounded-full pl-2.5 pr-6 py-1 text-xs font-medium ${imp.pastille}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${imp.point}`} />
      {imp.label}
      <ChevronDown className="pointer-events-none absolute right-1.5 h-3.5 w-3.5 opacity-70" />
      <select value={valeur || 'normale'} disabled={disabled} aria-label="Priorité"
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 cursor-pointer opacity-0 disabled:cursor-default">
        {IMPORTANCES.map(i => <option key={i.value} value={i.value}>{i.label}</option>)}
      </select>
    </span>
  );
}

function CaseTermine({ ligne, disabled, onBasculer }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <Checkbox checked={!!ligne.checked} disabled={disabled} aria-label="Terminé" onCheckedChange={onBasculer}
        className={ligne.checked ? 'border-green-600 data-[state=checked]:bg-green-600 data-[state=checked]:text-white' : ''} />
      {ligne.checked && ligne.termine_le && (
        <span className="text-xs font-medium text-green-700" title={`Terminé le ${formatDateHeure(ligne.termine_le)}`}>
          {formatJour(ligne.termine_le)}
        </span>
      )}
    </span>
  );
}

const infoCommentaire = (ligne) => (ligne.commentaire && ligne.commentaire_par
  ? `Commentaire de ${ligne.commentaire_par}${ligne.commentaire_le ? ` · ${formatDateHeure(ligne.commentaire_le)}` : ''}`
  : undefined);

// Réponses saisies avant le passage au commentaire : lecture seule
function AnciennesReponses({ ligne }) {
  const reponses = Array.isArray(ligne.reponses) ? ligne.reponses : [];
  if (!reponses.length) return null;
  const texte = reponses.map(r => `${r.auteur} : ${r.texte}`);
  return <p className="px-2 text-[11px] text-slate-500" title={texte.join('\n')}>{texte.join(' · ')}</p>;
}

// ─── Saisie d'une nouvelle tâche ──────────────────────────────────────────────
export const SAISIE = 'w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-base md:text-sm placeholder:text-slate-400 focus:border-slate-400 focus:outline-none';
const NOUVEAU_VIDE = { importance: 'normale', texte: '', date_prevue: '', commentaire: '', qui: '' };

function useNouvellePoint({ auteur, onAjouter, onFermer }) {
  const [point, setPoint] = useState(NOUVEAU_VIDE);
  const [envoi, setEnvoi] = useState(false);
  const champ = (nom) => ({ value: point[nom], onChange: (e) => setPoint(p => ({ ...p, [nom]: e.target.value })) });

  const ajouter = async () => {
    const texte = point.texte.trim();
    if (!texte || envoi) return;
    setEnvoi(true);
    const commentaire = point.commentaire.trim();
    const ok = await onAjouter({
      texte,
      importance: point.importance,
      date_prevue: point.date_prevue || null,
      qui: point.qui.trim() || null,
      commentaire: commentaire || null,
      ...(commentaire ? { commentaire_par: auteur, commentaire_le: new Date().toISOString() } : {}),
    });
    setEnvoi(false);
    if (ok !== false) { setPoint(NOUVEAU_VIDE); onFermer(); }
  };

  // Entrée = Ajouter (Maj+Entrée : retour à la ligne), Échap = Annuler
  const surTouche = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ajouter(); }
    if (e.key === 'Escape') { e.preventDefault(); onFermer(); }
  };

  const boutons = (
    <div className="flex items-center justify-end gap-1">
      <button type="button" onClick={ajouter} disabled={!point.texte.trim() || envoi}
        className="h-8 rounded-md px-4 text-sm font-medium text-white disabled:opacity-40" style={{ background: '#9FC760' }}>
        Ajouter
      </button>
      <button type="button" onClick={onFermer} title="Annuler" className="p-1 text-slate-400 hover:text-slate-700">
        <X size={16} />
      </button>
    </div>
  );

  const priorite = <PastillePriorite valeur={point.importance} onChange={(importance) => setPoint(p => ({ ...p, importance }))} />;

  return { champ, surTouche, boutons, priorite };
}

function LigneAjout(props) {
  const { champ, surTouche, boutons, priorite } = useNouvellePoint(props);
  return (
    <tr className="border-t border-slate-200 bg-slate-50/70 align-top" onKeyDown={surTouche}>
      <td className="px-1 py-2"><TexteAuto autoFocus placeholder="+ Nouvelle action…" className={SAISIE} {...champ('texte')} /></td>
      <td className="px-1 py-2"><input type="date" aria-label="Date prévisionnelle" className={SAISIE} {...champ('date_prevue')} /></td>
      <td className="px-3 py-2">{priorite}</td>
      <td className="px-1 py-2"><TexteAuto placeholder="Action / commentaire" className={SAISIE} {...champ('commentaire')} /></td>
      <td className="px-1 py-2"><TexteAuto placeholder="Qui ?" className={SAISIE} {...champ('qui')} /></td>
      <td className="px-3 py-2" colSpan={2}>{boutons}</td>
    </tr>
  );
}

function CarteAjout(props) {
  const { champ, surTouche, boutons, priorite } = useNouvellePoint(props);
  return (
    <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3" onKeyDown={surTouche}>
      <TexteAuto autoFocus placeholder="+ Nouvelle action…" className={`${SAISIE} text-base font-semibold`} {...champ('texte')} />
      <div className="flex flex-wrap items-center gap-2">
        <input type="date" aria-label="Date prévisionnelle" className={`${SAISIE} w-auto`} {...champ('date_prevue')} />
        {priorite}
      </div>
      <TexteAuto placeholder="Action / commentaire" className={SAISIE} {...champ('commentaire')} />
      <TexteAuto placeholder="Qui ?" className={SAISIE} {...champ('qui')} />
      {boutons}
    </div>
  );
}

// Téléphone : une tâche sur une ou deux lignes ; un appui ouvre le détail modifiable.
function TacheMobile({ ligne, a, lectureSeule, retard, libelleRetard }) {
  const [ouvert, setOuvert] = useState(false);
  const basculer = () => {
    // Quitte le champ en cours de saisie avant de refermer, pour qu'il soit enregistré
    document.activeElement?.blur?.();
    setOuvert(o => !o);
  };
  const date = formatDatePrevue(ligne.date_prevue);
  const infos = [!retard && date, ligne.qui].filter(Boolean).join(' · ');

  return (
    <div className={`rounded-lg border ${ligne.checked
      ? 'border-green-200 bg-green-50'
      : retard ? 'border-red-200 border-l-4 border-l-red-500 bg-red-50' : 'border-slate-200 bg-white'}`}>
      <div className="flex items-start">
        {/* Zone de coche élargie, pour le doigt */}
        <label className="flex shrink-0 cursor-pointer p-3">
          <Checkbox checked={!!ligne.checked} disabled={lectureSeule} aria-label="Terminé" onCheckedChange={a.termine}
            className={`h-5 w-5 ${ligne.checked ? 'border-green-600 data-[state=checked]:bg-green-600 data-[state=checked]:text-white' : ''}`} />
        </label>
        {/* Ouverte : le titre se modifie sur place, la flèche referme */}
        {ouvert ? (
          <>
            <div className="min-w-0 flex-1 py-1.5">
              <ChampTexte valeur={ligne.texte} disabled={lectureSeule} obligatoire onEnregistrer={a.texte}
                className={`!px-0 font-medium ${ligne.checked ? 'text-green-900' : 'text-slate-900'}`} />
            </div>
            <button type="button" onClick={basculer} aria-expanded aria-label="Refermer l'action" className="shrink-0 p-3 text-slate-400">
              <ChevronDown size={18} className="rotate-180" />
            </button>
          </>
        ) : (
        <button type="button" onClick={basculer} aria-expanded={false} className="flex min-w-0 flex-1 items-start gap-2 py-2.5 pr-3 text-left">
          <span className="min-w-0 flex-1">
            <span className={`break-words text-[15px] font-medium leading-snug line-clamp-2 ${ligne.checked ? 'text-green-900' : 'text-slate-900'}`}>
              {ligne.texte}
            </span>
            {(retard || infos || ligne.commentaire || ligne.importance === 'haute') && (
              <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-600">
                {ligne.importance === 'haute' && !ligne.checked && (
                  <span className="inline-flex items-center gap-1 font-medium text-red-700"><span className="h-1.5 w-1.5 rounded-full bg-red-500" />Haute</span>
                )}
                {retard && <span className="font-semibold text-red-700">{libelleRetard}</span>}
                {infos && <span className="min-w-0 break-words">{infos}</span>}
                {ligne.commentaire && <MessageSquare size={12} className="shrink-0 text-slate-400" aria-label="Avec commentaire" />}
              </span>
            )}
          </span>
          <ChevronDown size={18} className="mt-0.5 shrink-0 text-slate-400" />
        </button>
        )}
      </div>

      {ouvert && (
        <div className="space-y-2 border-t border-slate-200/70 p-3">
          <AnciennesReponses ligne={ligne} />
          <div title={infoCommentaire(ligne)}>
            <ChampTexte valeur={ligne.commentaire} disabled={lectureSeule} placeholder="Commentaire…"
              className="!border-slate-200 bg-white text-slate-800" onEnregistrer={a.commentaire} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input type="date" value={ligne.date_prevue || ''} disabled={lectureSeule} aria-label="Date prévisionnelle" onChange={a.date}
              className={`rounded-md border bg-white px-2 py-1 text-base ${retard ? 'border-red-300 font-semibold text-red-700' : 'border-slate-200 text-slate-700'}`} />
            <PastillePriorite valeur={ligne.importance} disabled={lectureSeule} onChange={a.priorite} />
            {retard && <span className="text-xs font-semibold text-red-700">{libelleRetard}</span>}
          </div>
          <ChampTexte valeur={ligne.qui} disabled={lectureSeule} placeholder="Qui ?"
            className="!border-slate-200 bg-white text-slate-800" onEnregistrer={a.qui} />
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-green-700">{ligne.checked && ligne.termine_le ? `Terminé le ${formatJour(ligne.termine_le)}` : ''}</span>
            {!lectureSeule && (
              <button type="button" onClick={a.supprimer} className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 font-medium text-red-600">
                <Trash2 size={14} /> Supprimer
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * - lignes : tâches de la note
 * - onModifier(transformer) : transformer(lignes) → nouvelles lignes (relu en base avant écriture)
 * - onAjouter(point) : ajoute une tâche ; absent = pas d'ajout
 * - ajoutOuvert / setAjoutOuvert : facultatifs, si le bouton d'ajout du haut est placé ailleurs (en-tête de la note)
 * - auteur : nom de l'utilisateur connecté (auteur des commentaires)
 * - filtreJour : n'affiche que les tâches prévues aujourd'hui, en retard ou sans date
 * - masquerCoches : les tâches terminées sont masquées (après un court instant quand on vient de cocher)
 * - onToutTermine() : appelé quand on vient de cocher la dernière tâche non terminée
 */
const DELAI_MASQUAGE_MS = 1200;

export function TableauPointsBE({
  lignes, lectureSeule, auteur, onModifier, onErreur, onAjouter,
  filtreJour = false, masquerCoches = false, onToutTermine,
  ajoutOuvert: ajoutExterne, setAjoutOuvert: setAjoutExterne,
}) {
  const mobile = useEstMobile();
  // Tâches cochées à l'instant : encore visibles un court moment pour voir la coche se faire
  const [justeCochees, setJusteCochees] = useState(() => new Set());
  const cle = (ligne, index) => ligne.id || `i${index}`;

  // On garde la position d'origine de chaque tâche : elle sert à la retrouver pour l'enregistrer
  const visibles = lignes
    .map((ligne, index) => ({ ligne, index }))
    .filter(({ ligne, index }) => !masquerCoches || !ligne.checked || justeCochees.has(cle(ligne, index)))
    .filter(({ ligne }) => !filtreJour || estPourAujourdhui(ligne));
  // Saisie ouverte en haut ou en bas de la liste, selon le bouton utilisé (null = fermée)
  const [ajoutInterne, setAjoutInterne] = useState(null);
  const boutonHautAilleurs = !!setAjoutExterne;
  const ajoutOuvert = boutonHautAilleurs ? ajoutExterne : ajoutInterne;
  const setAjoutOuvert = setAjoutExterne || setAjoutInterne;
  const peutAjouter = !lectureSeule && !!onAjouter;

  const maj = (ligne, index, patch) =>
    onModifier(pourLaTache(ligne, index, (pts, i) => {
      pts[i] = { ...pts[i], ...patch };
      return pts;
    })).catch((e) => onErreur("Impossible d'enregistrer la modification.", e));

  const supprimer = (ligne, index) => {
    if (!window.confirm(`Supprimer la tâche « ${ligne.texte} » ?`)) return;
    onModifier(pourLaTache(ligne, index, (pts, i) => pts.filter((_, k) => k !== i)))
      .catch((e) => onErreur('Impossible de supprimer la tâche.', e));
  };

  // Actions communes aux deux affichages
  const actions = (ligne, index) => ({
    texte: (texte) => maj(ligne, index, { texte }),
    date: (e) => maj(ligne, index, { date_prevue: e.target.value || null }),
    priorite: (importance) => maj(ligne, index, { importance }),
    commentaire: (commentaire) => maj(ligne, index, {
      commentaire: commentaire || null,
      commentaire_par: commentaire ? auteur : null,
      commentaire_le: commentaire ? new Date().toISOString() : null,
    }),
    qui: (qui) => maj(ligne, index, { qui }),
    termine: async () => {
      const coche = !ligne.checked;
      // Dernière tâche non terminée de la note ?
      const derniere = coche && lignes.every((l, i) => i === index || l.checked);
      if (coche) {
        const k = cle(ligne, index);
        setJusteCochees(s => new Set(s).add(k));
        setTimeout(() => setJusteCochees(s => { const n = new Set(s); n.delete(k); return n; }), DELAI_MASQUAGE_MS);
      }
      const res = await maj(ligne, index, { checked: coche, termine_le: coche ? new Date().toISOString() : null });
      if (derniere && res?.success) onToutTermine?.();
    },
    supprimer: () => supprimer(ligne, index),
  });

  const fermerAjout = () => setAjoutOuvert(null);
  const boutonAjout = (position) => peutAjouter && !ajoutOuvert && !(position === 'haut' && boutonHautAilleurs) && (
    <button type="button" onClick={() => setAjoutOuvert(position)}
      className={`${position === 'haut' ? 'mb-2' : 'mt-2'} inline-flex h-10 w-full items-center justify-center gap-1 rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 md:h-8 md:w-auto`}>
      <Plus size={15} /> Ajouter une action
    </button>
  );
  // Liste longue : le bouton est répété en bas pour ne pas avoir à remonter
  const boutonBas = visibles.length > 3 && boutonAjout('bas');

  if (visibles.length === 0 && !ajoutOuvert) {
    if (lignes.length > 0) {
      const message = filtreJour && lignes.some(l => !l.checked)
        ? "Aucune tâche pour aujourd'hui."
        : 'Toutes les tâches sont terminées.';
      return (
        <>
          {boutonAjout('haut')}
          <p className="rounded-md bg-white/70 px-3 py-2 text-sm italic text-slate-500">{message}</p>
        </>
      );
    }
    return boutonAjout('haut') || <p className="rounded-md bg-white/70 px-3 py-2 text-sm italic text-slate-500">Aucune tâche.</p>;
  }

  // Couleur de la ligne : vert si terminée, rouge si en retard
  const couleurLigne = (ligne, retard) => {
    if (ligne.checked) return 'bg-green-50 border-green-100';
    if (retard) return 'bg-red-50 border-red-100';
    return 'border-slate-100';
  };
  const libelleRetard = (ligne) => {
    const n = joursDeRetard(ligne);
    return n > 0 ? `Retard ${n} j` : null;
  };

  // ─── Téléphone : liste compacte ─────────────────────────────────────
  if (mobile) {
    const carteAjout = peutAjouter && <CarteAjout auteur={auteur} onAjouter={onAjouter} onFermer={fermerAjout} />;
    return (
      <div className="space-y-2">
        {boutonAjout('haut')}
        {ajoutOuvert === 'haut' && carteAjout}
        {visibles.map(({ ligne, index }) => (
          <TacheMobile key={ligne.id || index} ligne={ligne} a={actions(ligne, index)} lectureSeule={lectureSeule}
            retard={estEnRetard(ligne)} libelleRetard={libelleRetard(ligne)} />
        ))}
        {ajoutOuvert === 'bas' && carteAjout}
        {boutonBas}
      </div>
    );
  }

  // ─── Ordinateur / tablette : tableau ─────────────────────────────────────
  const ligneAjout = peutAjouter && <LigneAjout auteur={auteur} onAjouter={onAjouter} onFermer={fermerAjout} />;
  return (
    <>
      {boutonAjout('haut')}
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full min-w-[760px] table-fixed text-sm">
          <colgroup>
            <col />
            <col className="w-36" />
            <col className="w-32" />
            <col />
            <col className="w-32" />
            <col className="w-32" />
            <col className="w-8" />
          </colgroup>
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-medium text-slate-500">
              <th className="px-3 py-2 font-medium">Désignation</th>
              <th className="px-3 py-2 font-medium">Date prévisionnelle</th>
              <th className="px-3 py-2 font-medium">Priorité</th>
              <th className="px-3 py-2 font-medium">Action / commentaire</th>
              <th className="px-3 py-2 font-medium">Qui</th>
              <th className="px-3 py-2 font-medium text-center">Terminé</th>
              <th />
            </tr>
          </thead>
          {ajoutOuvert === 'haut' && <tbody className="border-b border-slate-200">{ligneAjout}</tbody>}
          <tbody>
            {visibles.map(({ ligne, index }) => {
              const a = actions(ligne, index);
              const retard = estEnRetard(ligne);
              return (
                <tr key={ligne.id || index} className={`border-b last:border-0 align-top ${couleurLigne(ligne, retard)}`}>
                  {/* Barre rouge à gauche pour les tâches en retard */}
                  <td className={`px-1 py-1.5 ${retard && !ligne.checked ? 'shadow-[inset_4px_0_0_#ef4444]' : ''}`}>
                    <ChampTexte valeur={ligne.texte} disabled={lectureSeule} obligatoire onEnregistrer={a.texte}
                      className={`font-semibold ${ligne.checked ? 'text-green-900' : 'text-slate-900'}`} />
                    <AnciennesReponses ligne={ligne} />
                  </td>
                  <td className="px-1 py-1.5">
                    <input type="date" value={ligne.date_prevue || ''} disabled={lectureSeule} aria-label="Date prévisionnelle"
                      onChange={a.date}
                      className={`${CHAMP} ${retard ? 'font-semibold text-red-700' : 'text-slate-700'}`}
                      title={retard ? 'Date prévisionnelle dépassée' : undefined} />
                    {retard && <p className="px-2 text-[11px] font-semibold text-red-700">{libelleRetard(ligne)}</p>}
                  </td>
                  <td className="px-3 py-1.5">
                    <PastillePriorite valeur={ligne.importance} disabled={lectureSeule} onChange={a.priorite} />
                  </td>
                  <td className="px-1 py-1.5" title={infoCommentaire(ligne)}>
                    <ChampTexte valeur={ligne.commentaire} disabled={lectureSeule} placeholder="Ajouter…"
                      className="text-slate-800" onEnregistrer={a.commentaire} />
                  </td>
                  <td className="px-1 py-1.5">
                    {/* Personne en charge, texte libre (jamais rempli automatiquement) */}
                    <ChampTexte valeur={ligne.qui} disabled={lectureSeule} placeholder="Qui ?"
                      className="text-slate-800" onEnregistrer={a.qui} />
                  </td>
                  <td className="px-3 py-2 text-center">
                    <CaseTermine ligne={ligne} disabled={lectureSeule} onBasculer={a.termine} />
                  </td>
                  <td className="pr-2 py-1.5 text-right">
                    {!lectureSeule && (
                      <button type="button" title="Supprimer la tâche" onClick={a.supprimer} className="p-1 text-slate-300 hover:text-red-600">
                        <X size={15} />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
          {ajoutOuvert === 'bas' && <tfoot>{ligneAjout}</tfoot>}
        </table>
      </div>
      {boutonBas}
    </>
  );
}
