// Recognizer entry. Currently the MOCK; the MODEL agent switches this to the real ONNX model.
export type { Box, Word, Column, PageResult, Candidate } from '../types/recognizer';
export { recognizePage, recognizeWord } from './mock';
export const RECOGNIZER_KIND: 'mock' | 'model' = 'mock';
