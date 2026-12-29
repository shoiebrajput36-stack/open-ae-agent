# Open AE Agent

An independent, open-source After Effects CEP panel starter inspired by the idea of chatting with an AI assistant while editing. It connects a user-configured Anthropic or OpenAI API key to a small local bridge and exposes only a few explicit After Effects actions. It is not affiliated with Adobe, Anthropic, or OpenAI and does not include AI credits or subscriptions.

## What works in this starter

- A dark, orange-accented panel with Chat and Agent modes.
- Optional composition context (active comp and layer names) sent with your prompt.
- A local Node.js bridge for Anthropic Messages and OpenAI Chat Completions APIs.
- Agent proposals for creating a text layer or a solid. Each action needs an explicit click in the panel; arbitrary model-generated code is never evaluated.
- No external npm dependencies. Your API key and bridge pairing token are held in panel memory for the current session and are not saved or logged.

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

Keep it running while using the panel. It listens only on `127.0.0.1:8787` and prints a random pairing token to the terminal at startup. Enter that token in the panel. The bridge permits the CEP `null` origin, but requires the pairing token for health and chat requests; it accepts only `/health` and `/chat`. It has no third-party package dependencies.

You may set `OEA_BRIDGE_TOKEN` to a custom token of at least 32 characters before starting the bridge. Do not share that token. Do not expose the bridge on a network interface.

## Install the CEP panel

Copy the `extension` directory into the CEP extensions folder:

- **Windows:** `%APPDATA%\Adobe\CEP\extensions\open-ae-agent`
- **macOS:** `~/Library/Application Support/Adobe/CEP/extensions/open-ae-agent`

For local development, enable unsigned CEP extensions using Adobe's documented CEP debugging setting for your installed CEP version, then restart After Effects. Open the panel from **Window → Extensions** (menu naming can vary by AE version). The bundle ID is `com.openae.agent`.

The starter uses the CEP host API directly and requires no bundled `CSInterface.js` library. If your AE/CEP version does not expose `window.__adobe_cep__`, this panel will report that the CEP host is unavailable.

## Use it

1. Start the bridge and copy its pairing token from the terminal into the panel.
2. Select **Anthropic** or **OpenAI**, enter your API key, and select a model. The API key is not saved; reload clears it.
3. Optionally click **Read AE context** to read the active composition and layer names.
4. Use **Chat** for a text-only response. Use **Agent** to request a plan. Review each proposed action and click **Review & run** to apply it.

Supported actions are intentionally limited to creating a text layer and creating a solid in the active composition. Agent output is treated as data, validated against this allowlist, and never passed to `eval`.

## Development and safety

The bridge binds to loopback, checks the request origin and host, and requires a random pairing token for actual requests. The pairing token is visible to local processes that can read the bridge terminal; it is not protection against a compromised local account. The selected AI provider receives your prompt and any composition context you include; avoid sending confidential project details.

```sh
node --test
```

## License

MIT. See [LICENSE](LICENSE).
