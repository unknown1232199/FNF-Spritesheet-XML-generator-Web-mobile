# Android APK setup

The `mobile` and `mobile-dev` branches build a native Android application with Capacitor. The Svelte interface and Rust/WebAssembly image-processing code remain part of the app; this is not a remote website wrapper.

## Build

GitHub Actions installs the Rust WebAssembly target and `wasm-pack`, builds the frontend, generates the Capacitor Android project, and produces a debug APK. Run the **Android APK** workflow manually from Actions or push a change to either mobile branch.

The debug APK is uploaded as a workflow artifact and can be installed separately from the web version.

## Signed release

Add these repository Actions secrets under **Settings → Secrets and variables → Actions**:

- `ANDROID_KEYSTORE_BASE64`: the complete Android keystore file encoded as one Base64 string.
- `ANDROID_KEYSTORE_PASSWORD`: keystore password.
- `ANDROID_KEY_ALIAS`: key alias.
- `ANDROID_KEY_PASSWORD`: key password.

Generate the Base64 value locally from your own release keystore:

```bash
base64 -w 0 release.keystore
```

On macOS, use `base64 < release.keystore | tr -d '\\n'`. Never commit the keystore, its passwords, or the Base64 value to the repository.

When all four secrets exist, Actions also builds and uploads the signed release APK. Without them, the debug APK still builds normally.
