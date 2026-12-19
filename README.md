# FNF Spritesheet and XML Generator

An experimental web version of the Spritesheet and XML generator for Friday Night Funkin'. It creates spritesheets and XML metadata from individual PNG frames, supports importing existing spritesheets with XML, animation previews, frame adjustments, and icon grids.

The original web application is preserved on `main`. The `mobile` and `mobile-dev` branches package the same Svelte and Rust/WebAssembly application as a native Android app using Capacitor.

## Android

See [ANDROID-SETUP.md](ANDROID-SETUP.md) for APK builds, GitHub Actions artifacts, and release signing configuration.

The Android build keeps image processing local to the device. Large image files can still consume substantial memory, so use appropriately sized source images on devices with limited RAM.

## Original project

Based on [UncertainProd/FNF-Spritesheet-XML-generator-Web](https://github.com/UncertainProd/FNF-Spritesheet-XML-generator-Web). Please retain attribution to the original project and its contributors.
