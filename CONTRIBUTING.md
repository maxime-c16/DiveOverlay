# Contributing

## Development setup

1. Install [Bun](https://bun.sh/).
2. Install JavaScript dependencies with `bun install`.
3. Install Python dependencies for preprocessing and media validation:
   `python3 -m pip install opencv-python numpy`.
4. Start the app with `bun run dev`.

## Repository conventions

- Keep generated artifacts out of git. `playwright-report/`, `test-results/`, processed fixtures, and local media are intentionally ignored.
- Use `bun run build` and `bun run lint` before opening a PR.
- End-to-end tests rely on local fixture media in `fixtures/`; see the README for the expected filenames.

## Testing

- `bun run lint`
- `bun run build`
- `bun run test:prepare`
- `bun run test:e2e`
