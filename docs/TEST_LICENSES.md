# Test tools and fixtures

Project-authored files in `e2e/` and `src/` are covered by the [repository MIT licence](../LICENSE). Tests create synthetic records and use mock responses for account, weather and location flows. Test inputs such as example-domain email addresses and verification codes are fixtures. The product Demo uses generated example records.

| Test tool | Project licence |
| --- | --- |
| Playwright Test | [Apache-2.0](https://github.com/microsoft/playwright/blob/main/LICENSE) |
| Vitest | [MIT](https://github.com/vitest-dev/vitest/blob/main/packages/vitest/LICENSE.md) |
| React Testing Library, jest-dom and user-event | [MIT](https://github.com/testing-library/react-testing-library/blob/main/LICENSE) · [jest-dom](https://github.com/testing-library/jest-dom/blob/main/LICENSE) · [user-event](https://github.com/testing-library/user-event/blob/main/LICENSE) |
| jsdom | [MIT](https://github.com/jsdom/jsdom/blob/main/LICENSE.txt) |
| fake-indexeddb | [Apache-2.0](https://github.com/dumbmatter/fakeIndexedDB/blob/master/LICENSE) |

The [lockfile](../package-lock.json) pins tool versions and records package licence metadata. Playwright can download Chromium separately. See [Chromium's licence](https://chromium.googlesource.com/chromium/src/+/HEAD/LICENSE) and the notices distributed with the browser.

Browser tests use the same packaged fonts, imagery and audio that ship with Luna. Their terms and credits are documented in the [asset register](ASSET_LICENSES.md), [audio credits](AUDIO_SOURCES.md) and [city photography credits](CITY_BACKGROUND_SOURCES.md).
