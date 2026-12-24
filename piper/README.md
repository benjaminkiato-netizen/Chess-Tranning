Piper text-to-speech running in the browser, used by the chess page's AI coach to read explanations aloud.

- piper-tts-web.js, piper-o91UDS6e.js, voices_static-*.js: @mintplex-labs/piper-tts-web 1.0.5 (MIT), with its
  `import("onnxruntime-web/wasm")` pointed at the local ort.wasm.min.js, and fetchBlob patched to refuse failed downloads.
- ort.wasm.min.js: onnxruntime-web 1.18.0 ESM build (MIT, Microsoft).
- At run time the browser downloads: onnxruntime's .wasm from cdnjs, the Piper phonemizer from jsDelivr
  (@diffusionstudio/piper-wasm), and the chosen voice from Hugging Face (diffusionstudio/piper-voices).
  The voice is stored in the browser's private storage (OPFS), so it's only downloaded once.
- Voices have their own licences (hfc_female: CC BY-NC-SA 4.0, fine for personal, non-commercial use).
