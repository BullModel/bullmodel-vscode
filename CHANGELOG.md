# Changelog

All notable changes to the **BullModel API Hub & Pricing** extension are documented in this file.

## [1.1.1] - 2026-12-18

### Added
- Added official studio hero banner (`240+ models. One API.`) to the store listing and GitHub repository README.

## [1.1.0] - 2026-12-18

### Added
- Category filter pills (`All`, `Coding`, `Budget`, `Fastest`) in **Rates & $1 Calc** view.
- Prefix-cache read pricing (`Cache Read / 1M`) and cached multi-turn token estimates alongside standard `$1` budget projections.
- Dedicated **OpenCode** and **DeepSeek Harness** config templates in **1-Click Setup**.
- Inline non-blocking feedback state when copying configuration snippets or model IDs.
- Storefront `galleryBanner`, `bugs`, `qna`, and `CHANGELOG.md` metadata for OpenVSX and VS Code Marketplace.

### Changed
- Updated bundled fallback snapshot to live December 2026 pricing across `deepseek-v4.1-flash-1017`, `claude-sonnet-5.5`, `gpt-5.2-codex`, `claude-opus-4.6`, and `qwen3-coder-next`.
- Streamlined top action bar links (`Get API Key`, `Models`, `Docs`, `Discord ($1)`) around coding agent workflows.

## [1.0.0] - 2026-12-18

### Added
- Initial release featuring Activity Bar sidebar webview (`bullmodel.hubView`) and `bullmodel.openHub` command.
- Live market-rate sync (`price-compare.json`) with offline snapshot fallback.
- Strict CSP (`script-src 'nonce-...'`) and `ALLOWED_ORIGINS` outbound navigation guard.
