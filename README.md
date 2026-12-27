# Flex Plus

Flex Plus is a browser extension that gives FAST's FlexStudent portal a faster,
cleaner, and more useful interface for students.

## Features

- Automatic GPA calculations
- Quick views for marks and attendance
- Averages and mark comparisons
- GPA targets
- Improved marks, attendance, and transcript navigation
- Four themes and two display modes
- Performance and loading improvements

The extension currently targets the
[FlexStudent portal](https://flexstudent.nu.edu.pk/) and stores extension
preferences locally in the browser.

## Installation

### Chrome, Edge, Brave, Opera, and other Chromium browsers

1. Download or clone this repository.
2. Open `chrome://extensions`, `edge://extensions`, or the equivalent
   extensions page in your browser.
3. Enable **Developer mode**.
4. Select **Load unpacked**.
5. Choose the `flex-plus-universal` directory.

### Firefox

1. Download or clone this repository.
2. Open `about:debugging#/runtime/this-firefox`.
3. Select **Load Temporary Add-on**.
4. Open `manifest.json` inside the `flex-plus-universal` directory.

Temporary add-ons are removed when Firefox closes. Install the signed extension
release from the Firefox Add-ons store when a published package is available.

### Safari

The Safari extension is available in `flex-plus-safari`. Installation requires
macOS and Xcode. Detailed macOS, iPhone, and iPad instructions are in
[`flex-plus-safari/README.txt`](flex-plus-safari/README.txt).

Safari support is currently beta and is less thoroughly tested than the
universal browser build.

## Development

No build step or package installation is required.

Make changes to the relevant files in `flex-plus-universal` or
`flex-plus-safari`, then reload the unpacked extension from the browser's
extension page and refresh FlexStudent.

Both variants use `manifest.json` for extension metadata, `content.js` for
portal changes, `skin.js` and `theme.css` for themes, and `skin.css` for the
main interface styles.

## Contributing

Contributions are welcome. Before submitting a change:

1. Test it on the pages and browser affected by the change.
2. Confirm that existing FlexStudent functionality remains intact.
3. Keep changes focused and describe the problem they solve.
4. Open an issue or pull request with browser and extension version details.
