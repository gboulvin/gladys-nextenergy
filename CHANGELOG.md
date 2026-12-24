# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-16

### Added

- NextEnergy dynamic contract: a price sensor (current and next hour, lowest, highest and average of the day, gas) polled every minute, read from the NextEnergy customer portal.
- Energy contract template "NextEnergy dynamic contract" (delegated pricing, hourly prices, EUR).
- Scene triggers `price_changed` and `negative_price`, scene actions `refresh_prices` and `cheapest_window`, and the `prices_today` dashboard widget.
- "Test the NextEnergy connection" action; manifest texts, messages and documentation in English, French, German and Spanish; cover image.

### Changed

- SDK `@gladysassistant/integration-sdk` checked: already at its latest version (0.16.1).

### Removed

- The template demo code (weather station, switch, light, plug, motion sensor, camera, Open-Meteo).

[Unreleased]: https://github.com/gboulvin/gladys-nextenergy/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-nextenergy/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-nextenergy/releases/tag/v1.1.0
