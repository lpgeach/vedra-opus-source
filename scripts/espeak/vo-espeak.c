/*
 * Phonemes from eSpeak NG for the natural voices (docs/briefs/B50-natural-voices.md), built to
 * WebAssembly with eSpeak NG by scripts/build-espeak.sh.
 *
 * It does what eSpeak NG's own WebAssembly wrapper (emscripten/espeakng_glue.cpp, synth_ipa_)
 * does: the phoneme trace, in IPA, of synthesising the text. Here the trace goes to memory, not
 * a file, and has no separator between phonemes.
 *
 * Copyright (C) 2026 Vedra Opus contributors. Like eSpeak NG, which it is linked with, this file
 * is free software under the GNU General Public License, version 3 or (at your option) any
 * later version.
 */
#include <stdio.h>
#include <stdlib.h>
#include <espeak-ng/speak_lib.h>

/* Start eSpeak NG with its data in `path` (the folder holding espeak-ng-data). */
int vo_init(const char *path) {
  return espeak_Initialize(AUDIO_OUTPUT_SYNCHRONOUS, 100, path, espeakINITIALIZE_DONT_EXIT);
}

/* Choose the voice by its name: "en" (British) or "en-us". 0 when it is known. */
int vo_voice(const char *name) { return espeak_SetVoiceByName(name); }

/*
 * The IPA phonemes for `text`, one clause to a line; the caller frees them. NULL when the
 * memory for them could not be had.
 */
char *vo_ipa(const char *text) {
  char *phonemes = NULL;
  size_t size = 0;
  FILE *trace = open_memstream(&phonemes, &size);
  if (!trace) return NULL;
  /* Bit 1: IPA, and no separator in bits 8 to 23: eSpeak NG 1.52 puts one between every
     phoneme when it is given, and Kokoro was trained on whole words ("wˈɛlkʌm"). */
  espeak_SetPhonemeTrace(1 << 1, trace);
  espeak_Synth(text, 0, 0, POS_CHARACTER, 0, 0, NULL, NULL);
  espeak_SetPhonemeTrace(0, NULL);
  fclose(trace);
  return phonemes;
}
