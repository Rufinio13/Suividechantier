// Build "legacy" : inclut les polyfills (Promise.withResolvers, etc.)
// absents des iPhone sous iOS < 17.4 et des anciens Android.
export async function chargerPdfjs() {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const { default: workerUrl } = await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  return pdfjs;
}
