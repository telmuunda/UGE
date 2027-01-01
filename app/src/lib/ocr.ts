// Cyrillic OCR (tesseract.js, lang 'mon'), fully local files in public/. mon.traineddata is gzipped; tesseract.js unpacks it by its magic bytes.
const tesseract = import('tesseract.js');

export async function ocrCyrillic(img: HTMLCanvasElement, onProgress?: (p: number) => void): Promise<string> {
  const { createWorker } = await tesseract;
  const base = new URL(import.meta.env.BASE_URL, location.href).href;
  const worker = await createWorker('mon', 1, {
    workerPath: base + 'tesseract/worker.min.js', corePath: base + 'tesseract/', langPath: base + 'tessdata', gzip: false,
    logger: (m: { status: string; progress: number }) => { if (m.status === 'recognizing text') onProgress?.(m.progress); },
  });
  try { const r = await worker.recognize(img); return r.data.text.trim(); } finally { await worker.terminate(); }
}
