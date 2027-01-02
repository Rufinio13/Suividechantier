import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useArtisanPreview } from '@/context/ArtisanPreviewContext';
import { useIndicateursArtisan } from '@/hooks/useIndicateursArtisan';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Building2, MapPin, X, Clock, Search, CheckCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { COULEURS_STATUT_CHANTIER } from '@/components/ChantiersTable';

// Filtres accessibles depuis les tuiles de l'accueil (?filtre=...)
const FILTRES = {
  taches: {
    label: 'Chantiers avec des tâches à faire',
    garder: (i) => i.tachesAFaireCount > 0,
    onglet: 'taches',
  },
  retard: {
    label: 'Chantiers avec des tâches en retard',
    garder: (i) => i.tachesEnRetardCount > 0,
    onglet: 'taches',
  },
  documents: {
    label: 'Chantiers avec des documents non vus',
    garder: (i) => i.nouveauxCount > 0,
    onglet: 'documents',
  },
  marches: {
    label: 'Chantiers avec un marché de travaux à signer',
    garder: (i) => i.marchesASignerCount > 0,
    onglet: 'documents',
  },
  nc: {
    label: 'Chantiers avec des non-conformités',
    garder: (i) => i.ncCount > 0,
    onglet: 'nc',
  },
};

const INDICATEURS_VIDES = {
  nouveauxCount: 0, marchesASignerCount: 0, autresASignerCount: 0, ncCount: 0,
  tachesCount: 0, tachesAFaireCount: 0, tachesEnRetardCount: 0,
};

const estReceptionne = (c) => c.statut === 'Réceptionné';

// Recherche sans tenir compte des majuscules ni des accents
const normaliser = (texte) =>
  (texte || '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

export function MesChantiersArtisan() {
  const preview = useArtisanPreview();
  const basePath = preview?.basePath || '/artisan';
  const { monSousTraitantId, mesChantiers, parChantier, loading } = useIndicateursArtisan();
  const [searchParams, setSearchParams] = useSearchParams();

  const filtre = FILTRES[searchParams.get('filtre')] || null;

  const [recherche, setRecherche] = useState('');
  const [ongletChoisi, setOngletChoisi] = useState(null);
  const rechercheNormalisee = normaliser(recherche);

  const chantiersAffiches = useMemo(() => mesChantiers.filter(c =>
    (!filtre || filtre.garder(parChantier[c.id] || INDICATEURS_VIDES)) &&
    normaliser(c.nomchantier).includes(rechercheNormalisee)
  ), [mesChantiers, parChantier, filtre, rechercheNormalisee]);

  const enCours = chantiersAffiches.filter(c => !estReceptionne(c));
  const receptionnes = chantiersAffiches.filter(estReceptionne);

  // Tant que l'artisan n'a pas cliqué sur un bouton : « En cours », ou « Réceptionnés » si c'est le seul à avoir des résultats
  const onglet = ongletChoisi || (enCours.length === 0 && receptionnes.length > 0 ? 'receptionnes' : 'encours');
  const chantiersOnglet = onglet === 'receptionnes' ? receptionnes : enCours;

  const boutons = [
    { cle: 'encours', label: 'En cours', nombre: enCours.length, icone: Building2, actif: 'border-orange-500 bg-orange-500 text-white' },
    { cle: 'receptionnes', label: 'Réceptionnés', nombre: receptionnes.length, icone: CheckCircle, actif: 'border-green-600 bg-green-600 text-white' },
  ];

  const messageVide = () => {
    const libelle = onglet === 'receptionnes' ? 'réceptionné' : 'en cours';
    if (rechercheNormalisee) return `Aucun chantier ${libelle} ne correspond à votre recherche`;
    if (filtre && chantiersAffiches.length === 0) return 'Aucun chantier concerné : tout est à jour 👍';
    if (filtre) return `Aucun chantier ${libelle} concerné`;
    return `Aucun chantier ${libelle} pour le moment`;
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500"></div>
      </div>
    );
  }

  if (!monSousTraitantId) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <Building2 className="h-16 w-16 text-muted-foreground mb-4" />
        <h2 className="text-2xl font-bold mb-2">Compte artisan non lié</h2>
        <p className="text-muted-foreground">
          Votre compte n'est pas encore lié à un sous-traitant. Contactez votre constructeur.
        </p>
      </div>
    );
  }

  const renderCarte = (chantier, index) => {
    const ind = parChantier[chantier.id] || INDICATEURS_VIDES;
    const aSignerCount = ind.marchesASignerCount + ind.autresASignerCount;
    const hasAlerts = ind.ncCount > 0 || aSignerCount > 0 || ind.nouveauxCount > 0;
    const lien = `${basePath}/chantiers/${chantier.id}${filtre ? `?onglet=${filtre.onglet}` : ''}`;

    return (
      <motion.div
        key={chantier.id}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: index * 0.05 }}
      >
        <Link to={lien}>
          <Card className={`h-full hover:shadow-lg transition-shadow cursor-pointer border-l-4 ${
            ind.ncCount > 0 || ind.tachesEnRetardCount > 0 ? 'border-l-red-500' : 'border-l-orange-500'
          }`}>
            <CardHeader>
              <CardTitle className="flex items-start justify-between">
                <span className="line-clamp-2">{chantier.nomchantier}</span>
                {estReceptionne(chantier) ? (
                  <span className={`ml-2 shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${COULEURS_STATUT_CHANTIER['Réceptionné']}`}>
                    Réceptionné
                  </span>
                ) : (
                  <Building2 className="h-5 w-5 text-orange-500 flex-shrink-0 ml-2" />
                )}
              </CardTitle>
              <CardDescription className="space-y-1">
                <span className="flex items-center gap-2 text-sm">
                  <MapPin className="h-4 w-4" />
                  <span className="line-clamp-1">
                    {chantier.ville || 'Ville non renseignée'}
                  </span>
                </span>
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="space-y-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Client</span>
                    <span className="font-medium">
                      {chantier.client_prenom} {chantier.client_nom}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">Mes tâches</span>
                    <span className="flex items-center gap-2">
                      <span className="font-semibold text-orange-600">{ind.tachesCount}</span>
                      {ind.tachesEnRetardCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2 py-0.5 text-xs font-semibold text-white">
                          <Clock className="h-3 w-3" />
                          {ind.tachesEnRetardCount} en retard
                        </span>
                      )}
                    </span>
                  </div>
                </div>

                {hasAlerts && (
                  <div className="pt-3 border-t space-y-2">
                    {ind.ncCount > 0 && (
                      <div className="flex items-center gap-2">
                        <Badge variant="destructive" className="h-6 min-w-6 rounded-full px-1.5 flex items-center justify-center">
                          {ind.ncCount}
                        </Badge>
                        <span className="text-xs font-medium text-red-700">Non-conformités</span>
                      </div>
                    )}

                    {ind.marchesASignerCount > 0 && (
                      <div className="flex items-center gap-2">
                        <Badge className="h-6 min-w-6 rounded-full px-1.5 flex items-center justify-center bg-orange-500 hover:bg-orange-600">
                          {ind.marchesASignerCount}
                        </Badge>
                        <span className="text-xs font-medium text-orange-700">Marché de travaux à signer</span>
                      </div>
                    )}

                    {ind.autresASignerCount > 0 && (
                      <div className="flex items-center gap-2">
                        <Badge className="h-6 min-w-6 rounded-full px-1.5 flex items-center justify-center bg-orange-500 hover:bg-orange-600">
                          {ind.autresASignerCount}
                        </Badge>
                        <span className="text-xs font-medium text-orange-700">Documents à signer</span>
                      </div>
                    )}

                    {ind.nouveauxCount > 0 && (
                      <div className="flex items-center gap-2">
                        <Badge className="h-6 min-w-6 rounded-full px-1.5 flex items-center justify-center bg-blue-500 hover:bg-blue-600">
                          {ind.nouveauxCount}
                        </Badge>
                        <span className="text-xs font-medium text-blue-700">Nouveaux documents</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </Link>
      </motion.div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Mes Chantiers</h1>
        <p className="text-muted-foreground mt-2">
          Liste des chantiers où vous avez des tâches assignées
        </p>
      </div>

      {/* En cours / Réceptionnés */}
      <div className="grid grid-cols-2 gap-3 max-w-md">
        {boutons.map(({ cle, label, nombre, icone: Icone, actif }) => (
          <button
            key={cle}
            type="button"
            onClick={() => setOngletChoisi(cle)}
            aria-pressed={onglet === cle}
            className={`flex flex-wrap items-center justify-center gap-x-2 rounded-lg border-2 px-3 py-3 font-semibold transition-colors ${
              onglet === cle ? actif : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
            }`}
          >
            <Icone className="h-5 w-5 shrink-0" />
            {label}
            <span>({nombre})</span>
          </button>
        ))}
      </div>

      {/* Recherche par nom de chantier */}
      {mesChantiers.length > 0 && (
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Rechercher un chantier par son nom..."
            aria-label="Rechercher un chantier par son nom"
            className="bg-white pl-9 pr-9"
          />
          {recherche && (
            <button
              type="button"
              onClick={() => setRecherche('')}
              aria-label="Effacer la recherche"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      {/* Bandeau du filtre actif */}
      {filtre && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-orange-200 bg-orange-50 px-4 py-3">
          <p className="text-sm font-medium text-orange-900">
            {filtre.label} ({chantiersAffiches.length})
          </p>
          <Button
            variant="outline"
            size="sm"
            className="shrink-0 bg-white"
            onClick={() => setSearchParams({})}
          >
            <X className="mr-1 h-4 w-4" />
            Tout voir
          </Button>
        </div>
      )}

      {/* Liste des chantiers */}
      {chantiersOnglet.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Building2 className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <p className="text-muted-foreground">
              {messageVide()}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {chantiersOnglet.map(renderCarte)}
        </div>
      )}
    </div>
  );
}
