import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useToast } from '@/components/ui/use-toast';
import { useCommentaires, nouvelId } from '@/context/CommentairesContext.jsx';
import { Plus, Trash2, MessageSquare, Ruler, Check, CalendarDays, CheckCircle2, ClipboardCheck, FileText } from 'lucide-react';
import { SaisieRapide, parseTaches, formatDateHeure } from '@/components/taches/TachesInline.jsx';
import { TableauPointsBE, TexteAuto, PastillePriorite, SAISIE, useEstMobile } from '@/components/taches/PointsBE.jsx';
import { estPourAujourdhui } from '@/lib/bureauEtudes';

// Couleurs communes : bleu clair en cours, vert clair quand tout est coché
const COULEURS = {
  enCours: {
    carte: 'bg-gradient-to-r from-blue-50 to-blue-100 border-blue-300',
    titre: 'text-blue-900',
    texte: 'text-blue-800',
  },
  termine: {
    carte: 'bg-gradient-to-r from-green-50 to-green-100 border-green-300',
    titre: 'text-green-900',
    texte: 'text-green-800',
  },
};

// Libellés par catégorie de commentaire
export const CATEGORIES_COMMENTAIRE = {
  journal: {
    titre: 'Chantier',
    description: 'Suivez les discussions et notes importantes relatives à ce chantier.',
    vide: 'Aucun commentaire pour ce chantier pour le moment.',
    icon: MessageSquare,
  },
  bureau_etudes: {
    titre: "Bureau d'Études",
    description: "Notes et échanges avec le bureau d'études pour ce chantier.",
    vide: "Aucune note du bureau d'études pour ce chantier pour le moment.",
    icon: Ruler,
  },
};

export const parseLignes = (commentaire) => parseTaches(commentaire.texte);

// Filtre « Aujourd'hui » : la note a au moins une tâche prévue aujourd'hui, en retard ou sans date
export const noteAPourAujourdhui = (commentaire) => parseLignes(commentaire).some(estPourAujourdhui);

// Note terminée : elle a des tâches et elles sont toutes cochées.
// Les anciennes notes archivées sont rangées avec les terminées.
export const toutCoche = (commentaire) => {
  const lignes = parseLignes(commentaire);
  return lignes.length > 0 && lignes.every(l => l.checked);
};
export const noteTerminee = (commentaire) => !!commentaire.archive || toutCoche(commentaire);

// Bouton bascule d'un filtre (vert quand actif)
export function BoutonFiltre({ actif, onClick, icon: Icon, children, title }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={actif} title={title}
      className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-sm font-medium transition ${actif
        ? 'border-[#9FC760] bg-[#9FC760] text-white'
        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}>
      {Icon && <Icon size={15} />} {children}
    </button>
  );
}

export function BoutonAujourdhui({ actif, onClick }) {
  return (
    <BoutonFiltre actif={actif} onClick={onClick} icon={CalendarDays} title="Tâches prévues aujourd'hui, en retard et sans date">
      Aujourd'hui
    </BoutonFiltre>
  );
}

// Filtres communs : Aujourd'hui · Notes terminées
export function FiltresNotes({ filtres, setFiltres, nbTerminees }) {
  const basculer = (cle) => () => setFiltres(f => ({ ...f, [cle]: !f[cle] }));
  return (
    <div className="flex flex-wrap items-center gap-2">
      <BoutonAujourdhui actif={filtres.jour} onClick={basculer('jour')} />
      <BoutonFiltre actif={filtres.terminees} onClick={basculer('terminees')} icon={CheckCircle2}
        title="Afficher les notes terminées et les tâches cochées">
        Notes terminées ({nbTerminees})
      </BoutonFiltre>
    </div>
  );
}

export const FILTRES_PAR_DEFAUT = { jour: false, terminees: false };

// Notes à afficher selon les filtres : les notes terminées sont masquées sauf filtre « Notes terminées »
export const filtrerNotes = (notes, filtres) => notes
  .filter(n => filtres.terminees || !noteTerminee(n))
  .filter(n => !filtres.jour || noteAPourAujourdhui(n));

// Une note (journal ou BE) : titre + tâches. Utilisée par le Planning et l'onglet BE.
// - masquerCoches : les tâches cochées sont masquées (filtre « Notes terminées » inactif)
export function CommentaireCarte({ commentaire, filtreJour = false, masquerCoches = false }) {
  const { toast } = useToast();
  const {
    updateCommentaire, deleteCommentaire, modifierLignes, setArchive, auteur,
  } = useCommentaires();

  const [titreEdite, setTitreEdite] = useState(null);
  const mobile = useEstMobile();
  // Saisie d'une action : ouverte par le bouton de l'en-tête ('haut') ou celui sous la liste ('bas')
  const [ajoutOuvert, setAjoutOuvert] = useState(null);

  const lignes = parseLignes(commentaire);
  const nbCoches = lignes.filter(l => l.checked).length;
  const nbTotal = lignes.length;
  const s = noteTerminee(commentaire) ? COULEURS.termine : COULEURS.enCours;

  const erreur = (message, error) => {
    console.error(message, error);
    toast({ title: 'Erreur', description: message, variant: 'destructive' });
  };

  // Ancienne note archivée : toute modification la sort de l'archive (elle redevient une note normale)
  const modifier = async (transformer) => {
    const res = await modifierLignes(commentaire.id, transformer);
    if (commentaire.archive) await setArchive(commentaire.id, false).catch(e => console.error(e));
    return res;
  };

  // Point complet { texte, importance, date_prevue, commentaire, qui } saisi dans le tableau
  const ajouterLigne = async (point) => {
    try {
      await modifier((l) => [...l, {
        id: nouvelId(), checked: false, importance: 'normale', ...point,
      }]);
      return true;
    } catch (error) {
      erreur("Impossible d'ajouter la tâche.", error);
      return false;
    }
  };

  const validerTitre = async () => {
    const titre = (titreEdite ?? '').trim();
    setTitreEdite(null);
    if (!titre || titre === commentaire.titre) return;
    try {
      await updateCommentaire(commentaire.id, { titre });
    } catch (error) {
      erreur("Impossible d'enregistrer le titre.", error);
    }
  };

  const supprimer = async () => {
    if (!window.confirm('Êtes-vous sûr de vouloir supprimer ce commentaire ?')) return;
    try {
      await deleteCommentaire(commentaire.id);
    } catch (error) {
      erreur('Impossible de supprimer le commentaire.', error);
    }
  };

  return (
    <li className={`${mobile ? 'p-3' : 'p-4'} border-2 rounded-lg shadow-sm ${s.carte}`}>
      {/* En-tête : titre + compteur + actions */}
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="flex-1 min-w-0">
          {titreEdite !== null ? (
            <div className="flex items-center gap-1">
              <SaisieRapide value={titreEdite} onChange={setTitreEdite} onSubmit={validerTitre}
                onCancel={() => setTitreEdite(null)} autoFocus className="flex-1 text-base md:text-sm" />
              <Button size="icon" className="h-8 w-8 shrink-0" onClick={validerTitre} title="Valider">
                <Check size={16} />
              </Button>
            </div>
          ) : (
            <h4
              className={`font-semibold text-base break-words cursor-text ${s.titre}`}
              onClick={() => setTitreEdite(commentaire.titre || '')}
              title="Cliquer pour modifier le titre"
            >
              {commentaire.compte_rendu_id && (
                <span className="inline-flex items-center gap-1 mr-2 align-middle text-[11px] font-medium px-1.5 py-0.5 rounded bg-white/70 text-slate-600 border" title="Actions issues d'un compte rendu (onglet Compte rendu)">
                  <FileText size={12} />Compte rendu
                </span>
              )}
              {commentaire.audit_id && (
                <span className="inline-flex items-center gap-1 mr-2 align-middle text-[11px] font-medium px-1.5 py-0.5 rounded bg-white/70 text-slate-600 border" title="Actions issues d'un audit de chantier (onglet Audit)">
                  <ClipboardCheck size={12} />Audit
                </span>
              )}
              {commentaire.titre}
            </h4>
          )}
        </div>
        {titreEdite === null && <div className="flex items-center gap-1 shrink-0">
          {!mobile && nbTotal > 0 && (
            <span className="text-xs px-2 py-1 rounded text-slate-600 bg-white/50">
              {nbCoches}/{nbTotal} cochés
            </span>
          )}
          <Button variant="outline" size="sm" aria-label="Ajouter une action" title="Ajouter une action" disabled={!!ajoutOuvert}
            onClick={() => setAjoutOuvert('haut')} className="h-8 px-2 bg-white text-slate-700">
            <Plus size={15} className="mr-1" />{mobile ? 'Action' : 'Ajouter une action'}
          </Button>
          <Button variant="ghost" size="icon" title="Supprimer" onClick={supprimer}
            className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-100">
            <Trash2 size={15} />
          </Button>
        </div>}
      </div>

      {/* Tableau priorité / désignation / date / commentaire / qui / terminé (journal et BE) */}
      <TableauPointsBE
        lignes={lignes}
        auteur={auteur}
        onModifier={modifier}
        onErreur={erreur}
        onAjouter={(point) => ajouterLigne(point)}
        filtreJour={filtreJour}
        masquerCoches={masquerCoches}
        ajoutOuvert={ajoutOuvert}
        setAjoutOuvert={setAjoutOuvert}
      />

      <p className="text-xs mt-3 italic text-slate-600">
        Par {commentaire.auteur} - {formatDateHeure(commentaire.date)}
      </p>
    </li>
  );
}

// Nouvelle action : titre, commentaire, date, priorité, qui. Rien n'est enregistré avant « Enregistrer ».
const ACTION_VIDE = { titre: '', commentaire: '', date_prevue: '', importance: 'normale', qui: '' };

function NouvelleAction({ onCreer, onFermer }) {
  const [action, setAction] = useState(ACTION_VIDE);
  const [envoi, setEnvoi] = useState(false);
  const champ = (nom) => ({ value: action[nom], onChange: (e) => setAction(a => ({ ...a, [nom]: e.target.value })) });

  const enregistrer = async () => {
    if (!action.titre.trim() || envoi) return;
    setEnvoi(true);
    const ok = await onCreer(action);
    setEnvoi(false);
    if (ok) onFermer();
  };

  return (
    <div className="mt-3 space-y-2 rounded-lg border-2 border-[#9FC760] bg-white p-3"
      onKeyDown={(e) => { if (e.key === 'Escape') onFermer(); }}>
      <input autoFocus aria-label="Titre" placeholder="Titre de l'action" className={`${SAISIE} font-semibold`} {...champ('titre')}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); enregistrer(); } }} />
      <TexteAuto aria-label="Commentaire" placeholder="Commentaire" className={`${SAISIE} min-h-[72px]`} {...champ('commentaire')} />
      <div className="flex flex-wrap items-center gap-2">
        <input type="date" aria-label="Date prévisionnelle" className={`${SAISIE} !w-auto`} {...champ('date_prevue')} />
        <PastillePriorite valeur={action.importance} onChange={(importance) => setAction(a => ({ ...a, importance }))} />
        <input aria-label="Qui" placeholder="Qui ?" className={`${SAISIE} min-w-[8rem] flex-1 !w-auto`} {...champ('qui')} />
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onFermer}>Annuler</Button>
        <Button onClick={enregistrer} disabled={!action.titre.trim() || envoi}>Enregistrer</Button>
      </div>
    </div>
  );
}

// Bloc de notes (journal, bureau d'études) d'un chantier, avec ses filtres.
// `commentaires` : toutes les notes de la catégorie.
export function CommentairesBloc({ categorie, chantierId, commentaires, className = '' }) {
  const theme = CATEGORIES_COMMENTAIRE[categorie];
  const Icon = theme.icon;
  const { toast } = useToast();
  const { addCommentaire, auteur } = useCommentaires();

  const [saisieOuverte, setSaisieOuverte] = useState(false);
  // Notes créées depuis l'ouverture de l'écran : gardées en haut de la liste
  const [creees, setCreees] = useState([]);
  const [filtres, setFiltres] = useState(FILTRES_PAR_DEFAUT);

  const rang = (note) => { const i = creees.indexOf(note.id); return i === -1 ? creees.length : i; };
  const notesAffichees = filtrerNotes(commentaires, filtres).sort((a, b) => rang(a) - rang(b));
  const nbTerminees = commentaires.filter(noteTerminee).length;

  // Une action = une note avec sa première ligne (même titre) ; d'autres lignes peuvent s'y ajouter ensuite
  const creer = async (action) => {
    const titre = action.titre.trim();
    const texteCommentaire = action.commentaire.trim();
    const ligne = {
      id: nouvelId(),
      checked: false,
      texte: titre,
      importance: action.importance,
      date_prevue: action.date_prevue || null,
      qui: action.qui.trim() || null,
      commentaire: texteCommentaire || null,
      ...(texteCommentaire ? { commentaire_par: auteur, commentaire_le: new Date().toISOString() } : {}),
    };
    try {
      const { data } = await addCommentaire(chantierId, titre, JSON.stringify([ligne]), categorie);
      setCreees(ids => [data.id, ...ids]);
      // Date future : le filtre « Aujourd'hui » cacherait l'action qu'on vient de créer
      if (!estPourAujourdhui(ligne)) setFiltres(f => ({ ...f, jour: false }));
      return true;
    } catch (error) {
      console.error('Erreur création action:', error);
      toast({ title: 'Erreur', description: "Impossible d'ajouter l'action.", variant: 'destructive' });
      return false;
    }
  };

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="text-xl flex items-center">
          <Icon className="mr-2 h-5 w-5 text-primary" />
          {theme.titre}
        </CardTitle>
        <CardDescription>{theme.description}</CardDescription>

        {commentaires.length > 0 && (
          <div className="pt-2">
            <FiltresNotes filtres={filtres} setFiltres={setFiltres} nbTerminees={nbTerminees} />
          </div>
        )}

        {saisieOuverte ? (
          <NouvelleAction onCreer={creer} onFermer={() => setSaisieOuverte(false)} />
        ) : (
          <div className="pt-3">
            <Button onClick={() => setSaisieOuverte(true)} className="h-11 w-full md:h-9 md:w-auto">
              <Plus className="mr-1 h-4 w-4" /> Ajouter une action
            </Button>
          </div>
        )}
      </CardHeader>
      <CardContent>
        {notesAffichees.length > 0 ? (
          <ul className="space-y-3">
            {notesAffichees.map(commentaire => (
              <CommentaireCarte key={commentaire.id} commentaire={commentaire}
                filtreJour={filtres.jour} masquerCoches={!filtres.terminees} />
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground text-center py-4">
            {commentaires.length === 0
              ? theme.vide
              : filtres.jour
                ? "Aucune tâche pour aujourd'hui, en retard ou sans date."
                : 'Aucune note en cours. Activez « Notes terminées » pour voir les autres.'}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
