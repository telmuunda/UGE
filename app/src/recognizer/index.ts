// Recognizer entry: the real ONNX model (CRNN-CTC in a Web Worker). Failures are thrown, never replaced by made-up results.
import type { PageResult, Word } from '../types/recognizer';
import * as real from './onnx';
export type { Box, Word, Column, PageResult, Candidate } from '../types/recognizer';
export const RECOGNIZER_KIND: 'mock' | 'model' = 'model';
export const setHint = real.setHint;
/** start downloading early when a screen is about to need the model; errors surface later, on use */
export const warmUp = (need: 'page' | 'word') => { real.preload(need).catch(() => {}); };

/** The model files could not be loaded (offline before the first download, blocked request, ...). */
export class ModelLoadError extends Error {}
export const MODEL_LOAD_MESSAGE = 'Уншигч загварыг ачаалж чадсангүй. Интернэт холболтоо шалгаад дахин оролдоорой.';

async function ensureModel(need: 'page' | 'word') {
  try { await real.preload(need); } catch (e) { throw new ModelLoadError('recognizer model failed to load', { cause: e }); }
}
export async function recognizePage(photo: HTMLCanvasElement): Promise<PageResult> { await ensureModel('page'); return real.recognizePage(photo); }
export async function recognizeWord(crop: HTMLCanvasElement): Promise<Word> { await ensureModel('word'); return real.recognizeWord(crop); }
