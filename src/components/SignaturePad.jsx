import React, { useState } from 'react';
import { Keyboard, Pen } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SignatureCanvas } from '@/components/SignatureCanvas';

const POLICE_SIGNATURE = '"Segoe Script", "Snell Roundhand", "Brush Script MT", "Dancing Script", cursive';
const LETTRES_MIN = 2;

// Image PNG du nom tapé au clavier, au même format que la signature dessinée :
// { dataUrl, width, height }
function exportNom(nom) {
  const taille = 100;
  const marge = 20;
  const police = `italic ${taille}px ${POLICE_SIGNATURE}`;
  const canvas = document.createElement('canvas');
  let ctx = canvas.getContext('2d');
  ctx.font = police;
  const m = ctx.measureText(nom);
  const gauche = Math.max(0, m.actualBoundingBoxLeft || 0);
  const droite = Math.max(m.width, m.actualBoundingBoxRight || 0);
  const haut = m.actualBoundingBoxAscent || taille;
  const bas = m.actualBoundingBoxDescent || taille * 0.3;
  canvas.width = Math.ceil(gauche + droite + marge * 2);
  canvas.height = Math.ceil(haut + bas + marge * 2);
  // Changer la taille du canvas remet le contexte à zéro
  ctx = canvas.getContext('2d');
  ctx.font = police;
  ctx.fillStyle = '#000000';
  ctx.fillText(nom, gauche + marge, haut + marge);
  return { dataUrl: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height };
}

// Sur PC (souris, pavé tactile) taper son nom est plus simple ; au doigt, on dessine.
const modeParDefaut = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(hover: hover) and (pointer: fine)').matches
    ? 'clavier'
    : 'dessin';

// Signature au choix : nom tapé au clavier ou tracé à la souris / au doigt.
export function SignaturePad({ onSignatureCapture, onClear }) {
  const [mode, setMode] = useState(modeParDefaut);
  const [nom, setNom] = useState('');

  const changerMode = (nouveau) => {
    if (nouveau === mode) return;
    setMode(nouveau);
    setNom('');
    onClear?.();
  };

  const changerNom = (valeur) => {
    setNom(valeur);
    const propre = valeur.trim().replace(/\s+/g, ' ');
    const nbLettres = (propre.match(/\p{L}/gu) || []).length;
    if (nbLettres >= LETTRES_MIN) onSignatureCapture(exportNom(propre));
    else onClear?.();
  };

  const choix = [
    { v: 'clavier', l: 'Taper mon nom', Icon: Keyboard },
    { v: 'dessin', l: 'Dessiner', Icon: Pen },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Façon de signer">
        {choix.map(({ v, l, Icon }) => (
          <button
            key={v}
            type="button"
            aria-pressed={mode === v}
            onClick={() => changerMode(v)}
            className={`flex items-center justify-center gap-2 rounded-md border px-3 py-2.5 text-sm font-medium transition ${
              mode === v ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
            }`}
          >
            <Icon className="h-4 w-4" /> {l}
          </button>
        ))}
      </div>

      {mode === 'clavier' ? (
        <div className="space-y-2">
          <Label htmlFor="signature-nom">Tapez votre prénom et votre nom pour signer</Label>
          <Input
            id="signature-nom"
            value={nom}
            onChange={(e) => changerNom(e.target.value)}
            maxLength={60}
            autoComplete="off"
            placeholder="Prénom Nom"
          />
          <div className="flex h-28 items-center justify-center overflow-hidden rounded-lg border-2 border-dashed bg-white px-4">
            {nom.trim() ? (
              <p className="max-w-full truncate px-2 py-3 text-3xl italic text-black" style={{ fontFamily: POLICE_SIGNATURE }}>{nom}</p>
            ) : (
              <p className="text-sm text-muted-foreground">Votre signature apparaîtra ici</p>
            )}
          </div>
        </div>
      ) : (
        <SignatureCanvas onSignatureCapture={onSignatureCapture} onClear={onClear} />
      )}
    </div>
  );
}
