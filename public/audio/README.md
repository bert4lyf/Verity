# Offline audio assets

Place language audio at `/{language}/{key}.opus` under this directory. The loader tries the matching `.mp3` file if the `.opus` asset is unavailable. Register each available recording in `src/i18n/audio-manifest.json` with its language, key, file path, duration, and byte size.

Keep the total audio target under 2 MB per language. Audio playback is not part of this phase.
