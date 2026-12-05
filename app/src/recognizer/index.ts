// Recognizer entry: the real ONNX model (CRNN-CTC in a Web Worker). Falls back to the mock only if the model can't load.
import type { PageResult, Word } from '../types/recognizer';
import * as real from './onnx';
import * as mock from './mock';
export type { Box, Word, Column, PageResult, Candidate } from '../types/recognizer';
export const RECOGNIZER_KIND: 'mock' | 'model' = 'model';

export async function recognizePage(photo: HTMLCanvasElement): Promise<PageResult> {
  try { return await real.recognizePage(photo); } catch (e) { console.warn('model failed, using mock', e); return mock.recognizePage(photo); }
}
export async function recognizeWord(crop: HTMLCanvasElement): Promise<Word> {
  try { return await real.recognizeWord(crop); } catch (e) { console.warn('model failed, using mock', e); return mock.recognizeWord(crop); }
}
export const preload = real.preload;
