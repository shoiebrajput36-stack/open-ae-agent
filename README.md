# Open AE Agent

An independent, open-source After Effects CEP panel starter inspired by the idea of chatting with an AI assistant while editing. It connects a user-configured Anthropic or OpenAI API key to a small local bridge and exposes only a few explicit After Effects actions. It is not affiliated with Adobe, Anthropic, or OpenAI and does not include AI credits or subscriptions.

## What works in this starter

- A dark, orange-accented panel with Chat and Agent modes.
- Optional composition context (active comp and layer names) sent with your prompt.
- A local Node.js bridge for Anthropic Messages and OpenAI Chat Completions APIs.
- Agent proposals for creating a text layer or a solid. Each action needs an explicit click in the panel; arbitrary model-generated code is never evaluated.
- No external npm dependencies. Your API key is held in panel memory for the current session and is not saved or logged.

This is an early starter, not a feature-complete clone of any commercial product. Test on a duplicate project before using it on valuable work.

## Requirements

- Adobe After Effects with CEP panel support (Windows or macOS).
- Node.js 18 or newer for the local bridge.
- Your own Anthropic or OpenAI API key and applicable provider billing. The project does not provide API access or credits.

## Run the local bridge

From the repository directory:

```sh
node bridge/server.js
```

Keep it running while using the panel. It listens only on `127.0.0.1:8787`, permits requests from the CEP `null` origin, and accepts only `/health` and `/chat` requests. It has no third-party package dependencies.

## Install the CEP panel

Copy the `extension` directory into the CEP extensions folder:

- **Windows:** `%APPDATA%\Adobe\CEP\extensions\open-ae-agent`
- **macOS:** `~/Library/Application Support/Adobe/CEP/extensions/open-ae-agent`

For local development, enable unsigned CEP extensions using Adobe's documented CEP debugging setting for your installed CEP version, then restart After Effects. Open the panel from **Window → Extensions** (menu naming can vary by AE version). The bundle ID is `com.openae.agent`.

The starter uses the CEP host API directly and requires no bundled `CSInterface.js` library. If your AE/CEP version does not expose `window.__adobe_cep__`, this panel will report that the CEP host is unavailable.

## Use it

1. Start the bridge and open the panel in After Effects.
2. Select **Anthropic** or **OpenAI**, enter your API key, and select a model. The key stays in page memory only; reload clears it.
3. Optionally click **Context** to read the active composition and layer names.
4. Use **Chat** for a text-only response. Use **Agent** to request a plan. Review each proposed action and click **Run** to apply it.

Supported actions are intentionally limited to creating a text layer and creating a solid in the active composition. Agent output is treated as data, validated against this allowlist, and never passed to `eval`.

## Development and safety

The bridge accepts bounded JSON requests and checks the request origin and host. Do not expose it on a network interface or change its origin policy without adding authentication and reviewing the threat model. The provider sends your prompt and any composition context you include to the selected AI provider; avoid sending confidential project details.

```sh
node --test
```

## License

MIT. See [LICENSE](LICENSE).
